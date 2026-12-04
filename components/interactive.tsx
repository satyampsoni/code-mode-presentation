"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Hand, Play, RotateCcw, ShieldAlert } from "lucide-react";
import { Metric } from "./visuals";
import { workflow } from "../lib/slides";

/* ───────────────────────── Ask the room: hands-up poll ───────────────────────── */

const pollRows = [
  "I use an AI assistant at work",
  "I have connected one to a company system",
  "I could explain MCP to a colleague",
];
const pollLevels = ["", "A few", "About half", "Most"];

export function HandsPoll() {
  const [levels, setLevels] = useState([0, 0, 0]);
  return (
    <>
      <p className="lede">Keep your hand up for as long as the sentence is true for you</p>
      <div className="poll-rows">
        {pollRows.map((row, i) => (
          <motion.button
            key={row}
            className={"poll-row" + (levels[i] ? " counted" : "")}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.12, duration: 0.3 }}
            onClick={() =>
              setLevels((current) => current.map((v, j) => (j === i ? (v + 1) % 4 : v)))
            }
          >
            <span className="poll-hand">
              <Hand size={26} strokeWidth={1.5} />
            </span>
            <strong>{row}</strong>
            <span className="poll-meter">
              <i style={{ width: (levels[i] / 3) * 100 + "%" }} />
            </span>
            <em>{pollLevels[levels[i]] || "Tap to record the room"}</em>
          </motion.button>
        ))}
      </div>
      <p className="footnote">
        No wrong answers. The first half of this talk needs no MCP background, and the second half
        is where the people who already run it should get something new.
      </p>
    </>
  );
}

/* ───────────────────────── Ask the room: quiz ───────────────────────── */

type QuizSpec = {
  setup?: string;
  options: string[];
  answer: number;
  why: string;
};

export const quizzes: Record<string, QuizSpec> = {
  "quiz-turns": {
    setup: "One question from Meera. Three lookups. One answer.",
    options: ["Once", "Twice", "Four times", "Eight times"],
    answer: 2,
    why: "Once to pick each of the three tools, and once more to write the answer. Before every one of those calls, the previous results are added to the conversation.",
  },
  "quiz-context": {
    setup:
      "The window holds 200,000 tokens. Each tool description costs about 200. The conversation itself needs 20,000.",
    options: ["About 90% is left", "About half is left", "About 10% is left", "Nothing. It no longer fits"],
    answer: 3,
    why: "1,000 × 200 = 200,000 tokens. The descriptions fill the whole window before the first question is asked, and the conversation pushes it 20,000 over.",
  },
  "quiz-codemode": {
    setup:
      "Same wedding question. This time the model writes one short script that lists the payments, filters them and screens the payee.",
    options: ["One", "Two", "Four, same as before", "It grows with the number of payments"],
    answer: 1,
    why: "One call to write the script and one to read what it returned. The three lookups, and any loop over the payments, run outside the model.",
  },
  "quiz-trust": {
    setup: "The script was written by a model a second ago. Nobody reviewed it.",
    options: [
      "Stop a script that never finishes",
      "Cap how many tools one script may call",
      "Keep the script off the network and the disk",
      "Decide whether this user may see this data",
    ],
    answer: 3,
    why: "Limits and isolation come from the runtime. Who may do what is still decided by the system that owns the data, using the real user's identity.",
  },
};

