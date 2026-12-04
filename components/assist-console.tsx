"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowLeft, ArrowUp, Check, ChevronRight, Code2, Database, FlaskConical, Loader2, MessageSquare, Moon, PanelRight, Plug, Plus, Radio, Settings2, Square, Sun, TriangleAlert, Wrench } from "lucide-react";
import type { Metrics, Mode, RunTrace, TraceEvent } from "../travel-lab/src/types";

interface RecordingInfo {
  id: string;
  recordedAt: string;
  prompt: string;
  catalogSize: number;
  model: string;
  domain?: string;
  modes: Mode[];
}
interface Status {
  executionMode?: "live" | "recorded";
  providerConfigured: boolean;
  model: string | null;
  recordings: RecordingInfo[];
  sterling?: {
    dataset: string;
    questions: { label: string; prompt: string }[];
    warehouse?: { engine: string; live: boolean; tables: { name: string; rows: number }[]; error?: string };
  };
  grafana?: { ready: boolean; url: string };
}
interface Feed {
  totalPayments: number;
  paymentsToday: number;
  networkAccounts: number;
  weeks: number;
  watchlistSize: number;
  watchlist?: string[];
  accounts: { vpa: string; holder: string; segment: string; payments: number }[];
  recent: { id: string; vpa: string; payee: string; amountInr: number; timestamp: string; listed: boolean }[];
}
interface FleetPoint {
  at: string;
  mode: Mode;
  source: "live" | "recorded";
  modelRequests: number;
  inputTokens: number;
}
interface Pulse {
  points: FleetPoint[];
  totals: Partial<Record<Mode, { runs: number; modelRequests: number; inputTokens: number; latencyMs: number }>>;
  ambient: boolean;
}
type Cell = string | number | boolean | null;
interface Answer {
  summary?: string;
  facts?: { label?: string; value?: Cell }[];
  columns?: string[];
  rows?: Cell[][];
  scannedPayments?: number;
  totalInr?: number;
  flagged?: { payee?: string; amountInr?: number; date?: string; listed?: boolean; reason?: string; count?: number }[];
}
type StreamMessage =
  | TraceEvent
  | { type: "session.start" | "session.error" | "session.complete" | "session.replay"; error?: string; traces?: RunTrace[]; recording?: RecordingInfo };

const MODES: Mode[] = ["traditional", "code"];
const NAMES: Record<Mode, string> = { traditional: "Tool calling", code: "Code Mode" };
const FALLBACK_QUESTION =
  "Please tell me I didn't UPI the whole shaadi on Sterling. Check the last 90 days for meera@sterling and flag every payment over ₹1,00,000, and screen each payee.";
const inr = (n: number | undefined) => (typeof n === "number" ? "₹" + n.toLocaleString("en-IN") : "—");
const num = (n: number | undefined) => (typeof n === "number" ? n.toLocaleString("en-IN") : "—");
const seconds = (ms: number | undefined) => (typeof ms === "number" ? (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + " s" : "—");
const day = (d: string | undefined) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || "");
  return m ? Number(m[3]) + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m[2]) - 1] : d || "—";
};
const blank = () => ({ traditional: [] as TraceEvent[], code: [] as TraceEvent[] });

/** One plain-language line for the newest thing a run did. */
function describe(event: TraceEvent): string | null {
  const payload = (event.payload || {}) as { params?: { name?: string; arguments?: Record<string, unknown> }; waitMs?: number; args?: Record<string, unknown> };
  if (event.type === "run.start") return "Connecting to the Sterling tool server";
  if (event.type === "discovery.result") return event.name.replace("exposed", "shown to the model");
  if (event.type === "model.request") return "Asking the model what to do next";
  if (event.type === "model.rate_limit") return "Model provider is rate-limiting, waiting " + Math.round((payload.waitMs || 0) / 1000) + " s";
  if (event.type === "model.queue") return "Waiting for a free model slot";
  if (event.type === "code.generated") return "The model wrote a script";
  if (event.type === "mcp.request") {
    const name = payload.params?.name;
    if (name === "search") return "Searching the tool catalog";
    if (name === "get_schema") return "Loading the schemas it needs";
    if (name === "execute") return "Running the script in the sandbox";
  }
  if (event.type === "tool.start") {
    const args = payload.args || {};
    if (event.name === "list_payments") return "Reading a week of payments";
    if (event.name === "exasol_schema") return "Reading the warehouse schema";
    if (event.name === "exasol_query") return "Querying the warehouse";
    if (event.name === "get_dispute_status") return "Checking a payment for a dispute";
    if (event.name === "get_device_history") return "Checking devices on an account";
    if (event.name === "get_kyc_status") return "Checking KYC on an account";
    if (event.name === "screen_payee") return "Screening " + String(args.name || "a payee");
    return "Calling " + event.name;
  }
  if (event.type === "run.complete") return "Answer ready";
  if (event.type === "run.error") return "Stopped with an error";
  return null;
}

