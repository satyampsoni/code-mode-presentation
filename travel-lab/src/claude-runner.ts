import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import type { Domain, Metrics, Mode, RunTrace } from "./types.js";

/** True when the lab should think with Claude through the signed-in Claude Code CLI instead of an OpenAI-compatible API. */
export const usesClaude = () => process.env.MODEL_PROVIDER === "claude";
export const claudeModel = () => process.env.CLAUDE_MODEL || "sonnet";

interface Usage {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}
interface Block {
  type: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
  tool_use_id?: string;
  content?: unknown;
  is_error?: boolean;
}
interface StreamLine {
  type: string;
  subtype?: string;
  model?: string;
  message?: { id?: string; content?: Block[]; usage?: Usage };
  result?: string;
  is_error?: boolean;
  usage?: Usage;
  total_cost_usd?: number;
}
const SERVER = "lab";
const fullInput = (u: Usage) => (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);

/**
 * Runs one request with Claude Code in headless mode. Claude Code owns the model loop and starts its own copy of the
 * NitroStack server; this function turns its event stream into the same trace events the Chat Completions runner emits.
 * Built-in tools, user settings, hooks and tool search are switched off, so the model sees only the system prompt and the
 * MCP tools of the chosen mode.
 */
export async function runWithClaude(o: {
  mode: Mode;
  domain: Domain;
  catalogSize: number;
  system: string;
  prompt: string;
  signal?: AbortSignal;
  metrics: Metrics;
  trace: RunTrace;
  emit: (type: string, name: string, payload?: unknown, durationMs?: number) => void;
}) {
  const { metrics, trace, emit } = o;
  const dir = await mkdtemp(join(tmpdir(), "codemode-claude-"));
  const eventFile = join(dir, "tool-events.log"),
    configFile = join(dir, "mcp.json");
  await writeFile(eventFile, "");
  await writeFile(
    configFile,
    JSON.stringify({
      mcpServers: {
        [SERVER]: {
          // The server reports tool boundaries on stderr; send them to a file this process can follow.
          command: "/bin/sh",
          args: ["-c", 'exec "$0" "$1" 2>>"$2"', process.execPath, fileURLToPath(new URL("./server.js", import.meta.url)), eventFile],
          env: {
            PATH: process.env.PATH || "",
            TRAVEL_MODE: o.mode,
            LAB_DOMAIN: o.domain,
            TRAVEL_CATALOG_SIZE: String(o.catalogSize),
            NITRO_MCP_PROTOCOL_VERSION: "2025-06-18",
          },
        },
      },
    }),
  );
  let read = 0,
    partial = "";
  const drain = async () => {
    const text = await readFile(eventFile, "utf8").catch(() => "");
    partial += text.slice(read);
    read = text.length;
    let i;
    while ((i = partial.indexOf("\n")) >= 0) {
      const line = partial.slice(0, i);
      partial = partial.slice(i + 1);
      if (!line.startsWith("TRAVEL_EVENT ")) continue;
      try {
        const event = JSON.parse(line.slice(13)) as { type: string; name: string; durationMs?: number };
        if (event.type === "tool.start") metrics.toolCalls++;
        emit(String(event.type), String(event.name), event, typeof event.durationMs === "number" ? event.durationMs : undefined);
      } catch {}
    }
  };
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env))
    if (value !== undefined && key !== "CLAUDECODE" && !key.startsWith("CLAUDE_CODE_")) env[key] = value;
  env.ENABLE_TOOL_SEARCH = "false";
  const child = spawn(
    process.env.CLAUDE_BIN || "claude",
    [
      "-p", o.prompt,
      "--model", claudeModel(),
      "--tools", "",
      "--setting-sources", "project",
      "--strict-mcp-config",
      "--mcp-config", configFile,
      "--allowedTools", "mcp__" + SERVER,
      "--system-prompt", o.system,
      "--output-format", "stream-json",
      "--verbose",
      "--no-session-persistence",
      "--max-turns", "40",
    ],
    { cwd: dir, env, stdio: ["ignore", "pipe", "pipe"] },
  );
  const stop = () => child.kill("SIGTERM");
  o.signal?.addEventListener("abort", stop, { once: true });
  const limit = setTimeout(stop, 300000);
  const follow = setInterval(() => void drain(), 120);
  let stderr = "",
    final: StreamLine | undefined,
    turnStart = performance.now();
  child.stderr.on("data", (chunk: Buffer) => {
    stderr = (stderr + chunk.toString()).slice(-2000);
  });
  const usage = new Map<string, Usage>(),
    callStart = new Map<string, { name: string; at: number }>();
  const tally = () => {
    const all = [...usage.values()];
    metrics.modelRequests = all.length;
    metrics.inputTokens = all.reduce((s, u) => s + fullInput(u), 0);
    metrics.outputTokens = all.reduce((s, u) => s + (u.output_tokens || 0), 0);
    metrics.cachedInputTokens = all.reduce((s, u) => s + (u.cache_read_input_tokens || 0), 0);
  };
  const short = (name = "") => name.replace("mcp__" + SERVER + "__", "");
  try {
    const exit = new Promise<number | null>((resolve, reject) => {
      child.on("error", reject);
      child.on("close", resolve);
    });
    for await (const text of createInterface({ input: child.stdout })) {
      let line: StreamLine;
      try {
        line = JSON.parse(text);
      } catch {
        continue;
      }
      if (line.type === "system" && line.subtype === "init" && line.model) trace.model = line.model;
      if (line.type === "assistant" && line.message?.id) {
        const id = line.message.id,
          first = !usage.has(id);
        usage.set(id, line.message.usage || {});
        tally();
        if (first) {
          await drain();
          emit(
            "model.response",
            "Model response " + metrics.modelRequests,
            { message: { role: "assistant", content: line.message.content }, servedModel: trace.model, usage: line.message.usage || null },
            performance.now() - turnStart,
          );
        }
        for (const block of line.message.content || []) {
          if (block.type !== "tool_use" || !block.id) continue;
          const name = short(block.name);
          metrics.modelToolCalls++;
          callStart.set(block.id, { name, at: performance.now() });
          emit("mcp.request", name, { jsonrpc: "2.0", method: "tools/call", params: { name, arguments: block.input }, modelToolCallId: block.id });
          if (name === "execute")
            emit("code.generated", "Model-generated JavaScript", {
              code: block.input?.code,
              instrumentation: "Tool boundaries only; NitroStack does not expose line-level execution hooks.",
            });
        }
      }
      if (line.type === "user")
        for (const block of line.message?.content || []) {
          if (block.type !== "tool_result" || !block.tool_use_id) continue;
          await drain();
          const call = callStart.get(block.tool_use_id);
          const bytes = Buffer.byteLength(JSON.stringify(block.content ?? ""));
          metrics.intermediateBytes += bytes;
          emit(
            "mcp.response",
            call?.name || "tool",
            { result: { content: block.content, isError: !!block.is_error }, modelToolCallId: block.tool_use_id, bytesToModel: bytes },
            call ? performance.now() - call.at : undefined,
          );
          turnStart = performance.now();
        }
      if (line.type === "result") final = line;
    }
    const code = await exit;
    await drain();
    o.signal?.throwIfAborted();
    if (!final)
      throw new Error(
        "Claude Code ended without a result (exit " + code + "). " + (stderr.trim().split("\n").pop() || "Check that the claude CLI is installed and signed in."),
      );
    if (final.is_error || final.subtype !== "success") throw new Error("Claude Code: " + (final.result || final.subtype || "run failed"));
    if (final.usage) {
      // The result line carries the provider's totals for the whole run.
      metrics.inputTokens = fullInput(final.usage);
      metrics.outputTokens = final.usage.output_tokens || metrics.outputTokens;
      metrics.cachedInputTokens = final.usage.cache_read_input_tokens || 0;
    }
    metrics.usageSource = "provider";
    if (typeof final.total_cost_usd === "number") metrics.costUSD = final.total_cost_usd;
    const body = String(final.result || "")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    try {
      trace.answer = JSON.parse(body);
    } catch {
      const start = body.indexOf("{"),
        end = body.lastIndexOf("}");
      try {
        trace.answer = start >= 0 && end > start ? JSON.parse(body.slice(start, end + 1)) : body;
      } catch {
        trace.answer = body;
      }
    }
    trace.status = "complete";
    emit("run.complete", "Final answer", { answer: trace.answer });
  } finally {
    clearInterval(follow);
    clearTimeout(limit);
    o.signal?.removeEventListener("abort", stop);
    if (child.exitCode === null) child.kill("SIGTERM");
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