export function Quiz({ id }: { id: string }) {
  const quiz = quizzes[id];
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const n = Number(event.key);
      if (n >= 1 && n <= quiz.options.length) setPicked(n - 1);
      if (event.key === "Enter") setRevealed(true);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [quiz.options.length]);
  return (
    <div className="quiz">
      {quiz.setup && <p className="lede">{quiz.setup}</p>}
      <div className="quiz-options">
        {quiz.options.map((option, i) => {
          const state = revealed
            ? i === quiz.answer
              ? " correct"
              : i === picked
                ? " wrong"
                : " dimmed"
            : i === picked
              ? " picked"
              : "";
          return (
            <motion.button
              key={option}
              className={"quiz-option" + state}
              aria-pressed={i === picked}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.08, duration: 0.3 }}
              onClick={() => setPicked(i)}
            >
              <span>{revealed && i === quiz.answer ? <Check size={22} /> : "ABCD"[i]}</span>
              <strong>{option}</strong>
              {!revealed && i === picked && <em>The room says</em>}
            </motion.button>
          );
        })}
      </div>
      <div className="quiz-bottom">
        <AnimatePresence mode="wait">
          {revealed ? (
            <motion.div
              key="why"
              className="quiz-why"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <span>
                {picked === null
                  ? "The answer"
                  : picked === quiz.answer
                    ? "The room got it"
                    : "Not quite"}
              </span>
              <p>{quiz.why}</p>
            </motion.div>
          ) : (
            <motion.div key="ask" className="quiz-ask" exit={{ opacity: 0 }}>
              <button className="primary-button" onClick={() => setRevealed(true)}>
                Reveal the answer
              </button>
              <span>Take a show of hands, click the room’s pick, then reveal · keys 1–4 and Enter</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ───────────────────────── Live sandbox ───────────────────────── */

const payments = (
  [
    ["Phoolwala Flowers", 18500, "2026-09-04"],
    ["Chai Tapri", 240, "2026-09-06"],
    ["DJ Rocky", 150000, "2026-09-11"],
    ["Invitation Press", 32000, "2026-09-12"],
    ["Sharma Caterers", 420000, "2026-09-18"],
    ["Metro Recharge", 500, "2026-09-20"],
    ["Mehendi by Pooja", 110000, "2026-09-27"],
    ["Band Baaja Co", 85000, "2026-10-02"],
    ["Tent House", 64000, "2026-10-05"],
    ["Kirana Store", 1890, "2026-10-07"],
    ["Royal Banquet Hall", 600000, "2026-10-10"],
    ["Pandit ji", 21000, "2026-10-12"],
    ["Mithai Bhandar", 46000, "2026-10-15"],
    ["Auto Rickshaw", 180, "2026-10-16"],
    ["Tailor Master", 27500, "2026-10-19"],
    ["Photo Studio", 95000, "2026-10-22"],
    ["Ghodi Wala", 15000, "2026-10-25"],
    ["Electricity Bill", 3400, "2026-10-28"],
    ["Paan Corner", 2200, "2026-11-01"],
    ["Fireworks Depot", 38000, "2026-11-05"],
    ["Mobile Recharge", 719, "2026-11-12"],
    ["Cousin Bunty", 5100, "2026-11-20"],
  ] as const
).map(([payee, amountInr, date], i) => ({ id: "upi_" + (1001 + i), payee, amountInr, date }));

const CALL_BUDGET = 10;
const TIME_LIMIT_MS = 3000;

// The whole sandbox runs in a Web Worker: its own thread, no access to the page,
// and it can be terminated from outside when it runs too long.
const workerSource =
  "const PAYMENTS = " +
  JSON.stringify(payments) +
  ";\nconst BUDGET = " +
  CALL_BUDGET +
  ";\n" +
  String.raw`
const send = postMessage.bind(self);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let calls = 0;
async function tool(name, args, run, describe) {
  calls += 1;
  const id = calls;
  if (id > BUDGET) throw new Error("Tool-call budget used up: " + BUDGET + " calls allowed per script");
  send({ type: "call", id, name, args: JSON.stringify(args ?? {}) });
  await wait(260);
  const out = run();
  send({ type: "result", id, bytes: JSON.stringify(out).length, summary: describe(out) });
  return out;
}
const vpaOf = (input) => (typeof input === "string" ? input : input && input.vpa);
const sterling = Object.freeze({
  listPayments: (input) => tool("listPayments", input, () => PAYMENTS.map((p) => ({ ...p })), (out) => out.length + " UPI payments"),
  getPolicy: (input) => tool("getPolicy", input, () => ({ vpa: vpaOf(input), limitInr: 100000 }), () => "limit ₹1,00,000"),
  screenPayee: (input) => {
    const name = typeof input === "string" ? input : input && input.name;
    return tool("screenPayee", input, () => ({ name, listed: name === "DJ Rocky", list: "Sterling watchlist" }), (out) => out.name + (out.listed ? " · on the watchlist" : " · clear"));
  },
  getAccount: (input) => tool("getAccount", input, () => ({ vpa: vpaOf(input), holder: "Meera", kyc: "full" }), () => "Meera · full KYC"),
});
self.onmessage = async (event) => {
  try {
    const AsyncFunction = (async () => {}).constructor;
    // The script receives the SDK and nothing else. Network and worker globals are shadowed.
    const script = new AsyncFunction("sterling", "fetch", "XMLHttpRequest", "WebSocket", "importScripts", "postMessage", "self", "globalThis", event.data);
    const result = await script(sterling);
    send({ type: "done", json: JSON.stringify(result === undefined ? null : result, null, 2) });
  } catch (error) {
    send({ type: "error", name: String(error && error.name), message: String((error && error.message) || error) });
  }
};
`;

const VPA = '{ vpa: "meera@sterling" }';
const presets = [
  { label: "Wedding review", code: workflow },
  {
    label: "Screen all four",
    code: [
      "const payments = await sterling.listPayments(" + VPA + ");",
      'const policy = await sterling.getPolicy({ vpa: "meera@sterling" });',
      "const flagged = payments.filter((p) => p.amountInr >= policy.limitInr);",
      "",
      "// Four lookups at once. No extra model turns.",
      "const screens = await Promise.all(",
      "  flagged.map((p) => sterling.screenPayee({ name: p.payee }))",
      ");",
      "",
      "return {",
      "  flagged: flagged.length,",
      "  listed: screens.filter((s) => s.listed).map((s) => s.name),",
      "};",
    ].join("\n"),
  },
  {
    label: "Screen everyone",
    code: [
      "const payments = await sterling.listPayments(" + VPA + ");",
      "",
      "// 22 payees. The budget is " + CALL_BUDGET + " tool calls.",
      "const screens = [];",
      "for (const p of payments) {",
      "  screens.push(await sterling.screenPayee({ name: p.payee }));",
      "}",
      "",
      "return screens.filter((s) => s.listed);",
    ].join("\n"),
  },
  {
    label: "Runaway loop",
    code: [
      "const payments = await sterling.listPayments(" + VPA + ");",
      "",
      "// A bug a model could easily write",
      "while (payments.length > 0) {",
      "  // nothing ever leaves the list",
      "}",
      "",
      "return payments;",
    ].join("\n"),
  },
  {
    label: "Forbidden call",
    code: [
      "const payments = await sterling.listPayments(" + VPA + ");",
      "",
      "// Not part of the SDK this sandbox was given",
      'await admin.deleteAll({ vpa: "meera@sterling" });',
      "",
      "return payments.length;",
    ].join("\n"),
  },
];

type Call = { id: number; name: string; args: string; bytes?: number; summary?: string };
type Run =
  | { status: "idle" | "running" }
  | { status: "done"; json: string }
  | { status: "stopped"; reason: string };

const tokens = (bytes: number) => Math.ceil(bytes / 4);

function explain(name: string, message: string) {
  const missing = /^(\w+) is not defined$/.exec(message);
  if (name === "ReferenceError" && missing)
    return "“" + missing[1] + "” was never handed to this sandbox, so the script cannot reach it.";
  if (/^(fetch|XMLHttpRequest|WebSocket|importScripts) is not/.test(message))
    return "No network access from inside this sandbox.";
  return message;
}

export function SandboxPlayground() {
  const [preset, setPreset] = useState(0);
  const [code, setCode] = useState(presets[0].code);
  const [calls, setCalls] = useState<Call[]>([]);
  const [run, setRun] = useState<Run>({ status: "idle" });
  const session = useRef<{ worker: Worker; timer: ReturnType<typeof setTimeout>; url: string } | null>(null);

  const stop = () => {
    if (!session.current) return;
    session.current.worker.terminate();
    clearTimeout(session.current.timer);
    URL.revokeObjectURL(session.current.url);
    session.current = null;
  };
  useEffect(() => stop, []);

  const start = (source: string) => {
    stop();
    setCalls([]);
    setRun({ status: "running" });
    const url = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
    const worker = new Worker(url);
    const timer = setTimeout(() => {
      stop();
      setRun({
        status: "stopped",
        reason: "Time limit reached. The sandbox was shut down after " + TIME_LIMIT_MS / 1000 + " seconds.",
      });
    }, TIME_LIMIT_MS);
    session.current = { worker, timer, url };
    worker.onmessage = ({ data }) => {
      if (data.type === "call")
        setCalls((list) => [...list, { id: data.id, name: data.name, args: data.args }]);
      if (data.type === "result")
        setCalls((list) =>
          list.map((call) =>
            call.id === data.id ? { ...call, bytes: data.bytes, summary: data.summary } : call,
          ),
        );
      if (data.type === "done") {
        stop();
        setRun({ status: "done", json: data.json });
      }
      if (data.type === "error") {
        stop();
        setRun({ status: "stopped", reason: explain(data.name, data.message) });
      }
    };
    worker.onerror = (event) => {
      event.preventDefault();
      stop();
      setRun({ status: "stopped", reason: explain("", event.message || "The script could not start.") });
    };
    worker.postMessage(source);
  };

  const choose = (i: number) => {
    stop();
    setPreset(i);
    setCode(presets[i].code);
    setCalls([]);
    setRun({ status: "idle" });
  };

  const stayed = calls.reduce((sum, call) => sum + (call.bytes ?? 0), 0);
  const returned = run.status === "done" ? run.json.length : 0;
  const finished = run.status === "done" || run.status === "stopped";
  return (
    <div className="playground">
      <div className="playground-editor">
        <div className="playground-presets" role="tablist" aria-label="Example scripts">
          {presets.map((p, i) => (
            <button
              key={p.label}
              role="tab"
              aria-selected={i === preset}
              className={i === preset ? "selected" : ""}
              onClick={() => choose(i)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="terminal">
          <div className="terminal-top">
            <span className="traffic">
              <i />
              <i />
              <i />
            </span>
            <span>written by the model · edit it</span>
            <span>⌘</span>
          </div>
          <textarea
            aria-label="Script to run in the sandbox"
            spellCheck={false}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </div>
        <div className="playground-run">
          <button className="primary-button" onClick={() => start(code)}>
            {finished ? <RotateCcw size={17} /> : <Play size={17} fill="currentColor" />}
            {run.status === "running" ? "Running…" : finished ? "Run again" : "Run in the sandbox"}
          </button>
          <span>
            Limits: {CALL_BUDGET} tool calls · {TIME_LIMIT_MS / 1000} seconds · only <code>sterling</code> in scope
          </span>
        </div>
      </div>
      <div className="playground-side">
        <div className={"playground-box inside" + (run.status === "running" ? " live" : "")}>
          <header>
            <strong>Inside the sandbox</strong>
            <span>The model never sees these</span>
          </header>
          <div className="playground-calls">
            {calls.length === 0 && <p className="playground-empty">Run the script to watch its tool calls.</p>}
            {calls.slice(-6).map((call) => (
              <motion.div
                key={call.id}
                className={"playground-call" + (call.summary ? " done" : "")}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
              >
                <span>{call.id}</span>
                <code>sterling.{call.name}()</code>
                <em>{call.summary ?? "running…"}</em>
                <b>{call.bytes ? "≈ " + tokens(call.bytes).toLocaleString() + " tokens" : ""}</b>
              </motion.div>
            ))}
          </div>
        </div>
        <div
          className={
            "playground-box outside" +
            (run.status === "done" ? " ok" : run.status === "stopped" ? " stopped" : "")
          }
        >
          <header>
            <strong>{run.status === "stopped" ? "Stopped by the sandbox" : "Back to the model"}</strong>
            <span>
              {run.status === "done"
                ? "≈ " + tokens(returned).toLocaleString() + " tokens"
                : run.status === "stopped"
                  ? "The model gets this message, not the data"
                  : "Only the return value"}
            </span>
          </header>
          {run.status === "done" && <pre>{run.json}</pre>}
          {run.status === "stopped" && (
            <p className="playground-stop">
              <ShieldAlert size={20} /> {run.reason}
            </p>
          )}
          {(run.status === "idle" || run.status === "running") && (
            <p className="playground-empty">
              {run.status === "running" ? "Waiting for the script to return…" : "Nothing yet."}
            </p>
          )}
        </div>
        <div className="metric-pair playground-metrics">
          <Metric value={run.status === "idle" ? 0 : finished ? 2 : 1} label="model turns" tone="blue" />
          <Metric value={calls.length + " / " + CALL_BUDGET} label="tool calls" tone="amber" />
          <Metric value={"≈ " + tokens(stayed).toLocaleString()} label="tokens kept inside" tone="slate" />
          <Metric value={"≈ " + tokens(returned).toLocaleString()} label="tokens returned" tone="slate" />
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Enterprise checklist ───────────────────────── */

const reviewCards = [
  [
    "Who is it acting for?",
    "Pass the real user’s identity on every tool call. The agent should not hold a shared super-user key.",
    "Identity",
  ],
  [
    "What can it touch?",
    "Hand the sandbox only the functions this task needs. Each tool still checks permissions itself.",
    "Authorization",
  ],
  [
    "Can it run away?",
    "Set time, memory and tool-call budgets in the runtime, and stop the script when one is hit.",
    "Limits",
  ],
  [
    "What did it do?",
    "Log every tool call the script makes, including the ones whose results the model never sees.",
    "Audit",
  ],
  [
    "What reaches the model?",
    "Return totals and matches, not raw rows. Customer data can stay in the runtime.",
    "Data boundary",
  ],
  [
    "What does it cost?",
    "Fewer tool descriptions loaded and fewer model calls. Measure it on your own workload.",
    "Cost",
  ],
] as const;

export function EnterpriseReview() {
  const [open, setOpen] = useState<number[]>([]);
  const all = open.length === reviewCards.length;
  return (
    <>
      <p className="lede">Which one would your security team ask first? Call it out</p>
      <div className="review-grid">
        {reviewCards.map(([question, answer, tag], i) => {
          const shown = open.includes(i);
          return (
            <motion.button
              key={question}
              className={"review-card" + (shown ? " open" : "")}
              aria-expanded={shown}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, duration: 0.3 }}
              onClick={() =>
                setOpen((list) => (shown ? list.filter((n) => n !== i) : [...list, i]))
              }
            >
              <span>{tag}</span>
              <strong>{question}</strong>
              <p>{shown ? answer : "Tap to answer"}</p>
            </motion.button>
          );
        })}
      </div>
      <div className="play-row">
        <button
          className="subtle-button"
          onClick={() => setOpen(all ? [] : reviewCards.map((_, i) => i))}
        >
          {all ? "Hide the answers" : "Show all six"}
        </button>
        <span>Code Mode changes how tools are called. It does not change who is accountable.</span>
      </div>
    </>
  );
}