type Ask = Mode | "both";
interface Turn {
  id: number;
  prompt: string;
  modes: Mode[];
  events: Record<Mode, TraceEvent[]>;
  metrics: Partial<Record<Mode, Metrics>>;
  traces: Partial<Record<Mode, RunTrace>>;
  replayOf: RecordingInfo | null;
  error: string;
  startedAt: number;
  running: boolean;
}
const turnsOf = (list: TraceEvent[]) => list.filter((e) => e.type === "model.response").length;
const finished = (turn: Turn, m: Mode) => !!turn.traces[m] || turn.events[m].some((e) => e.type === "run.complete" || e.type === "run.error");
function answerOf(turn: Turn, m: Mode): Answer | null {
  const trace = turn.traces[m];
  const raw = trace?.status === "complete" ? trace.answer : (turn.events[m].find((e) => e.type === "run.complete")?.payload as { answer?: unknown } | undefined)?.answer;
  if (raw === undefined) return null;
  return typeof raw === "object" && raw ? (raw as Answer) : { summary: String(raw ?? "") };
}
/** The run so far as short plain lines; a run of weekly reads is folded into one line. */
function stepsOf(list: TraceEvent[]) {
  const steps: string[] = [];
  let weeks = 0;
  for (const event of list) {
    if (event.type === "model.request" || event.type === "model.queue" || event.type === "run.complete") continue;
    if (event.type === "tool.start" && event.name === "list_payments") {
      weeks++;
      const line = "Read " + weeks + (weeks === 1 ? " week" : " weeks") + " of payments";
      if (steps[steps.length - 1]?.startsWith("Read ") && steps[steps.length - 1].includes("of payments")) steps[steps.length - 1] = line;
      else {
        weeks = 1;
        steps.push("Read 1 week of payments");
      }
      continue;
    }
    const text = describe(event);
    if (!text) continue;
    const last = steps[steps.length - 1] || "";
    const again = /^(.*) ×(\d+)$/.exec(last);
    if (last === text) steps[steps.length - 1] = text + " ×2";
    else if (again && again[1] === text) steps[steps.length - 1] = text + " ×" + (Number(again[2]) + 1);
    else steps.push(text);
  }
  return steps;
}
function nowDoing(list: TraceEvent[]) {
  const last = list[list.length - 1];
  if (!last) return "Starting";
  if (last.type === "model.request" || last.type === "mcp.response" || last.type === "discovery.result") return "Thinking";
  const weeks = list.filter((e) => e.type === "tool.start" && e.name === "list_payments").length;
  if (last.name === "list_payments" && (last.type === "tool.start" || last.type === "tool.end")) return "Reading week " + weeks + " of 13";
  return [...list].reverse().map(describe).find(Boolean) || "Thinking";
}

const MONEY = /inr|₹|amount|total|paid|value|sum|spend|limit/i;
const COUNT = /^(payments|accounts|payees|number|count|transactions|devices|weeks?|rows)\b|payments$|count$|accounts$|devices$/i;
function show(value: Cell | undefined, title: string) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    // An explicit currency marker wins; otherwise a label about accounts or payments is a count.
    const money = !/^(payments|accounts|payees|number|count|transactions|devices|weeks?|rows)\b/i.test(title.trim()) && (/inr|₹|amount/i.test(title) || (MONEY.test(title) && !COUNT.test(title.trim()) && !/\b(accounts|payments|payees|devices)\b/i.test(title)));
    return money ? inr(value) : num(value);
  }
  return /^\d{4}-\d{2}-\d{2}/.test(value) ? day(value) : value;
}
/** Every answer as headline facts plus one table; older recordings used a fixed flagged-payments shape. */
function tableOf(answer: Answer): { facts: { label: string; value: string; alert?: boolean }[]; columns: string[]; rows: Cell[][] } {
  if (Array.isArray(answer.columns) && Array.isArray(answer.rows))
    return {
      facts: (answer.facts || []).slice(0, 4).map((f) => ({ label: String(f.label ?? ""), value: show(f.value, String(f.label ?? "")) })),
      columns: answer.columns.map(String),
      rows: answer.rows.filter(Array.isArray),
    };
  const flagged = answer.flagged || [];
  return {
    facts: [
      { label: "payments scanned", value: num(answer.scannedPayments) },
      { label: "flagged", value: num(flagged.length) },
      { label: "on the watchlist", value: num(flagged.filter((f) => f.listed).length), alert: flagged.some((f) => f.listed) },
      { label: "total flagged", value: inr(answer.totalInr ?? flagged.reduce((s, f) => s + (f.amountInr || 0), 0)) },
    ],
    columns: ["Payee", "Date", "Amount", "Watchlist"],
    rows: flagged.map((f) => [f.payee ?? null, f.date ?? null, f.amountInr ?? null, f.listed ? f.reason || "Listed" : f.listed === false ? "Clear" : null]),
  };
}

/** Reveals text the way a streaming reply arrives. */
function Typed({ text, onDone }: { text: string; onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (shown >= text.length) {
      done.current();
      return;
    }
    const timer = setTimeout(() => setShown((n) => Math.min(text.length, n + Math.max(2, Math.ceil(text.length / 110)))), 16);
    return () => clearTimeout(timer);
  }, [shown, text]);
  return (
    <p className="la-summary">
      {text.slice(0, shown)}
      {shown < text.length && <span className="la-caret" />}
    </p>
  );
}

