# Code Mode

Code Mode is a different way for an agent to use tools.

In the usual Model Context Protocol setup, every tool schema is placed in the model context. The model then chooses calls one at a time, and each result comes back into the conversation. That works for a handful of tools. It gets expensive and brittle as the catalog grows: the prompt fills up with definitions, intermediate data, and extra model turns.

Code Mode keeps the same tools, but changes the interface. The model sees a small programmable surface: discover a tool, read its schema, and execute code. It writes JavaScript. That code runs in a sandbox and calls the real tools from there. Intermediate data stays in the sandbox instead of being copied back into the model on every step. The model returns the answer, not the whole working set.

This repository is a conference talk and a working demo for that idea: **Solving the Agent Integration Layer for Enterprise AI**.

## What is in here

| Part | Where | What it is |
| --- | --- | --- |
| The deck | `/` | 23 slides, about 20 minutes, with audience quizzes and a sandbox that runs in the browser |
| Sterling Assist | `/demo` | A chat application for a fictional payments app. Ask a question, watch the tool calls, switch Code Mode on and ask again |
| Engineer lab | `/demo/lab` | The earlier side-by-side travel comparison, with full traces |
| MCP server and agent | `travel-lab/` | A NitroStack MCP server, the agent backend, the data generator and the recordings |
| Live metrics | `observability/` | Prometheus and a Grafana dashboard that updates while the agent works |

## The demo: Sterling Assist

Sterling is a fictional UPI payments app. Its risk team asks questions about accounts, payees and payments. All data is synthetic; all runs and numbers are measured.

- **One MCP server** built with NitroStack exposes the tools: an Exasol warehouse (`exasol_schema`, `exasol_query`), payment history, payee screening, disputes, KYC, devices and a wider catalog of 100 tools.
- **The warehouse** holds about 545,000 payments across 1,204 accounts in three tables. It runs on Exasol when a connection is configured and on a local SQLite file with the same schema otherwise. The app always says which one it is using.
- **Code Mode off**: the model is sent all 100 tool definitions and calls tools one at a time. Every result goes back through the model.
- **Code Mode on**: the model is sent three tools (`search`, `get_schema`, `execute`) and writes one script. The tool calls run inside NitroStack's QuickJS sandbox.

The lead question asks for every large payment to a watchlisted payee, then a dispute check on each one. SQL narrows 545,000 payments to about 190; each of those needs its own API call.

| Same question, 100 tools, Claude Sonnet | Code Mode off | Code Mode on |
| --- | --- | --- |
| Tool definitions sent to the model | 100 | 3 |
| Model turns | 6 | 5 |
| Tool calls run | 192 | 190 |
| Input tokens | 329,750 | 22,260 |
| Time | 81 s | 19 s |

Code Mode does not win everywhere. On a question that one SQL statement answers, it uses about 80 to 85% fewer input tokens but takes about the same time, sometimes a little longer. The gap comes from catalog size and row-by-row follow-ups.

## Run

Requires Node.js 22.x. Run `nvm use` to select the version configured in `.nvmrc`.

```sh
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000). The deck is a fixed 1600 × 900 canvas and does not scroll. Fullscreen on a 16:9 display is the conference view.

To run the deck, the app, the agent and the dashboard together:

```sh
cp .env.example .env.local   # then choose a model provider, see below
npm run demo
```

- Slides: [localhost:3000](http://localhost:3000)
- Sterling Assist: [localhost:3000/demo](http://localhost:3000/demo)
- Grafana: [localhost:3300/d/sterling-assist](http://localhost:3300/d/sterling-assist?kiosk)
- Prometheus: [localhost:9095](http://localhost:9095)

`npm run demo` builds the lab, starts the agent on `127.0.0.1:4100`, starts Next.js, and starts Grafana and Prometheus when Docker Desktop is running. Press `D` in the deck to open the app.

### Model provider

Set one of these in `.env.local`:

- `MODEL_PROVIDER=claude` and `CLAUDE_MODEL=sonnet` run the agent through a signed-in Claude Code CLI.
- Or configure an OpenAI-compatible endpoint as described in [travel-lab/README.md](travel-lab/README.md).

Without a provider, the app replays saved runs: open the options button in the message box and tick "Replay recorded runs".

### Exasol (optional)

Exasol Personal runs locally on macOS. Install the launcher by following [Exasol's guide](https://www.exasol.com/blog/exasol-personal-on-mac/), then create a local deployment:

```sh
exasol install local
exasol info      # connection details
```

Put those connection details into `.env.local` (`EXASOL_HOST`, `EXASOL_PORT`, `EXASOL_USER`, `EXASOL_PASSWORD`, and `EXASOL_TLS_INSECURE=1` for its self-signed certificate), then load the data:

```sh
npm run seed:exasol
```

The tables are a snapshot taken when you seed, so run it again on the day you present. Details are in [travel-lab/README.md](travel-lab/README.md).

### Live metrics

The "Live metrics" link in the app opens the Grafana dashboard in a second tab. It compares the latest question in each mode and moves while the agent works. See [observability/README.md](observability/README.md).

## Hosting

For production hosting, see [Vercel deployment](DEPLOYMENT.md). The hosted app replays saved runs without local services or model credentials. The Database and Connectors pages need the local agent and are not available there.

## Present

| Shortcut | Action |
| --- | --- |
| Right / Down / Space | Next slide |
| Left / Up | Previous slide |
| Home / End | First / last slide |
| F | Fullscreen |
| O | Slide overview |
| R | Replay the slide entrance |
| P / N | Presenter window with notes |
| T | Start or pause the timer |
| D | Open the app |
| ? | Keyboard help |
| Escape | Close overview or help |

Open the presenter window before moving the audience window to the projector. The two windows stay in sync through BroadcastChannel. Notes stay on the presenter window. The audience window owns the timer.

## Checks

```sh
npm run typecheck
npm run test:demo     # MCP server and agent
npm run test:hosted   # hosted replay
```
