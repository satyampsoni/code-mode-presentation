import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { runAgent } from "./runner.js";
import { saveRecording } from "./agent.js";
import { STERLING_QUESTIONS } from "./lifafa.data.js";
config({ path: fileURLToPath(new URL("../../.env.local", import.meta.url)), override: true });
if (process.env.MODEL_PROVIDER !== "claude" && (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL))
  throw new Error("Set OPENAI_API_KEY and OPENAI_MODEL in .env.local before recording.");
// npm run record:lifafa            records every question in the pool
// npm run record:lifafa -- 0 3     records only those question numbers
const wanted = process.argv.slice(2).map(Number).filter(Number.isInteger);
const catalogSize = Number(process.env.RECORD_CATALOG_SIZE || 10);
for (const [index, question] of STERLING_QUESTIONS.entries()) {
  if (wanted.length && !wanted.includes(index)) continue;
  console.log(`\n[${index}] ${question.label}`);
  const traces = await Promise.all(
    (["traditional", "code"] as const).map((mode) =>
      runAgent(mode, question.prompt, catalogSize, (e) => {
        if (/^(model\.response|model\.rate_limit|run\.)/.test(e.type)) console.log(`  ${mode}: ${e.name}`);
      }, undefined, "lifafa"),
    ),
  );
  for (const t of traces)
    console.log(`  ${t.mode}: ${t.status} · ${t.metrics.modelRequests} model requests · ${t.metrics.inputTokens} input tokens · ${Math.round(t.metrics.latencyMs / 1000)}s${t.error ? " · " + t.error : ""}`);
  const id = await saveRecording(traces);
  console.log(id ? `  saved ${id}` : "  not saved: both modes must complete");
  for (const t of traces) if (t.status === "complete") console.log(`  ${t.mode} answer: ${JSON.stringify(t.answer).slice(0, 400)}`);
}