interface Block {
  key: string;
  name: string;
  count: number;
  done: number;
  args: unknown[];
  code?: string;
  inner: Record<string, number>;
  innerTotal: number;
  ms: number;
}
const TITLES: Record<string, string> = {
  exasol_schema: "Read the warehouse schema",
  exasol_query: "Queried the warehouse",
  execute: "Ran a script in the sandbox",
  search: "Searched the tool catalog",
  get_schema: "Loaded the tool schemas it needs",
  list_payments: "Read payment history",
  screen_payee: "Screened a payee",
  get_dispute_status: "Checked a payment for a dispute",
  get_device_history: "Checked devices on an account",
  get_kyc_status: "Checked KYC on an account",
  get_policy: "Read an account's limits",
  get_account: "Read an account",
};
/** The model's tool calls in order; repeats of one tool are folded into one entry with a count. */
function blocksOf(list: TraceEvent[], mode: Mode): Block[] {
  const blocks: Block[] = [];
  const byCall = new Map<string, Block>();
  let running: Block | undefined;
  for (const event of list) {
    const payload = (event.payload || {}) as { params?: { name?: string; arguments?: Record<string, unknown> }; modelToolCallId?: string };
    if (event.type === "mcp.request") {
      const name = payload.params?.name || event.name;
      const last = blocks[blocks.length - 1];
      let block = last && last.name === name && name !== "execute" && name !== "exasol_query" ? last : undefined;
      if (!block) {
        block = { key: event.id, name, count: 0, done: 0, args: [], inner: {}, innerTotal: 0, ms: 0 };
        blocks.push(block);
      }
      block.count++;
      if (block.args.length < 4) block.args.push(payload.params?.arguments ?? {});
      if (name === "execute") {
        block.code = String(payload.params?.arguments?.code ?? "");
        running = block;
      }
      if (payload.modelToolCallId) byCall.set(payload.modelToolCallId, block);
    } else if (event.type === "mcp.response") {
      const block = payload.modelToolCallId ? byCall.get(payload.modelToolCallId) : undefined;
      if (block) {
        block.done++;
        block.ms = Math.max(block.ms, event.durationMs || 0);
      }
    } else if (event.type === "tool.start" && mode === "code" && running) {
      running.inner[event.name] = (running.inner[event.name] || 0) + 1;
      running.innerTotal++;
    }
  }
  return blocks;
}
function hint(block: Block) {
  const first = (block.args[0] || {}) as Record<string, unknown>;
  if (block.name === "exasol_query") return String(first.sql || "").replace(/\s+/g, " ");
  if (block.name === "execute") {
    const lines = (block.code || "").split("\n").length;
    return lines + (lines === 1 ? " line" : " lines") + " of JavaScript";
  }
  if (block.name === "search") return String(first.query ?? first.q ?? "");
  const text = Object.values(first).filter((v) => typeof v === "string" || typeof v === "number").join(", ");
  return block.count > 1 ? text + ", …" : text;
}

function Call({ block, live }: { block: Block; live: boolean }) {
  const [open, setOpen] = useState(false);
  const busy = live && block.done < block.count;
  const isScript = block.name === "execute";
  const detail = block.name === "exasol_query" ? String((block.args[0] as { sql?: string })?.sql || "") : JSON.stringify(block.count > 1 ? block.args : block.args[0], null, 2);
  return (
    <div className={"la-call" + (busy ? " busy" : "") + (isScript ? " script" : "")}>
      <button onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="la-call-state">{busy ? <Loader2 size={14} className="la-spin" /> : <Check size={14} />}</span>
        <strong>{TITLES[block.name] || "Called " + block.name}</strong>
        <code>
          {block.name}
          {block.count > 1 ? " ×" + (busy ? block.done + "/" + block.count : block.count) : ""}
        </code>
        <span className="la-call-hint">{hint(block)}</span>
        <ChevronRight size={14} className={open || isScript ? "open" : ""} />
      </button>
      {isScript && (
        <>
          <pre className="la-code">{block.code}</pre>
          <p className="la-inner">
            {block.innerTotal === 0
              ? busy
                ? "Starting the sandbox"
                : "No tool calls inside the sandbox"
              : (busy ? "Running in the sandbox: " : "Ran in the sandbox: ") +
                Object.entries(block.inner)
                  .map(([name, n]) => name + " ×" + n)
                  .join(" · ")}
          </p>
        </>
      )}
      {open && !isScript && (
        <pre className="la-code">
          {detail}
          {block.count > block.args.length ? "\n… and " + (block.count - block.args.length) + " more calls like these" : ""}
        </pre>
      )}
    </div>
  );
}

