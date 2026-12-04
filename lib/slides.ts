type Slide = {
  /** Stable key used by the slide body and by per-slide CSS (data-slide). Numeric ids are the original positions. */
  id: string;
  title: string;
  section: string;
  duration: number;
  notes: string;
  /** Rendered without the standard section and title header. */
  bare?: boolean;
};
export const slides: Slide[] = [
  {
    "id": "0",
    "title": "Solving the Agent Integration Layer for Enterprise AI",
    "section": "The integration layer",
    "duration": 0,
    "notes": "Welcome. A 20-minute journey from tool calling to programmable agent execution. Tell the room up front: there will be questions, and they are expected to answer. Start the timer when moving on.",
    "bare": true
  },
  {
    "id": "poll",
    "title": "Before we start: hands up",
    "section": "Ask the room",
    "duration": 40,
    "notes": "Read each line aloud and ask for hands. Tap a row to record a few, about half or most. Use the third line to calibrate: if few hands stay up, slow down on the next two slides; if most stay up, move through them quickly and promise the sandbox and enterprise sections. No wrong answers."
  },
  {
    "id": "1",
    "title": "Giving AI agents hands",
    "section": "The foundation",
    "duration": 45,
    "notes": "For people new to MCP: a model only reads and writes text, so it cannot check a balance or send a message by itself. MCP, introduced by Anthropic in November 2024, is a standard plug between AI apps and outside systems. Tools are actions, resources are data, prompts are reusable instructions. Today is about tools. Ask: which of your systems would you plug in first?"
  },
  {
    "id": "2",
    "title": "How tool calling works in MCP",
    "section": "The foundation",
    "duration": 70,
    "notes": "Sterling is a fictional UPI payments app. Open on the shaadi line and let the room laugh, then narrate as the loop plays. The model only chooses a tool. Sterling runs it. The host adds the result to the conversation and calls the model again, so the UPI list, the ₹1,00,000 limit and the payee screen each become context for the next turn. DJ Rocky on the watchlist is the punchline. Do not say the totals aloud: the next slide asks the room to count. Press Play calls to run it again."
  },
  {
    "id": "quiz-turns",
    "title": "How many times did we call the model?",
    "section": "Ask the room",
    "duration": 30,
    "notes": "Ask for hands on each option, click the one the room prefers, then reveal. Answer: four. Three calls to choose the three tools, one to write the answer. This is the only place the turn count is taught, so let it land."
  },
  {
    "id": "3",
    "title": "What a tool looks like, and what happens at scale",
    "section": "The scaling problem",
    "duration": 40,
    "notes": "For newcomers, point at the three parts of a tool: a name, a description the model reads to decide when to use it, and the inputs it needs. Every one of these descriptions is sent to the model. Five are easy. Ask: how many tools would your company expose? Hundreds? Thousands? Press D for the demo handoff."
  },
  {
    "id": "quiz-context",
    "title": "1,000 tools. How much room is left for the work?",
    "section": "Ask the room",
    "duration": 30,
    "notes": "Read the three numbers slowly, then take hands. Answer: nothing is left. 1,000 × 200 is 200,000 tokens, the whole window, before the conversation's 20,000. The next slide lets them see it."
  },
  {
    "id": "4",
    "title": "Tool definitions use context",
    "section": "The scaling problem",
    "duration": 50,
    "notes": "Click 10, 100, 500, 1,000 and let the bar confirm the quiz. Assumptions are on the slide: 200k window, 20k conversation, 200 tokens per tool. Real numbers depend on the model, caching and tool selection. Turning tools on and off helps, but someone else is then deciding what the agent may consider. Close on the question at the bottom."
  },
  {
    "id": "5",
    "title": "Three problems at catalog scale",
    "section": "The scaling problem",
    "duration": 30,
    "notes": "Name the three consequences quickly: cost, because every description is billed as input; accuracy, because the right tool is harder to pick; overflow, because the window fills before the task begins. Ask which one their finance or platform team would notice first."
  },
  {
    "id": "quiz-codemode",
    "title": "What if the model wrote one small script instead?",
    "section": "Ask the room",
    "duration": 30,
    "notes": "This is the bridge into Code Mode, so no explanation first. Read the setup, take hands, reveal. Answer: two. One call to write the script, one to read the result. If someone picks 'it grows with the number of payments', that is the best wrong answer: loops run in the sandbox, not in the model."
  },
  {
    "id": "7",
    "title": "Inside the sandbox",
    "section": "A different interface",
    "duration": 70,
    "notes": "This is the one slide that explains the mechanism, so take it slowly and do not repeat it later. The model writes the script once. Inside the sandbox, listPayments returns 22 UPI payments for meera@sterling, the filter keeps the 4 over ₹1,00,000, and screenPayee marks DJ Rocky. Those values stay in the runtime. Only { flagged, screen } goes back to the model. Analogy for newcomers: instead of phoning a colleague after every step, you hand over a written checklist and get one report back."
  },
  {
    "id": "9",
    "title": "Turn the tools into a library",
    "section": "A different interface",
    "duration": 50,
    "notes": "How does the model know what to write? Each tool becomes one typed function, and the four functions become one small library, sterling. The model writes sterling.listPayments instead of picking a raw tool description. The original tool still runs underneath. Press R to replay."
  },
  {
    "id": "10",
    "title": "The original Code Mode announcement",
    "section": "A different interface",
    "duration": 20,
    "notes": "Kenton Varda announced Code Mode on September 26, 2025: convert MCP tools into a TypeScript API and have the agent write code against it. Original post screenshot.",
    "bare": true
  },
  {
    "id": "12",
    "title": "Code Mode comes to Claude Code",
    "section": "Code Mode in practice",
    "duration": 15,
    "notes": "Official ClaudeDevs announcement of experimental Code Mode: Claude writes scripts that chain tool calls.",
    "bare": true
  },
  {
    "id": "13",
    "title": "Code Mode: reactions and adoption",
    "section": "Code Mode in practice",
    "duration": 30,
    "notes": "Three screenshots: Ravve Jay's first reaction, Dheeraj Agrawal's own cost comparison, Kenton Varda on adoption across harnesses. These are individual reports, not benchmarks. Ask: who here has already tried it?",
    "bare": true
  },
  {
    "id": "playground",
    "title": "Run it yourself",
    "section": "Code Mode in practice",
    "duration": 80,
    "notes": "A real sandbox running in this browser tab, in a Web Worker with a 10-call budget and a 3-second limit. Run Wedding review first and read the two boxes: what stayed inside, what went back. Then ask the room what will happen before each of the others. Screen all four: more tool calls, still two model calls. Screen everyone: the call budget stops it. Runaway loop: the time limit stops it. Forbidden call: admin was never handed to the sandbox. You can edit the script live if someone suggests a change. This is a teaching sandbox, not a production one."
  },
  {
    "id": "15",
    "title": "Discover tools and load selected schemas",
    "section": "Under the hood",
    "duration": 60,
    "notes": "The answer to the 1,000-tool quiz. Instead of loading every description, the agent gets three interfaces: search finds candidates, get_schema loads only the ones it needs, execute runs the script. Type UPI or payees in the box. Ask the room for a word to search. Search quality and permission filtering still matter."
  },
  {
    "id": "quiz-trust",
    "title": "A model wrote this code. What does the sandbox not do?",
    "section": "Ask the room",
    "duration": 30,
    "notes": "The enterprise turn. Take hands, reveal. Answer: it does not decide whether this user may see this data. A sandbox limits and isolates; it does not authenticate or authorize."
  },
  {
    "id": "16",
    "title": "Bound the execution of generated code",
    "section": "The trust boundary",
    "duration": 50,
    "notes": "Treat generated JavaScript as untrusted. The runtime enforces memory, time and tool-call budgets and exposes only scoped tools. Press Try unauthorized call. Sandboxing never replaces authentication or authorization: the tool service still checks the real user. This diagram is a conceptual model."
  },
  {
    "id": "enterprise",
    "title": "What your security team will ask",
    "section": "Enterprise readiness",
    "duration": 50,
    "notes": "Ask the room which question their security team would ask first, and tap the cards in the order they call them out. Six answers: identity, authorization, limits, audit, data boundary, cost. These are design recommendations, not product claims. Show all six before moving on."
  },
  {
    "id": "17",
    "title": "Enterprise integration at scale",
    "section": "Putting it together",
    "duration": 45,
    "notes": "The same pattern on enterprise analytics. The model reasons about the question, Code Mode discovers the Exasol tools and writes the SQL workflow, Exasol does the computation and returns a compact result. This is a conceptual example of the official Exasol MCP server, not a live connection. Slack is only another possible target."
  },
  {
    "id": "18",
    "title": "Building Code Mode\nwith NitroStack",
    "section": "From architecture to execution",
    "duration": 285,
    "notes": "Live demo (4m45s) in Sterling Assist at /demo. It is a working app: the model is Claude through the signed-in Claude Code CLI, the tools come from a NitroStack MCP server, and the data sits in the warehouse. 0:00 open Database in the left menu: three tables, 545,000 payments (the page says whether this is Exasol or the local stand-in). 0:30 open Connectors: one MCP server, 100 tool definitions sent to the model. 0:50 back to Chat, Code Mode off, click 'Disputes on risky payments'. Let the room watch the tool calls stack up: one SQL query, then about 190 dispute checks, each read by the model. About 80 seconds; talk over it. 2:15 click 'Ask again with Code Mode on' and send. The model writes one script, the 190 checks run in the sandbox, the answer comes back in about 20 seconds with the same 24 rows. Read the comparison line: about 93% fewer input tokens. 3:15 Connectors again with Code Mode on: 3 tools instead of 100. 3:40 take a question from the room. Open Run details for the numbers side by side. For live charts, click Live metrics in the left menu before you start: it opens Grafana in a second tab, and the tool-call line climbs while the agent works (Docker Desktop must be running). Be straight about the limits: on a question one SQL statement answers ('BetKing, week by week') Code Mode saves tokens but not time. If the network drops, open the options button in the message box and tick Replay recorded runs. The lead question costs about 350,000 input tokens of Claude usage for the pair. All data is synthetic; all runs and numbers are real."
  },
  {
    "id": "19",
    "title": "MCP and Code Mode work together",
    "section": "The takeaway",
    "duration": 15,
    "notes": "MCP gave agents hands. Code Mode gives them a programmable interface. Enterprise AI needs both. Close by asking the room for the one thing they will try on Monday. Thank you.",
    "bare": true
  }
];
export const workflow = "const payments = await sterling.listPayments({\n  vpa: \"meera@sterling\",\n  months: 3\n});\n\nconst flagged = payments.filter(\n  (p) => p.amountInr >= 100000\n);\n\nconst screen = await sterling.screenPayee({\n  name: flagged[0].payee\n});\n\nreturn { flagged, screen };";
