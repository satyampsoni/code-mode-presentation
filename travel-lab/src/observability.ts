import { mkdir, readFile, readdir, writeFile, rename } from "node:fs/promises";
import type { Metrics, RunTrace, TraceEvent } from "./types.js";
const directory = new URL("../../observability/metrics/", import.meta.url);
const recordings = new URL("../recordings/", import.meta.url);
interface Snapshot {
  source: string;
  recordingId: string;
  mode: string;
  model: string;
  recordedAt: string;
  metrics: Metrics;
}
const snapshots = new Map<string, Snapshot>();
let lastWritten = "";
let writes: Promise<void> = Promise.resolve(),
  timer: ReturnType<typeof setTimeout> | undefined;
function escape(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll('"', '\\"')
    .replaceAll("\n", "\\n");
}
/** One finished request, as shown on the fleet charts. Every number is from a real run. */
export interface FleetPoint {
  at: string;
  mode: string;
  domain: string;
  /** live: executed just now. recorded: a saved genuine run replayed as background traffic. */
  source: "live" | "recorded";
  question: string;
  modelRequests: number;
  toolCalls: number;
  inputTokens: number;
  outputTokens: number;
  definitionTokens: number;
  latencyMs: number;
  costUSD: number | null;
}
const fleetTotals = new Map<string, Record<string, number>>();
const fleetHistory: FleetPoint[] = [];
export function recordRun(trace: RunTrace, source: FleetPoint["source"]) {
  if (trace.status !== "complete") return;
  const m = trace.metrics;
  const point: FleetPoint = {
    at: new Date().toISOString(),
    mode: trace.mode,
    domain: trace.domain || "travel",
    source,
    question: trace.prompt,
    // Model turns that returned a response; rate-limited retries are not turns.
    modelRequests: trace.events.filter((e) => e.type === "model.response").length || m.modelRequests,
    toolCalls: m.toolCalls,
    inputTokens: m.inputTokens,
    outputTokens: m.outputTokens,
    definitionTokens: m.initialDefinitionTokens,
    latencyMs: m.latencyMs,
    costUSD: m.costUSD,
  };
  fleetHistory.push(point);
  if (fleetHistory.length > 400) fleetHistory.shift();
  const key = `mode="${point.mode}",domain="${point.domain}",source="${source}"`;
  const totals = fleetTotals.get(key) || {};
  const add = (name: string, value: number) => (totals[name] = (totals[name] || 0) + value);
  add("runs", 1);
  add("model_requests", point.modelRequests);
  add("tool_calls", m.toolCalls);
  add("input_tokens", m.inputTokens);
  add("output_tokens", m.outputTokens);
  add("definition_tokens", m.initialDefinitionTokens);
  add("latency_seconds", m.latencyMs / 1000);
  if (m.costUSD !== null) add("cost_usd", m.costUSD);
  fleetTotals.set(key, totals);
  void flush();
}
export function fleetPulse() {
  const totals: Record<string, Record<string, number>> = {};
  for (const point of fleetHistory) {
    const t = (totals[point.mode] ||= { runs: 0, modelRequests: 0, toolCalls: 0, inputTokens: 0, outputTokens: 0, latencyMs: 0 });
    t.runs++;
    t.modelRequests += point.modelRequests;
    t.toolCalls += point.toolCalls;
    t.inputTokens += point.inputTokens;
    t.outputTokens += point.outputTokens;
    t.latencyMs += point.latencyMs;
  }
  return { points: fleetHistory.slice(-120), totals };
}
function render() {
  const lines = [
    "# HELP agent_demo_measurement Actual saved or streamed travel agent measurements. Token estimates are identified by metric name.",
    "# TYPE agent_demo_measurement gauge",
    "# HELP agent_demo_recorded_timestamp_seconds Original capture time, not Prometheus scrape time.",
    "# TYPE agent_demo_recorded_timestamp_seconds gauge",
  ];
  for (const row of snapshots.values()) {
    const labels = `source="${escape(row.source)}",recording_id="${escape(row.recordingId)}",mode="${row.mode}",model="${escape(row.model)}",usage_source="${row.metrics.usageSource}"`;
    for (const [key, value] of Object.entries(row.metrics)) {
      if (typeof value === "number" && Number.isFinite(value))
        lines.push(
          `agent_demo_measurement{${labels},metric="${key}"} ${value}`,
        );
    }
    const ts = Date.parse(row.recordedAt) / 1000;
    if (Number.isFinite(ts))
      lines.push(`agent_demo_recorded_timestamp_seconds{${labels}} ${ts}`);
  }
  for (const name of ["runs", "model_requests", "tool_calls", "input_tokens", "output_tokens", "definition_tokens", "latency_seconds", "cost_usd"]) {
    const rows = [...fleetTotals].filter(([, totals]) => totals[name] !== undefined);
    if (!rows.length) continue;
    lines.push(`# HELP agent_fleet_${name}_total Sum over finished agent requests since the agent backend started.`, `# TYPE agent_fleet_${name}_total counter`);
    for (const [labels, totals] of rows) lines.push(`agent_fleet_${name}_total{${labels}} ${totals[name]}`);
  }
  return lines.join("\n") + "\n";
}
function flush() {
  const value = render();
  writes = writes
    .catch(() => {})
    .then(async () => {
      if (lastWritten === value) return;
      await mkdir(directory, { recursive: true });
      const temp = new URL("metrics.tmp", directory);
      await writeFile(temp, value);
      await rename(temp, new URL("metrics.txt", directory));
      lastWritten = value;
    });
  return writes;
}
export async function refreshRecordedMetrics() {
  await mkdir(recordings, { recursive: true });
  for (const file of (await readdir(recordings)).filter((f) =>
    f.endsWith(".json"),
  )) {
    try {
      const r = JSON.parse(
        await readFile(new URL(file, recordings), "utf8"),
      ) as {
        id: string;
        model: string;
        recordedAt: string;
        traces: RunTrace[];
      };
      if (
        !["traditional", "code"].every((mode) =>
          r.traces.some((t) => t.mode === mode && t.status === "complete"),
        )
      )
        continue;
      for (const trace of r.traces)
        snapshots.set(`recorded:${r.id}:${trace.mode}`, {
          source: "recorded",
          recordingId: r.id,
          mode: trace.mode,
          model: trace.model,
          recordedAt: trace.recordedAt,
          metrics: {
            ...trace.metrics,
            modelToolCalls: trace.events.filter(
              (event) => event.type === "mcp.request",
            ).length,
          },
        });
    } catch {}
  }
  await flush();
}
/** source "replay" marks a saved run being played back, so a dashboard never presents it as a fresh model call. */
export function publishLiveMetric(event: TraceEvent, source: "live" | "replay" = "live") {
  if (!event.metrics) return;
  const model =
    (event.type === "run.start"
      ? (event.payload as { model?: string })?.model
      : undefined) ||
    snapshots.get(`live:${event.mode}`)?.model ||
    "configured-model";
  snapshots.set(`live:${event.mode}`, {
    source,
    recordingId: "live",
    mode: event.mode,
    model,
    recordedAt: event.timestamp,
    // finished is 1 only once the answer has arrived, so a dashboard can hold comparisons back until then.
    metrics: { ...event.metrics, finished: event.type === "run.complete" ? 1 : 0 } as Metrics,
  });
  if (!timer)
    timer = setTimeout(() => {
      timer = undefined;
      void flush();
    }, 100);
}