function Reply({ turn, earlier, elapsed, watch }: { turn: Turn; earlier: Turn | undefined; elapsed: number; watch: string[] }) {
  const mode = turn.modes[0];
  const list = turn.events[mode],
    trace = turn.traces[mode],
    metrics = turn.metrics[mode];
  const answer = answerOf(turn, mode);
  const ended = finished(turn, mode);
  const failed = trace?.status === "error" ? trace.error : (list.find((e) => e.type === "run.error")?.payload as { error?: string } | undefined)?.error;
  const working = turn.running && !ended;
  const [typed, setTyped] = useState(false);
  const blocks = blocksOf(list, mode);
  const table = answer ? tableOf(answer) : { facts: [], columns: [], rows: [] };
  const rows = table.rows;
  const numeric = table.columns.map((_, i) => rows.length > 0 && rows.every((r) => typeof r[i] === "number" || r[i] === null));
  const risky = (row: Cell[]) => row.some((cell) => typeof cell === "string" && watch.includes(cell));
  const limit = 12;
  const before = earlier?.metrics[earlier.modes[0]];
  const less = (a: number, b: number) => Math.round((1 - b / Math.max(a, 1)) * 100);
  return (
    <article className={"la-reply " + mode + (ended ? " done" : "")}>
      <header>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/nitrostack-logo.png" alt="" width={22} height={22} />
        <strong>Sterling Assist</strong>
        <span className="la-note">{mode === "code" ? "Code Mode" : "tool calling"}{turn.replayOf ? " · recorded run" : ""}</span>
      </header>
      <div className="la-calls">
        {blocks.map((block) => (
          <Call key={block.key} block={block} live={working} />
        ))}
      </div>
      {working && (
        <div className="la-status">
          <span key={nowDoing(list) || "working"} className="la-shimmer">
            {nowDoing(list) || "Working"}
          </span>
          <em>{(elapsed / 1000).toFixed(0)} s</em>
        </div>
      )}
      {failed && (
        <p className="la-fail">
          <TriangleAlert size={15} /> {failed}
        </p>
      )}
      {answer && (
        <div className="la-body">
          <Typed text={answer.summary || "The agent returned data without a summary."} onDone={() => setTyped(true)} />
          {typed && (
            <>
              {table.facts.length > 0 && (
                <div className="la-facts" style={{ gridTemplateColumns: "repeat(" + table.facts.length + ", 1fr)" }}>
                  {table.facts.map((f, i) => (
                    <div key={i} className={f.alert ? "alert" : ""}>
                      <strong>{f.value}</strong>
                      <span>{f.label}</span>
                    </div>
                  ))}
                </div>
              )}
              {rows.length > 0 && (
                <div className="la-tablewrap">
                  <table className="la-table">
                    <thead>
                      <tr>
                        {table.columns.map((title, i) => (
                          <th key={i} className={numeric[i] ? "r" : ""}>
                            {title}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, limit).map((row, r) => (
                        <tr key={r} className={risky(row) ? "listed" : ""} style={{ animationDelay: r * 50 + "ms" }}>
                          {table.columns.map((title, i) => (
                            <td key={i} className={numeric[i] ? "r" : ""}>
                              {show(row[i], title)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {rows.length > limit && (
                <p className="la-muted">
                  Showing {limit} of {rows.length} rows.
                </p>
              )}
              <footer className="la-meta">
                <span>{turnsOf(list)} model turns</span>
                <span>{num(metrics?.toolCalls)} tool calls</span>
                <span>{num(metrics?.inputTokens)} input tokens</span>
                <span>{seconds(metrics?.latencyMs)}</span>
              </footer>
              {before && metrics && earlier && (
                <p className="la-versus">
                  You asked this earlier with {earlier.modes[0] === "code" ? "Code Mode on" : "Code Mode off"}: {num(before.inputTokens)} input tokens in {seconds(before.latencyMs)}. This run used{" "}
                  <b>
                    {metrics.inputTokens <= before.inputTokens ? less(before.inputTokens, metrics.inputTokens) + "% fewer" : Math.abs(less(before.inputTokens, metrics.inputTokens)) + "% more"} tokens
                  </b>{" "}
                  and took{" "}
                  <b>{metrics.latencyMs <= before.latencyMs ? less(before.latencyMs, metrics.latencyMs) + "% less" : Math.abs(less(before.latencyMs, metrics.latencyMs)) + "% more"} time</b>.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </article>
  );
}

interface Warehouse {
  engine: string;
  live: boolean;
  tables: { name: string; rows: number; description: string; columns: { name: string; type: string; description: string }[] }[];
  table: string;
  rows: Record<string, Cell>[];
  elapsedMs: number;
}
interface ToolList {
  mode: Mode;
  catalogSize: number;
  server: string;
  framework: string;
  transport: string;
  definitionBytes: number;
  tools: { name: string; description: string }[];
}
const post = (path: string, body: unknown) =>
  fetch("/api/demo/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => {
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "HTTP " + r.status);
    return data;
  });

export default function AssistConsole() {
  const [status, setStatus] = useState<Status | null>(null),
    [feed, setFeed] = useState<Feed | null>(null),
    [pulse, setPulse] = useState<Pulse | null>(null),
    [draft, setDraft] = useState(""),
    [catalog, setCatalog] = useState(100),
    [codeMode, setCodeMode] = useState(false),
    [turns, setTurns] = useState<Turn[]>([]),
    [recorded, setRecorded] = useState(false),
    [notice, setNotice] = useState(""),
    [now, setNow] = useState(0),
    [panel, setPanel] = useState(false),
    [options, setOptions] = useState(false),
    [view, setView] = useState<"chat" | "database" | "connectors">("chat"),
    [warehouseView, setWarehouseView] = useState<Warehouse | null>(null),
    [toolList, setToolList] = useState<ToolList | null>(null),
    [filter, setFilter] = useState(""),
    [theme, setTheme] = useState<"light" | "dark">("light");
  const abort = useRef<AbortController | null>(null),
    scroller = useRef<HTMLDivElement | null>(null),
    thread = useRef<HTMLDivElement | null>(null),
    stick = useRef(true),
    box = useRef<HTMLTextAreaElement | null>(null),
    nextId = useRef(1);
  const busy = turns.some((t) => t.running);
  const mode: Mode = codeMode ? "code" : "traditional";

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/demo/status");
      const s = (await r.json()) as Status & { error?: string };
      if (!r.ok) throw new Error(s.error);
      setStatus(s);
      if (s.executionMode === "recorded" || !s.providerConfigured) setRecorded(true);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    void refresh();
    try {
      const saved = localStorage.getItem("codemode-talk-theme");
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {}
    return () => abort.current?.abort();
  }, [refresh]);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [f, p] = await Promise.all(
        ["feed", "pulse"].map((path) =>
          fetch("/api/demo/" + path)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ),
      );
      if (!alive) return;
      if (f?.recent) setFeed(f);
      if (p?.points) setPulse(p);
    };
    void load();
    const timer = setInterval(load, 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (!busy) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [busy]);
  const hasTurns = turns.length > 0;
  useEffect(() => {
    const pane = scroller.current,
      inner = thread.current;
    if (!pane || !inner) return;
    const onScroll = () => {
      stick.current = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 160;
    };
    pane.addEventListener("scroll", onScroll);
    const watchSize = new ResizeObserver(() => {
      if (stick.current) pane.scrollTop = pane.scrollHeight;
    });
    watchSize.observe(inner);
    return () => {
      pane.removeEventListener("scroll", onScroll);
      watchSize.disconnect();
    };
  }, [hasTurns, view]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 180) + "px";
  }, [draft, view]);
  const openTable = useCallback((table: string) => {
    post("warehouse", { table })
      .then(setWarehouseView)
      .catch((e) => setNotice(String(e.message || e)));
  }, []);
  useEffect(() => {
    if (view === "database" && !warehouseView) openTable("payments");
  }, [view, warehouseView, openTable]);
  useEffect(() => {
    if (view !== "connectors") return;
    let alive = true;
    setToolList(null);
    post("tools", { mode, catalogSize: catalog })
      .then((t) => alive && setToolList(t))
      .catch((e) => setNotice(String(e.message || e)));
    return () => {
      alive = false;
    };
  }, [view, mode, catalog]);

  const questions = status?.sterling?.questions || [{ label: "The shaadi question", prompt: FALLBACK_QUESTION }];
  const saved = useMemo(
    () => (status?.recordings || []).filter((r) => r.domain === "lifafa" && MODES.every((m) => r.modes.includes(m))),
    [status],
  );

  const send = async (text: string, useRecorded = recorded) => {
    const prompt = text.trim();
    if (!prompt || busy) return;
    const recording = useRecorded ? saved.find((r) => r.prompt.trim() === prompt) || null : null;
    if (useRecorded && !recording) {
      setNotice("No recorded run is saved for that question. Pick one of the suggestions, or turn Recorded runs off.");
      return;
    }
    const id = nextId.current++;
    const patch = (change: (turn: Turn) => Turn) => setTurns((all) => all.map((turn) => (turn.id === id ? change(turn) : turn)));
    setNotice("");
    setDraft("");
    setOptions(false);
    setView("chat");
    stick.current = true;
    setTurns((all) => [...all, { id, prompt, modes: [mode], events: blank(), metrics: {}, traces: {}, replayOf: null, error: "", startedAt: Date.now(), running: true }]);
    abort.current = new AbortController();
    try {
      const r = await fetch("/api/demo/" + (recording ? "replay" : "run"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(recording ? { id: recording.id, mode } : { mode, prompt, catalogSize: catalog, domain: "lifafa" }),
        signal: abort.current.signal,
      });
      if (!r.ok) throw new Error((await r.json()).error || "HTTP " + r.status);
      if (!r.body) throw new Error("Streaming response unavailable");
      const reader = r.body.getReader(),
        decoder = new TextDecoder();
      let pending = "";
      while (true) {
        const { value, done } = await reader.read();
        pending += decoder.decode(value, { stream: !done });
        let boundary;
        while ((boundary = pending.indexOf("\n\n")) >= 0) {
          const frame = pending.slice(0, boundary);
          pending = pending.slice(boundary + 2);
          const data = frame
            .split("\n")
            .filter((l) => l.startsWith("data: "))
            .map((l) => l.slice(6))
            .join("\n");
          if (!data) continue;
          const message = JSON.parse(data) as StreamMessage;
          if (message.type === "session.error") throw new Error((message as { error: string }).error);
          if (message.type === "session.replay") {
            const info = (message as { recording: RecordingInfo }).recording;
            patch((turn) => ({ ...turn, replayOf: info }));
          }
          if (message.type === "session.complete") {
            const done = (message as { traces: RunTrace[] }).traces;
            patch((turn) => ({
              ...turn,
              traces: { ...turn.traces, ...Object.fromEntries(done.map((trace) => [trace.mode, trace])) },
              metrics: { ...turn.metrics, ...Object.fromEntries(done.map((trace) => [trace.mode, trace.metrics])) },
            }));
          }
          if ("mode" in message) {
            const event = message as TraceEvent;
            patch((turn) => ({
              ...turn,
              events: { ...turn.events, [event.mode]: [...turn.events[event.mode], event] },
              metrics: event.metrics ? { ...turn.metrics, [event.mode]: event.metrics } : turn.metrics,
            }));
          }
        }
        if (done) break;
      }
      void refresh();
    } catch (e) {
      const stopped = e instanceof Error && e.name === "AbortError";
      patch((turn) => ({ ...turn, error: stopped ? "Stopped." : e instanceof Error ? e.message : String(e) }));
    } finally {
      patch((turn) => ({ ...turn, running: false }));
      abort.current = null;
    }
  };
  const stop = () => abort.current?.abort();
  const switchTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("codemode-talk-theme", next);
    } catch {}
  };
  const setAmbient = async (on: boolean) => {
    const r = await fetch("/api/demo/ambient", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ on }) }).catch(() => null);
    if (r?.ok) setPulse((p) => (p ? { ...p, ambient: on } : p));
    else setNotice("Background traffic needs the local agent backend (npm run demo).");
  };

  const active = turns[turns.length - 1];
  const warehouse = status?.sterling?.warehouse;
  const watch = feed?.watchlist || [];
  const peak = Math.max(1, ...(pulse?.points || []).map((p) => p.inputTokens));
  /** The most recent finished run of the active question in each mode. */
  const latest = (m: Mode) => (active ? [...turns].reverse().find((t) => t.prompt === active.prompt && t.modes[0] === m) : undefined);
  const exposed = codeMode ? 3 : catalog;

  const composer = (
    <div className="la-composer">
      {notice && (
        <p className="la-notice">
          <TriangleAlert size={14} /> {notice}
        </p>
      )}
      {options && (
        <div className="la-options">
          <label className="la-select">
            Tools on the MCP server
            <select value={catalog} onChange={(e) => setCatalog(Number(e.target.value))} disabled={recorded}>
              {[10, 100, 1000].map((n) => (
                <option key={n} value={n}>
                  {n.toLocaleString("en-IN")}
                </option>
              ))}
            </select>
          </label>
          <label className="la-check">
            <input type="checkbox" checked={recorded} disabled={status?.executionMode === "recorded"} onChange={(e) => setRecorded(e.target.checked)} />
            Replay recorded runs (offline fallback)
          </label>
        </div>
      )}
      <div className="la-box">
        <textarea
          ref={box}
          aria-label="Message Sterling Assist"
          placeholder="Ask about any account, payee or payment"
          value={draft}
          rows={1}
          spellCheck={false}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(draft);
            }
          }}
        />
        <div className="la-tools">
          <button className={"la-switch" + (codeMode ? " on" : "")} role="switch" aria-checked={codeMode} onClick={() => setCodeMode(!codeMode)} disabled={busy}>
            <i />
            <Code2 size={15} /> Code Mode
          </button>
          <button className="la-chip" onClick={() => setView("connectors")} title="See the connected MCP server">
            <Plug size={14} /> Sterling MCP · {num(exposed)} tools
          </button>
          <button className="la-chip" onClick={() => setView("database")} title="Open the database">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="la-exa" src="/exasol-mark.png" alt="" width={16} height={16} /> {warehouse?.live ? "Exasol" : "Exasol · stand-in"}
          </button>
          <span className="la-spacer" />
          <button className={"la-icon" + (options ? " on" : "")} onClick={() => setOptions(!options)} aria-label="Options" aria-expanded={options}>
            <Settings2 size={17} />
          </button>
          {busy ? (
            <button className="la-send stop" onClick={stop} aria-label="Stop">
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button className="la-send" onClick={() => void send(draft)} disabled={!draft.trim()} aria-label="Send">
              <ArrowUp size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const shown = warehouseView?.tables.find((t) => t.name === warehouseView.table);
  const visibleTools = (toolList?.tools || []).filter((t) => !filter.trim() || (t.name + " " + t.description).toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <main className={"la app" + (panel ? " with-panel" : "")} data-theme={theme}>
      <nav className="la-nav">
        <a className="la-brand" href="/?slide=21">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/nitrostack-logo.png" alt="NitroStack" width={28} height={28} />
          <strong>Sterling Assist</strong>
        </a>
        <button
          className="la-new"
          disabled={busy}
          onClick={() => {
            setTurns([]);
            setView("chat");
          }}
        >
          <Plus size={16} /> New chat
        </button>
        <div className="la-navlist">
          {(
            [
              ["chat", "Chat", MessageSquare],
              ["database", "Database", Database],
              ["connectors", "Connectors", Plug],
            ] as const
          ).map(([key, label, Icon]) => (
            <button key={key} className={view === key ? "on" : ""} onClick={() => setView(key)}>
              {key === "database" ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="la-exa" src="/exasol-mark.png" alt="" width={16} height={16} />
                </>
              ) : (
                <Icon size={16} />
              )}{" "}
              {label}
            </button>
          ))}
        </div>
        {turns.length > 0 && (
          <div className="la-recent">
            <span>This chat</span>
            {turns.map((turn) => (
              <button
                key={turn.id}
                onClick={() => {
                  setView("chat");
                  setTimeout(() => document.getElementById("turn-" + turn.id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
                }}
              >
                <i className={turn.modes[0]} />
                {turn.replayOf?.prompt || turn.prompt}
              </button>
            ))}
          </div>
        )}
        <div className="la-navfoot">
          <span className={"la-pill" + (recorded ? "" : " live")}>
            <Radio size={13} />
            {recorded ? "Recorded runs" : status?.model || "Connecting"}
          </span>
          <a href={(status?.grafana?.url || "http://localhost:3300") + "/d/sterling-assist?kiosk&refresh=2s&from=now-5m&to=now"} target="_blank" rel="noreferrer" title={status?.grafana?.ready ? "Opens Grafana in a new tab" : "Grafana is not running. Start Docker Desktop, then npm run observability:start"}>
            <Activity size={14} /> Live metrics{status && !status.grafana?.ready ? " (not running)" : ""}
          </a>
          <a href="/demo/lab">
            <FlaskConical size={14} /> Engineer lab
          </a>
          <button onClick={switchTheme}>
            {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />} {theme === "dark" ? "Light" : "Dark"} theme
          </button>
          <a href="/?slide=21">
            <ArrowLeft size={14} /> Back to the talk
          </a>
        </div>
      </nav>

      <section className="la-main">
        <header className="la-top">
          <h2>{view === "chat" ? "Risk operations" : view === "database" ? "Database" : "Connectors"}</h2>
          <div className="la-top-right">
            <span className="la-pill">
              <Wrench size={13} /> {codeMode ? "Code Mode on · 3 tools sent to the model" : "Code Mode off · " + num(catalog) + " tools sent to the model"}
            </span>
            <button onClick={() => setPanel(!panel)} aria-pressed={panel}>
              <PanelRight size={15} /> Run details
            </button>
          </div>
        </header>

        {view === "chat" &&
          (turns.length === 0 ? (
            <div className="la-hero">
              <h1>What do you want to check?</h1>
              <p>
                {feed
                  ? num(feed.totalPayments) + " payments across " + num(feed.networkAccounts) + " accounts, connected through the Sterling MCP server."
                  : "Connecting to the ledger"}
              </p>
              {composer}
              <div className="la-cards">
                {questions.map((q) => (
                  <button key={q.label} onClick={() => void send(q.prompt)}>
                    <strong>{q.label}</strong>
                    <span>{q.prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="la-scroll" ref={scroller}>
                <div className="la-thread" ref={thread}>
                  {turns.map((turn) => (
                    <div className="la-turn" key={turn.id} id={"turn-" + turn.id}>
                      <div className="la-user">{turn.replayOf?.prompt || turn.prompt}</div>
                      <Reply
                        turn={turn}
                        earlier={[...turns].reverse().find((t) => t.id < turn.id && t.prompt === turn.prompt && t.modes[0] !== turn.modes[0] && !!t.traces[t.modes[0]] && t.traces[t.modes[0]]!.status === "complete")}
                        elapsed={now - turn.startedAt}
                        watch={watch}
                      />
                      {turn.error && (
                        <p className="la-fail">
                          <TriangleAlert size={15} /> {turn.error}
                        </p>
                      )}
                      {!turn.running && turn === active && !turn.error && (
                        <button
                          className="la-again"
                          onClick={() => {
                            setCodeMode(turn.modes[0] !== "code");
                            setDraft(turn.prompt);
                            box.current?.focus();
                          }}
                        >
                          <Code2 size={14} /> Ask again with Code Mode {turn.modes[0] === "code" ? "off" : "on"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="la-dock">{composer}</div>
            </>
          ))}

        {view === "database" && (
          <div className="la-page">
            <div className="la-pagehead">
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="la-exa-word" src="/exasol-logo.svg" alt="Exasol" width={148} height={37} />
                <h1>{warehouseView?.live ? "Sterling schema" : "Sterling warehouse · stand-in"}</h1>
                <p>
                  {warehouseView
                    ? warehouseView.live
                      ? "Schema STERLING in Exasol. The agent reads it through the MCP server's exasol_query tool."
                      : "No Exasol connection is configured on this machine, so these tables are served from a local SQL file with the same schema. The agent reads them through the MCP server's exasol_query tool."
                    : "Opening the warehouse"}
                </p>
              </div>
              {warehouseView && <span className="la-note">{warehouseView.engine} · preview in {warehouseView.elapsedMs} ms</span>}
            </div>
            {warehouseView && (
              <div className="la-db">
                <div className="la-tables">
                  {warehouseView.tables.map((t) => (
                    <button key={t.name} className={t.name === warehouseView.table ? "on" : ""} onClick={() => openTable(t.name)}>
                      <strong>{t.name}</strong>
                      <span>{num(t.rows)} rows</span>
                    </button>
                  ))}
                  <div className="la-arriving">
                    <span>Arriving now</span>
                    {(feed?.recent || []).slice(0, 5).map((p) => (
                      <p key={p.id}>
                        <b>{inr(p.amountInr)}</b> {p.payee}
                      </p>
                    ))}
                  </div>
                </div>
                <div className="la-grid">
                  <p className="la-muted">{shown?.description}</p>
                  <div className="la-tablewrap">
                    <table className="la-table data">
                      <thead>
                        <tr>
                          {shown?.columns.map((c) => (
                            <th key={c.name} title={c.description}>
                              {c.name}
                              <em>{c.type}</em>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {warehouseView.rows.map((row, r) => (
                          <tr key={r} className={Object.values(row).some((cell) => typeof cell === "string" && watch.includes(cell)) ? "listed" : ""}>
                            {shown?.columns.map((c) => (
                              <td key={c.name}>{typeof row[c.name] === "number" ? num(row[c.name] as number) : String(row[c.name] ?? "—")}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="la-muted">
                    First {warehouseView.rows.length} of {num(shown?.rows)} rows.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {view === "connectors" && (
          <div className="la-page">
            <div className="la-pagehead">
              <div>
                <h1>Sterling MCP server</h1>
                <p>
                  One MCP server, built with NitroStack, gives the agent its tools: the warehouse, payments, screening, disputes and the rest of the bank&apos;s catalog. Code Mode changes what the model is shown, not what the server can do.
                </p>
              </div>
              <span className="la-note">{toolList ? toolList.framework + " · " + toolList.transport + " · connected" : "connecting"}</span>
            </div>
            <div className="la-conn">
              <button className={"la-switch big" + (codeMode ? " on" : "")} role="switch" aria-checked={codeMode} onClick={() => setCodeMode(!codeMode)} disabled={busy}>
                <i />
                <Code2 size={16} /> Code Mode
              </button>
              <div className="la-nums three">
                <div>
                  <strong>{toolList ? num(toolList.tools.length) : "—"}</strong>
                  <span>tool definitions sent to the model</span>
                </div>
                <div>
                  <strong>{toolList ? num(Math.ceil(toolList.definitionBytes / 4)) : "—"}</strong>
                  <span>tokens of definitions, estimated</span>
                </div>
                <div>
                  <strong>{num(catalog)}</strong>
                  <span>tools on the server</span>
                </div>
              </div>
            </div>
            <input className="la-filter" placeholder="Filter tools" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <ul className="la-toollist">
              {visibleTools.slice(0, 120).map((t) => (
                <li key={t.name}>
                  <code>{t.name}</code>
                  <span>{t.description}</span>
                </li>
              ))}
            </ul>
            {visibleTools.length > 120 && <p className="la-muted">Showing 120 of {num(visibleTools.length)} tools.</p>}
          </div>
        )}
      </section>

      {panel && (
        <aside className="la-side">
          <h2>Run details</h2>
          {MODES.map((m) => {
            const turn = latest(m);
            const list = turn?.events[m] || [];
            const mm = turn?.metrics[m];
            const ended = !!turn && finished(turn, m);
            const isRunning = !!turn?.running && !ended;
            return (
              <div key={m} className={"la-run " + m + (isRunning ? " running" : "")}>
                <header>
                  <strong>{m === "code" ? "Code Mode on" : "Code Mode off"}</strong>
                  <span>{isRunning ? "Running" : ended ? (turn?.traces[m]?.status === "error" ? "Failed" : "Done") : "Not asked yet"}</span>
                </header>
                <div className="la-strip" aria-label="Model turns and tool calls, in order">
                  {list
                    .filter((e) => e.type === "model.response" || e.type === "tool.start")
                    .slice(-90)
                    .map((e) => (
                      <i key={e.id} className={e.type === "model.response" ? "turn" : "call"} title={e.type === "model.response" ? "Model turn" : e.name} />
                    ))}
                </div>
                <div className="la-nums">
                  <div>
                    <strong>{mm ? num(turnsOf(list)) : "—"}</strong>
                    <span>model turns</span>
                  </div>
                  <div>
                    <strong>{num(mm?.toolCalls)}</strong>
                    <span>tool calls</span>
                  </div>
                  <div>
                    <strong>{num(mm?.inputTokens)}</strong>
                    <span>input tokens</span>
                  </div>
                  <div>
                    <strong>{seconds(mm?.latencyMs)}</strong>
                    <span>time</span>
                  </div>
                </div>
              </div>
            );
          })}
          <p className="la-legend">
            <i className="turn" /> model turn <i className="call" /> tool call
          </p>
          <div className="la-fleet">
            <header>
              <h3>All requests</h3>
              <label className="la-check">
                <input type="checkbox" checked={!!pulse?.ambient} onChange={(e) => void setAmbient(e.target.checked)} />
                Replay recorded traffic
              </label>
            </header>
            {pulse?.points.length ? (
              MODES.map((m) => {
                const total = pulse.totals[m];
                return (
                  <div key={m} className={"la-spark " + m}>
                    <span>
                      {m === "code" ? "Code Mode on" : "Code Mode off"}
                      <b>{total ? num(Math.round(total.inputTokens / Math.max(total.runs, 1))) : "—"}</b>
                      avg input tokens · {total?.runs ?? 0} requests
                    </span>
                    <div>
                      {pulse.points
                        .filter((p) => p.mode === m)
                        .slice(-44)
                        .map((p, i) => (
                          <i key={p.at + i} className={p.source} style={{ height: Math.max(4, (p.inputTokens / peak) * 100) + "%" }} title={num(p.inputTokens) + " input tokens"} />
                        ))}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="la-muted">No requests since the agent started.</p>
            )}
          </div>
        </aside>
      )}
    </main>
  );
}
