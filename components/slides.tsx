"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Braces,
  Check,
  Database,
  Github,
  Play,
  Search,
  Slack,
  X,
  Zap,
} from "lucide-react";
import {
  Connector,
  Node,
  Reveal,
  Terminal,
  CodeEditor,
  ToolGrid,
  Metric,
} from "./visuals";
import { EnterpriseReview, HandsPoll, Quiz, SandboxPlayground, quizzes } from "./interactive";
const adoptionScreenshots = [
  {
    image: "/claude-code-mode-announcement.png",
    alt: "ClaudeDevs announces experimental Code Mode in Claude Code: Claude writes scripts that chain tool calls together.",
    caption: "ClaudeDevs · Code Mode in Claude Code",
    href: "https://x.com/ClaudeDevs/status/2122801681939234950",
  },
  {
    image: "/claude-code-mode-ravve-jay.png",
    alt: "Ravve Jay says he tried Code Mode in the Claude Code terminal and found the savings impressive.",
    caption: "Ravve Jay · Firsthand reaction",
    href: "https://x.com/RJPrevendido/status/2124073641730338843",
  },
  {
    image: "/claude-code-mode-dheeraj-cost.png",
    alt: "Dheeraj Agrawal reports the same repository task costing $0.36 with Code Mode and $0.55 without it, with the same answers.",
    caption: "Dheeraj Agrawal · User-reported cost comparison",
    href: "",
  },
  {
    image: "/code-mode-harness-adoption.png",
    alt: "Kenton Varda reflects on Code Mode adoption across major agent harnesses, quoting Dane Knecht and Goose.",
    caption: "Kenton Varda · Adoption across harnesses",
    href: "https://x.com/KentonVarda/status/2122813445645189234",
  },
];
const apiRows = [
  ["list_payments", "listPayments(vpa: string): Payment[]"],
  ["get_policy", "getPolicy(vpa: string): Policy"],
  ["screen_payee", "screenPayee(name: string): Screen"],
  ["get_account", "getAccount(vpa: string): Account"],
] as const;
const sdkSource = `interface UniPay {
  listPayments(vpa: string): Promise<Payment[]>
  getPolicy(vpa: string): Promise<Policy>
  screenPayee(name: string): Promise<Screen>
  getAccount(vpa: string): Promise<Account>
}

const payments = await unipay.listPayments("rahul@okhdfcbank");`;
function ApiToSdk() {
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    setPhase(0);
    const sdk = setTimeout(() => setPhase(1), 800);
    const call = setTimeout(() => setPhase(2), 1700);
    return () => {
      clearTimeout(sdk);
      clearTimeout(call);
    };
  }, [run]);
  return (
    <>
      <p className="lede">Each tool becomes one function in a small library the model can write code against</p>
      <div className="sdk-build" key={run}>
        <div className="sdk-apis">
          {apiRows.map(([tool], i) => (
            <motion.div
              key={tool}
              className="api-tool"
              initial={{ opacity: 0, y: 10 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: phase >= 1 ? 0.98 : 1,
              }}
              transition={{ delay: i * 0.1, duration: 0.35 }}
            >
              <span className="dot amber" />
              <code>{tool}</code>
            </motion.div>
          ))}
        </div>
        <motion.span
          className="api-arrow"
          initial={{ opacity: 0 }}
          animate={{ opacity: phase >= 1 ? 1 : 0 }}
          transition={{ duration: 0.3 }}
        >
          →
        </motion.span>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: phase >= 1 ? 1 : 0, y: phase >= 1 ? 0 : 16 }}
          transition={{ duration: 0.4 }}
        >
          <CodeEditor title="unipay.ts" code={sdkSource} active={phase >= 2 ? 7 : -1} />
        </motion.div>
      </div>
      <div className="play-row">
        <button className="subtle-button" onClick={() => setRun((value) => value + 1)}>
          <Play size={17} /> Replay SDK
        </button>
        <span>The tool still runs as before. The library is just the shape the model sees.</span>
      </div>
    </>
  );
}
export function SlideContent({ id }: { id: string }) {
  if (id === "poll") return <HandsPoll />;
  if (id === "meme") return <MemeSlide />;
  if (id === "meme-auth") return <AuthMemeSlide />;
  if (id in quizzes) return <Quiz id={id} />;
  if (id === "playground") return <SandboxPlayground />;
  if (id === "enterprise") return <EnterpriseReview />;
  if (id === "12") {
    const screenshot = adoptionScreenshots[0];
    return (
      <figure className="announcement-slide">
        <img src={screenshot.image} alt={screenshot.alt} />
        <figcaption>
          {screenshot.href ? (
            <a href={screenshot.href} target="_blank" rel="noreferrer">
              {screenshot.caption} ↗
            </a>
          ) : screenshot.caption}
        </figcaption>
      </figure>
    );
  }
  if (id === "13") return <AdoptionGallery />;
  if (id === "0")
    return (
      <div className="title-slide title-centered">
        <div className="nitrostack-title-brand">
          <img
            src="/nitrostack-logo.png"
            alt="NitroStack logo"
            width={104}
            height={104}
          />
          <span>NitroStack</span>
        </div>
        <h1>
          Solving the agent
          <br />
          integration layer
          <br />
          for <span>enterprise AI.</span>
        </h1>
        <p>From tool calling to programmable agent execution</p>
        <div className="title-speaker">
          <img src="/speaker.jpg" alt="" width={72} height={72} />
          <div>
            <strong>Satyam Soni</strong>
            <span>DevEx Engineer at NitroStack</span>
            <span>Agent AI Foundation Ambassador</span>
            <span>Speaker at AgentCon and KubeCon</span>
          </div>
        </div>
      </div>
    );
  if (id === "1")
    return (
      <>
        <p className="lede">A model can only read and write text. To do anything, it needs a way to reach your systems</p>
        <div className="hands-diagram">
          <Reveal>
            <div className="isolated">
              <Node title="Language model" sub="Reasoning & intent" />
              <span className="boundary-label">The model</span>
            </div>
          </Reveal>
          <Connector />
          <Reveal delay={0.5}>
            <Node
              title="MCP"
              sub="A shared protocol"
              tone="blue"
              icon="network"
            />
          </Reveal>
          <Connector delay={0.7} />
          <div className="services">
            {["GitHub", "Slack", "Databases", "Enterprise APIs"].map((s, i) => (
              <Reveal delay={0.9 + i * 0.15} key={s}>
                <div className="service">
                  <span>
                    {i === 0 ? (
                      <Github />
                    ) : i === 1 ? (
                      <Slack />
                    ) : i === 2 ? (
                      <Database />
                    ) : (
                      <Braces />
                    )}
                  </span>
                  {s}
                </div>
              </Reveal>
            ))}
          </div>
        </div>
        <p className="plain-words">
          <b>In plain words</b> MCP is a standard plug. Connect a system once, and any AI app that
          speaks MCP can use it.
        </p>
        <div className="three-primitives">
          {[
            [Zap, "Tools", "Actions the model can ask for"],
            [Database, "Resources", "Data it can read"],
            [Braces, "Prompts", "Reusable instructions"],
          ].map(([Icon, title, copy]) => (
            <div key={String(title)}>
              <span className={title === "Tools" ? "blue-text" : ""}>
                {typeof Icon !== "string" && <Icon size={24} />}
              </span>
              <strong>{String(title)}</strong>
              <p>{String(copy)}</p>
            </div>
          ))}
        </div>
      </>
    );
  if (id === "2") return <McpToolCalling />;
  if (id === "3")
    return (
      <>
        <div className="split discovery">
          <div>
            <div className="small-flow">
              <Node title="Claude Code" icon="terminal" />
              <Connector />
              <Node title="UniPay MCP" tone="blue" icon="network" />
            </div>
            <Terminal title="claude-code — unipay">
              <p>
                <span className="terminal-green">❯</span> Discover the available
                UniPay tools
              </p>
              <p className="terminal-muted">MCP request, tools/list</p>
              {[
                "list_payments",
                "get_policy",
                "screen_payee",
                "get_account",
                "get_payee",
              ].map((s, i) => (
                <Reveal delay={i * 0.2} key={s}>
                  <div className="tool-terminal-row">
                    <Check size={16} />
                    <span>{s}</span>
                    <small>ready</small>
                  </div>
                </Reveal>
              ))}
            </Terminal>
          </div>
          <div className="tool-spec">
          <CodeEditor
            title="tool.schema.json"
            code={
              '{\n  "name": "list_payments",\n  "description": "List UPI payments for a VPA",\n  "inputSchema": {\n    "type": "object",\n    "properties": {\n      "vpa": { "type": "string" },\n      "months": { "type": "number" }\n    },\n    "required": ["vpa"]\n  }\n}'
            }
          />
          <ul className="spec-legend">
            <li><code>name</code> what the model calls it</li>
            <li><code>description</code> how the model decides when to use it</li>
            <li><code>inputSchema</code> what it needs to run</li>
          </ul>
          </div>
        </div>
        <div className="catalogs">
          {[5, 100, 1000].map((n, i) => (
            <div key={n}>
              <div className="catalog-label">
                <strong>{n.toLocaleString()} tools</strong>
                <span>
                  {
                    [
                      "One task",
                      "Several services",
                      "Enterprise catalog",
                    ][i]
                  }
                </span>
              </div>
              <ToolGrid
                count={n === 1000 ? 200 : n}
                tone={i === 0 ? "green" : i === 1 ? "amber" : "red"}
              />
              {n === 1000 && <small>Each cell represents 5 tools</small>}
            </div>
          ))}
        </div>
        <a className="text-link" href="/demo">
          D · Claude Code demo handoff <ArrowUpRight size={16} />
        </a>
      </>
    );
  if (id === "4") return <ContextSimulator />;
  if (id === "5")
    return (
      <>
        <p className="lede">Larger catalogs add context and tool-selection costs</p>
        <ul className="problem-list">
          <li>
            <img src="/inference-logo.svg" alt="" width={44} height={44} />
            <div>
              <strong>High inference cost</strong>
              <p>Tool definitions add input tokens; cost depends on the model and caching.</p>
            </div>
          </li>
          <li>
            <img src="/accuracy-logo.svg" alt="" width={44} height={44} />
            <div>
              <strong>Potential accuracy degradation</strong>
              <p>A larger catalog can make the relevant tool harder to select.</p>
            </div>
          </li>
          <li>
            <img src="/overflow-logo.svg" alt="" width={44} height={44} />
            <div>
              <strong>Context overflow</strong>
              <p>Definitions can fill the window before the task itself begins.</p>
            </div>
          </li>
        </ul>
      </>
    );
  if (id === "10")
    return (
      <figure className="announcement-slide">
        <img
          src="/kenton-varda-code-mode-announcement.png"
          alt="Kenton Varda's September 26, 2025 Code Mode announcement: convert MCP tools into a TypeScript API and have the agent write code against it, using Dynamic Worker Loading."
        />
        <figcaption>
          <a href="https://x.com/KentonVarda/status/1971564015282421909" target="_blank" rel="noreferrer">
            Kenton Varda · September 26, 2025 · Original announcement ↗
          </a>
        </figcaption>
      </figure>
    );
  if (id === "7") return <SandboxInternals />;
  if (id === "9") return <ApiToSdk />;
  if (id === "15") return <Discovery />;
  if (id === "16") return <Sandbox />;
  if (id === "17")
    return (
      <>
        <div className="exasol-layout">
          <div className="exasol-stack">
            <Reveal>
              <Node title="Language model" sub="Reasoning and planning" />
            </Reveal>
            <Connector vertical />
            <Reveal delay={0.08}>
              <Node
                title="NitroStack MCP Server"
                sub="search · get_schema · execute"
                tone="blue"
                icon="network"
              />
            </Reveal>
            <Connector vertical tone="cyan" />
            <Reveal delay={0.16}>
              <Node
                title="Sandboxed JavaScript"
                sub="Code Mode writes the workflow"
                tone="cyan"
                icon="code"
              />
            </Reveal>
            <Connector vertical tone="cyan" />
            <Reveal delay={0.24}>
              <Node
                title="Exasol MCP"
                sub="callTool(name, args)"
                tone="cyan"
                icon="network"
              />
            </Reveal>
            <Connector vertical tone="cyan" />
            <div className="exasol-targets">
              <Reveal>
                <Node
                  title="Exasol"
                  sub="Analytical computation"
                  tone="cyan"
                  icon="data"
                />
              </Reveal>
              <Reveal delay={0.12}>
                <button className="arch-node tone-slate" tabIndex={-1}>
                  <span className="node-icon">
                    <Slack size={28} strokeWidth={1.5} />
                  </span>
                  <strong>Slack</strong>
                  <span>Communication · conceptual</span>
                </button>
              </Reveal>
            </div>
          </div>
          <div className="exasol-side">
            <ol className="exasol-steps">
              {[
                ["Discover", "Search the catalog and load the selected schema"],
                ["Generate", "The sandbox writes the SQL workflow"],
                ["Invoke", "execute sends the query to Exasol"],
                ["Return", "A compact aggregate comes back to the model"],
              ].map(([title, detail], i) => (
                <Reveal delay={i * 0.08} key={title}>
                  <li>
                    <span>{i + 1}</span>
                    <div>
                      <strong>{title}</strong>
                      <p>{detail}</p>
                    </div>
                  </li>
                </Reveal>
              ))}
            </ol>
            <Reveal delay={0.24}>
              <CodeEditor
                title="analytics.ts"
                code={
                  "const months = await exasol.execute(\n  \"SELECT month, SUM(amount_inr) FROM upi \" +\n  \"WHERE vpa = 'rahul@okhdfcbank' AND amount_inr >= 100000 \" +\n  \"GROUP BY 1\"\n);\nconst listed = await exasol.execute(\n  \"SELECT payee, listed FROM upi JOIN watchlist USING (payee) \" +\n  \"WHERE vpa = 'rahul@okhdfcbank'\"\n);\nreturn { months, listed };"
                }
              />
            </Reveal>
            <div className="exasol-roles">
              <span>
                <b>LLM</b> reasoning
              </span>
              <span>
                <b>Code Mode</b> orchestration
              </span>
              <span>
                <b>Exasol</b> computation
              </span>
            </div>
          </div>
        </div>
        <p className="footnote">
          Conceptual example.{" "}
          <a
            href="https://github.com/exasol/mcp-server"
            target="_blank"
            rel="noreferrer"
          >
            Exasol MCP server
          </a>
        </p>
      </>
    );
  if (id === "18")
    return (
      <>
        <div className="nitro-layout">
          <div>
            <p className="lede">The same UniPay tools, with Code Mode enabled</p>
            <div className="nitro-architecture">
              <Node title="Claude Code" sub="The agent" icon="terminal" />
              <Connector />
              <Node
                title="NitroStack MCP Server"
                sub="Discovery + execution interfaces"
                tone="blue"
                icon="network"
              />
              <Connector tone="purple" />
              <Node
                title="Sandboxed JavaScript"
                sub="Generated workflow"
                tone="purple"
                icon="code"
              />
            </div>
            <div className="nitro-tools">
              {["UPI", "Limits", "Payees"].map((s) => (
                <Node key={s} title={s} tone="green" icon="box" />
              ))}
            </div>
          </div>
          <div className="demo-card">
            <span className="eyebrow">NitroStack demo</span>
            <img className="demo-mark" src="/nitrostack-logo.png" alt="" width={36} height={36} />
            <h3>
              Compare tool calling
              <br />
              with Code Mode
            </h3>
            <p>UniPay Assist: ask a question, see the answer, then look under the hood</p>
            <a href="/demo" className="primary-button">
              <Play size={19} fill="currentColor" /> Open UniPay Assist
            </a>
            <span className="demo-time">04:45 live walkthrough</span>
          </div>
        </div>
        <p className="footnote">
          The console runs the same tools in both modes. Synthetic data, real runs.
        </p>
      </>
    );
  return (
    <div className="closing-slide thanks">
      <div className="thanks-text">
        <Reveal>
          <h1>
            Thank <span>you.</span>
          </h1>
        </Reveal>
        <p>Questions, feedback, or a Code Mode story of your own? Let’s connect.</p>
        <div className="thanks-who">
          <strong>Satyam Soni</strong>
          <span>DevEx Engineer at NitroStack</span>
        </div>
      </div>
      <div className="thanks-qr">
        <img src="/linkedin-qr.png" alt="QR code for linkedin.com/in/satyampsoni" width={300} height={300} />
        <span>linkedin.com/in/satyampsoni</span>
      </div>
    </div>
  );
}
function AdoptionGallery() {
  const [selected, setSelected] = useState<number | null>(null);
  const stories = [
    { label: "First reaction", title: "Trying Code Mode in Claude Code", author: "Ravve Jay", detail: "A developer’s report after using the feature", className: "reaction" },
    { label: "Reported savings", title: "34% lower cost on one task", author: "Dheeraj Agrawal", detail: "$0.36 with Code Mode · $0.55 without", className: "cost" },
    { label: "Adoption", title: "Code Mode in agent harnesses", author: "Kenton Varda", detail: "A follow-up to the original announcement", className: "adoption" },
  ];
  const active = selected === null ? null : adoptionScreenshots[selected + 1];
  return (
    <section className="adoption-gallery">
      <header className="adoption-heading">
        <span>Adoption and reactions</span>
        <h2>Developers report on Code Mode</h2>
        <p>Claude Code usage, one cost comparison, and adoption across harnesses</p>
      </header>
      <div className="adoption-cards">
        {stories.map((story, i) => {
          const screenshot = adoptionScreenshots[i + 1];
          return (
            <article className={`adoption-card ${story.className}`} key={story.author}>
              <div className="adoption-card-label"><i />{story.label}</div>
              <button className="adoption-image-window" onClick={() => setSelected(i)} aria-label={`View full screenshot from ${story.author}`}>
                <img src={screenshot.image} alt={screenshot.alt} />
                <span className="adoption-expand"><ArrowUpRight size={15} /> View full post</span>
              </button>
              <div className="adoption-card-copy">
                <h3>{story.title}</h3>
                <p>{story.detail}</p>
                <div className="adoption-author"><span>{story.author}</span><span>{i === 1 ? "User-reported comparison" : "X / Twitter"}</span></div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="adoption-gallery-note">Individual reports, not a benchmark of this demo</p>
      {active && (
        <div className="adoption-lightbox" role="dialog" aria-modal="true" aria-label={active.caption}
          onClick={(event) => { if (event.target === event.currentTarget) setSelected(null); }}
          onKeyDown={(event) => { event.stopPropagation(); if (event.key === "Escape") setSelected(null); }}>
          <button className="adoption-lightbox-close" autoFocus onClick={() => setSelected(null)} aria-label="Close full screenshot"><X size={22} /></button>
          <img src={active.image} alt={active.alt} />
          <span>{active.caption}</span>
        </div>
      )}
    </section>
  );
}
function ContextSimulator() {
  const [tools, setTools] = useState(500);
  const tokens = tools * 200,
    remaining = Math.max(0, 200000 - 20000 - tokens),
    overflow = Math.max(0, 20000 + tokens - 200000);
  return (
    <>
      <div className="simulator-top">
        <p className="lede">Tool schemas share the context window with the conversation</p>
        <span className="pill">200,000 token window</span>
      </div>
      <div className="sim-controls">
        <span>Tools in catalog</span>
        {[10, 100, 500, 1000].map((n) => (
          <button
            key={n}
            aria-pressed={n === tools}
            className={n === tools ? "selected" : ""}
            onClick={() => setTools(n)}
          >
            {n.toLocaleString()}
          </button>
        ))}
      </div>
      <div className="context-bar">
        <div className="context-system" style={{ width: "10%" }}>
          20k
        </div>
        <div
          className="context-tools"
          style={{ width: `${Math.min(tokens, 180000) / 2000}%` }}
        >
          {tokens >= 20000 ? `${tokens / 1000}k` : ""}
        </div>
        {remaining > 0 && <div className="context-free" style={{ flex: 1 }} />}
        {overflow > 0 && (
          <div className="overflow-indicator">+{overflow / 1000}k overflow</div>
        )}
      </div>
      <div className="legend">
        <span>
          <i className="slate" />
          Conversation & instructions
        </span>
        <span>
          <i className="amber" />
          Tool definitions
        </span>
        <span>
          <i className="neutral" />
          Remaining context
        </span>
        {overflow > 0 && (
          <span className="red-text">
            <i className="red" />
            Overflow
          </span>
        )}
      </div>
      <div className="metrics">
        <Metric
          value={tokens.toLocaleString()}
          label="tool definition tokens"
          tone="amber"
        />
        <Metric
          value={remaining.toLocaleString()}
          label="tokens remaining"
          tone="slate"
        />
        <Metric
          value={overflow.toLocaleString()}
          label="tokens over capacity"
          tone={overflow ? "red" : "slate"}
        />
      </div>
      <p className="footnote">
        Assumptions: 20,000 conversation tokens + 200 tokens per tool. Dynamic
        tool toggling can constrain agent autonomy.
      </p>
      <div className="closing-question">
        Can we reduce context without reducing capabilities?
      </div>
    </>
  );
}
const mcpTurns = [
  [0, "user", "Large payments review", "The first message. No UPI lookup has run yet."],
  [2, "tool", "tools/call · list_payments", "The model asks. UniPay runs it."],
  [3, "context", "22 UPI payments", "Appended to the conversation. The next turn sees them."],
  [4, "tool", "tools/call · get_policy", "Called again, now that the payments are in context."],
  [5, "context", "4 over ₹1 lakh", "Payments above the UniPay limit are appended too."],
  [6, "tool", "tools/call · screen_payee", "The model asks UniPay to check the payee."],
  [7, "context", "Watchlist hit", "Apex Interiors is appended before the answer."],
  [8, "answer", "Final answer", "Written from the request plus every result above."],
] as const;
const mcpNarration = [
  "The host sends the request to the model, along with the tools it may call.",
  "The model cannot see the UPI history itself. It chooses list_payments.",
  "It does not run the tool. It returns a tools/call, and UniPay lists the payments.",
  "Twenty-two UPI payments come back. The host appends them and calls the model again.",
  "The model now sees those payments, so it asks UniPay for the ₹1,00,000 limit.",
  "Four payments are over ₹1,00,000. That result is appended as well.",
  "The model asks UniPay to screen the payee.",
  "Apex Interiors is on the watchlist. That hit is appended before the answer.",
  "The model writes the answer from the UPI history plus every result.",
];
function McpToolCalling() {
  const [run, setRun] = useState(0);
  const [tick, setTick] = useState(-1);
  const [running, setRunning] = useState(true);
  useEffect(() => {
    setTick(-1);
    setRunning(true);
    let n = -1;
    const id = setInterval(() => {
      n += 1;
      setTick(n);
      if (n >= 8) {
        clearInterval(id);
        setRunning(false);
      }
    }, 880);
    return () => clearInterval(id);
  }, [run]);
  const toolLit = [1, 2, 3, 4, 5, 6, 7, 8];
  const returns = ["", "", "22 UPI", "", "₹1 lakh", "", "Apex Interiors", ""];
  const toolCalls = tick >= 6 ? 3 : tick >= 4 ? 2 : tick >= 2 ? 1 : 0;
  const modelTurns = tick >= 7 ? 4 : tick >= 5 ? 3 : tick >= 3 ? 2 : tick >= 1 ? 1 : 0;
  const narration = tick < 0 ? 0 : tick;
  return (
    <>
      <div className={`prompt ${tick >= 0 ? "is-live" : ""}`}>
        <span>UniPay risk team asks</span>“Review rahul@okhdfcbank’s last 90 days. Flag every payment over ₹1,00,000 and screen each payee.”
      </div>
      <div className="mcp-narrator">
        <AnimatePresence mode="wait">
          <motion.p
            key={narration}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
          >
            {mcpNarration[narration]}
          </motion.p>
        </AnimatePresence>
      </div>
      <div className="mcp-call">
        <div className="panel">
          <div className="panel-label amber-text">Who does the work</div>
          <p className="mcp-col-note">The model chooses the next tool. UniPay runs it.</p>
          <div className={`traditional-flow ${running ? "is-running" : ""}`}>
            {[
              "LLM",
              "List UPI",
              "LLM",
              "Check ₹1 lakh",
              "LLM",
              "Screen payee",
              "LLM",
              "Final answer",
            ].map((s, i) => (
              <motion.div
                className={`flow-step ${tick >= toolLit[i] ? "lit" : ""} ${tick === toolLit[i] ? "current" : ""} ${s === "LLM" ? "model-step" : "tool-step"}`}
                key={i}
                initial={false}
                animate={tick === toolLit[i] ? { scale: [0.97, 1.03, 1] } : { scale: 1 }}
                transition={{ duration: 0.45 }}
              >
                <span>
                  {s === "LLM" ? (
                    <img src="/claude-logo.svg" alt="" width={16} height={16} />
                  ) : (
                    <Braces size={16} />
                  )}
                </span>
                {s}
                {returns[i] && tick === toolLit[i] && (
                  <motion.em
                    className="mcp-packet"
                    initial={{ opacity: 0, x: 28 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 18 }}
                  >
                    {returns[i]}
                  </motion.em>
                )}
                {i < 7 && <span className="flow-line" />}
              </motion.div>
            ))}
          </div>
          <div className="metric-pair">
            <Metric value={modelTurns} label="model turns" tone="blue" />
            <Metric value={toolCalls} label="tool calls" tone="amber" />
          </div>
        </div>
        <div className="panel mcp-log">
          <div className="panel-label blue-text">What the next turn receives</div>
          <p className="mcp-col-note">Each result stays in the conversation from here on.</p>
          {mcpTurns.map(([at, kind, title, detail]) =>
            tick >= at ? (
              <motion.div
                className={`mcp-line ${kind} ${tick === at ? "now" : ""}`}
                key={title}
                initial={{ opacity: 0, x: 36 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
              >
                <span>{kind === "tool" ? "MCP" : kind === "user" ? "User" : "LLM"}</span>
                <div>
                  <strong>{title}</strong>
                  <em>{detail}</em>
                </div>
              </motion.div>
            ) : null,
          )}
        </div>
      </div>
      <div className="play-row">
        <button className="subtle-button" onClick={() => setRun((value) => value + 1)}>
          <Play size={17} /> {running ? "Replay calls" : "Play calls"}
        </button>
        <span>The model never sees a result until the host appends it and calls again.</span>
      </div>
    </>
  );
}
const sandboxRows = [
  ["listPayments()", "rahul@okhdfcbank · 22 UPI", "Stays inside"],
  ["filter by limit", "22 UPI → 4 over ₹1 lakh", "Stays inside"],
  ["screenPayee()", "Apex Interiors · watchlist", "Stays inside"],
  ["return", "{ flagged, screen }", "Leaves the sandbox"],
] as const;
function SandboxInternals() {
  const [run, setRun] = useState(0);
  const [step, setStep] = useState(-1);
  const [running, setRunning] = useState(true);
  useEffect(() => {
    setStep(-1);
    setRunning(true);
    let tick = -1;
    const id = setInterval(() => {
      tick += 1;
      setStep(tick);
      if (tick >= 5) {
        clearInterval(id);
        setRunning(false);
      }
    }, 750);
    return () => clearInterval(id);
  }, [run]);
  const toolCalls = step >= 4 ? 2 : step >= 2 ? 1 : 0;
  return (
    <>
      <div className="prompt">
        <span>Same request, one script</span>“Review rahul@okhdfcbank’s last 90 days. Flag every payment over ₹1,00,000 and screen each payee.”
      </div>
      <div className="sandbox-story">
        <div className={`flow-step model-step ${step >= 0 ? "lit" : ""}`}>
          <img src="/claude-logo.svg" alt="" width={16} height={16} />
          LLM generates code
          <code>list → filter → screen → return</code>
        </div>
        <Connector vertical tone="purple" />
        <div className={`sandbox-shell ${step >= 1 ? "open" : ""}`}>
          <header>
            <strong>Sandbox</strong>
            <span>Intermediate values stay in this runtime</span>
          </header>
          <div className="sandbox-rows">
            {sandboxRows.map(([name, detail, where], i) => (
              <div
                className={`sandbox-row ${step >= i + 2 ? "lit" : ""} ${i === 3 ? "leaves" : ""}`}
                key={name}
              >
                <span>{i + 1}</span>
                <strong>{name}</strong>
                <em>{detail}</em>
                <b>{where}</b>
              </div>
            ))}
          </div>
        </div>
        <Connector vertical tone="purple" />
        <div className={`flow-step model-step ${step >= 5 ? "lit" : ""}`}>
          <Check size={18} /> Final result → LLM
        </div>
      </div>
      <div className="metric-pair sandbox-metrics">
        <Metric value={step >= 5 ? 2 : step >= 0 ? 1 : 0} label="model turns" tone="blue" />
        <Metric value={toolCalls} label="tool calls" tone="amber" />
      </div>
      <div className="play-row">
        <button className="subtle-button" onClick={() => setRun((value) => value + 1)}>
          <Play size={17} /> {running ? "Replay sandbox" : "Play sandbox"}
        </button>
        <span>The filter runs locally. Only the return value reaches the model.</span>
      </div>
    </>
  );
}
const discoveryDomains = [
  ["accounts", "UniPay wallets and VPAs", "upi wallet vpa unipay"],
  ["hotels", "Hotel rooms, stays and reservations", "travel accommodation booking"],
  ["payments", "UPI payments, requests and refunds", "upi transfer unipay paytm"],
  ["customers", "Customer profiles and accounts", "crm contact support"],
  ["inventory", "Inventory, products and stock", "warehouse catalog item"],
  ["shipments", "Shipments, delivery and tracking", "logistics shipping parcel"],
  ["events", "Calendar events and meetings", "schedule appointment time"],
  ["documents", "Documents, files and permissions", "storage content access"],
  ["reports", "Reports, metrics and dashboards", "analytics data insights"],
  ["employees", "Employees, teams and roles", "hr people staff"],
];
const discoveryActions = [
  "search", "get", "list", "create", "update", "cancel", "compare", "validate",
  "check_availability", "get_status", "get_history", "get_details", "get_policy",
  "get_price", "get_summary", "get_categories", "get_locations", "get_options",
  "get_recommendations", "get_rules", "get_limits", "get_metadata", "get_changes",
  "get_statistics", "get_related", "get_owner", "get_permissions", "get_schedule",
  "get_notifications", "get_audit_log",
];
const discoveryCatalog = discoveryDomains.flatMap(([domain, description, aliases]) =>
  discoveryActions.map((action, index) => ({
    name: domain === "payments" && index === 12
      ? "screen_payee"
      : `${action}_${domain}`,
    description: domain === "payments" && index === 12
      ? "Watchlist screen for a UPI payee"
      : `${action.replaceAll("_", " ")} · ${description}`,
    aliases,
  })),
);
function Discovery() {
  const [query, setQuery] = useState("");
  const terms = query.toLowerCase().replace(/[-_]/g, " ").split(/\s+/)
    .filter((term) => term && !["find", "related", "capabilities", "tools", "the", "for", "and"].includes(term));
  const searching = query.trim().length > 0;
  const results = discoveryCatalog.filter((tool) => terms.every((term) =>
    `${tool.name.replaceAll("_", " ")} ${tool.description} ${tool.aliases}`.toLowerCase().includes(term),
  ));
  return (
    <>
      <p className="lede">Search the catalog, then load the schemas you need</p>
      <div className="discovery-interfaces">
        <Node title="AI agent" icon="cpu" />
        <Connector />
        <div className="interface-group">
          {[
            ["search", "Find capabilities"],
            ["get_schema", "Load selected types"],
            ["execute", "Run the workflow"],
          ].map(([title, sub], i) => (
            <Node
              key={title}
              title={title}
              sub={sub}
              tone={(["blue", "cyan", "purple"] as const)[i]}
              icon={i === 2 ? "code" : "box"}
            />
          ))}
        </div>
      </div>
      <div className="search-catalog">
        <form className="search-input" onSubmit={(event) => event.preventDefault()}>
          <Search size={23} />
          <input
            type="search"
            aria-label="Search capability catalog"
            placeholder="Search UPI, payees, limits…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {searching && <button type="button" onClick={() => setQuery("")}>Reset</button>}
          <button type="submit">Search</button>
        </form>
        <div className="catalog-box">
          {searching ? (
            <div className="capability-results" aria-label="Matching capabilities">
              {results.length ? results.map((tool) => (
                <div className="capability-result" key={tool.name}>
                  <code>{tool.name}</code>
                  <span>{tool.description}</span>
                </div>
              )) : <p className="catalog-empty">No capabilities match “{query}”. Try UPI, payees, limits or wallets.</p>}
            </div>
          ) : <ToolGrid count={300} />}
          <div className="catalog-bottom" role="status" aria-live="polite">
            <span>Enterprise capability catalog · 300 tools</span>
            <strong className={searching && results.length ? "green-text" : ""}>
              {searching
                ? `${results.length} matching ${results.length === 1 ? "capability" : "capabilities"} · 0 schemas loaded`
                : "0 schemas loaded upfront"}
            </strong>
          </div>
        </div>
      </div>
      <div className="discovery-stages">
        <span>
          01 <b>Search the catalog</b>
        </span>
        <span>
          02 <b>Load relevant schemas</b>
        </span>
        <span>
          03 <b>Execute with typed bindings</b>
        </span>
      </div>
      <p className="footnote">
        Discovery results must respect the caller’s permissions.
      </p>
    </>
  );
}
function Sandbox() {
  const [attempt, setAttempt] = useState(false);
  return (
    <>
      <p className="lede">
        Run generated code with explicit resource and tool limits
      </p>
      <div className="sandbox-layout">
        <div className="sandbox-input">
          <img src="/javascript-logo.svg" alt="JavaScript" width={44} height={44} />
          <strong>
            AI-generated
            <br />
            JavaScript
          </strong>
          <code>await callTool(name, args)</code>
        </div>
        <Connector tone="purple" />
        <div className="sandbox">
          <div className="sandbox-header">
            <img src="/nitrostack-logo.png" alt="NitroStack" width={32} height={32} />
            <strong>NitroStack sandbox</strong>
            <span>Trust boundary</span>
          </div>
          <div className="audit-line">
            QuickJS · WebAssembly · Scoped tool access
          </div>
        </div>
        <Connector tone={attempt ? "red" : "green"} />
        <div className="sandbox-outputs">
          <div className="authorized">
            <img src="/mcp-logo.svg" alt="" width={26} height={26} />
            <div>
              <strong>unipay.listPayments</strong>
              <span>Authorized</span>
            </div>
          </div>
          <div className={`unauthorized ${attempt ? "blocked" : ""}`}>
            <img src="/mcp-logo.svg" alt="" width={26} height={26} />
            <div>
              <strong>admin.deleteAll</strong>
              <span>
                {attempt ? "Blocked · permission denied" : "No permission"}
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="security-bottom">
        <button className="subtle-button" onClick={() => setAttempt(!attempt)}>
          {attempt ? "Reset request" : "Try unauthorized call"}
        </button>
        <p>
          Sandboxing does not replace{" "}
          <strong>authentication or authorization.</strong>
        </p>
      </div>
    </>
  );
}

function MemeSlide() {
  return (
    <div className="meme-slide">
      <div className="meme-frame">
        <img src="/meme-code-mode.png" alt="A man walking with one woman turns to look at another" />
        <span className="meme-label" style={{ left: "29%", top: "66%" }}>Code Mode</span>
        <span className="meme-label" style={{ left: "61%", top: "58%" }}>AI agent</span>
        <span className="meme-label" style={{ left: "84%", top: "70%" }}>Tool calling</span>
      </div>
    </div>
  );
}

function AuthMemeSlide() {
  return (
    <div className="meme-slide meme-auth">
      <div className="meme-frame">
        <img src="/meme-auth.png" alt="A man holds a door shut while others step over the low wall beside it" />
        <span className="meme-label" style={{ left: "50%", top: "10%" }}>The sandbox: “Nobody gets past me”</span>
        <span className="meme-label" style={{ left: "20%", top: "60%" }}>Unauthenticated<br />request</span>
        <span className="meme-label" style={{ left: "85%", top: "58%" }}>Another one</span>
      </div>
      <p className="meme-caption">Door: fully secured. Wall: on the roadmap.</p>
    </div>
  );
}
