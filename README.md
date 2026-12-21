<div align="center">

<img src="./chaos-boardroom-pro/assets/banner.svg" alt="Chaos Boardroom: four AI agents debate your idea in 3D" width="100%">

<br/>

![Status](https://img.shields.io/badge/status-working_prototype-ffd93d?style=for-the-badge)
![Stack](https://img.shields.io/badge/React_·_Three.js_·_FastAPI-6bcbff?style=for-the-badge)
![LLM](https://img.shields.io/badge/LLM-provider_independent-b388ff?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-4ade80?style=for-the-badge)

### A multi-agent AI app where four characters debate your project idea in a 3D boardroom, and a judge turns the debate into a structured MVP plan.

**[🚀 Live demo](https://YOUR-LIVE-LINK)** · **[🎬 Demo video](https://YOUR-VIDEO-LINK)** · **[📖 How it works](#-how-it-works)** · **[⚡ Run it locally](#-run-it-locally)**

<br/>

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Bird/3D/bird_3d.png" width="64" alt="Chintu the pigeon">&nbsp;&nbsp;
<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Hot%20beverage/3D/hot_beverage_3d.png" width="64" alt="Chai-Cup Uncle">&nbsp;&nbsp;
<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Satellite%20antenna/3D/satellite_antenna_3d.png" width="64" alt="Router Baba">&nbsp;&nbsp;
<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Balance%20scale/3D/balance_scale_3d.png" width="64" alt="The Judge">

</div>

---

## 💡 The problem

Most people start building an idea after feedback from one or two friends who say *"nice!"*. The real risks, the right stack and the realistic scope only show up weeks later.

**Chaos Boardroom** gives an idea a fast stress-test from four different viewpoints, in under a minute:

| Question you usually skip | Who answers it |
|---|---|
| *Who would actually love this?* | 🐦 Chintu, the hype machine |
| *What will go wrong?* | ☕ Chai-Cup Uncle, the critic |
| *What do I build it with, and what first?* | 📡 Router Baba, the tech lead |
| *So, is it worth doing? What is the plan?* | ⚖️ The Judge, who writes a strict-JSON report |

> **Honest note:** this is a way to stress-test an idea and plan an MVP. It is AI opinion, **not market validation**. See [Limitations](#-limitations).

This is also my **first multi-agent project**, so the [lessons](#-what-i-learned-building-it) section is real, including the outages and rate limits I had to design around.

---

## 🎬 Demo

<div align="center">

<!-- TODO: record a 30 to 40 second screen capture and save it as docs/demo.gif -->
<img src="./docs/demo.gif" alt="Demo: pitching an idea and watching the agents debate" width="85%">

</div>

<table>
<tr>
<td align="center" width="33%"><img src="./docs/3d-boardroom.png" alt="The 3D boardroom"><br/><sub><b>3D boardroom</b><br/>message orbs travel between agents</sub></td>
<td align="center" width="33%"><img src="./docs/report-card.png" alt="Report card with radar chart"><br/><sub><b>Judge's report</b><br/>score, radar, risks, stack, plan</sub></td>
<td align="center" width="33%"><img src="./docs/mobile.png" alt="Mobile layout"><br/><sub><b>Mobile layout</b><br/>subtitle card and bottom sheet</sub></td>
</tr>
</table>

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Brain/3D/brain_3d.png" width="34" align="left">&nbsp;**Real multi-agent chain**<br/>
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Each agent reads everything said before it. Same model, different roles.

<br/>

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Movie%20camera/3D/movie_camera_3d.png" width="34" align="left">&nbsp;**3D scene with 3 camera modes**<br/>
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Cinema, **character POV** (see through the speaker's eyes) and free look.

<br/>

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Sparkles/3D/sparkles_3d.png" width="34" align="left">&nbsp;**Live streaming**<br/>
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Words appear token by token in speech bubbles and a subtitle card.

<br/>

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Video%20game/3D/video_game_3d.png" width="34" align="left">&nbsp;**Wait-time mini-game**<br/>
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Catch the floating icons while the Judge deliberates.

</td>
<td width="50%" valign="top">

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Bar%20chart/3D/bar_chart_3d.png" width="34" align="left">&nbsp;**Structured report**<br/>
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Score, 5-axis radar chart, risks, recommended stack, MVP plan, PDF export.

<br/>

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Gear/3D/gear_3d.png" width="34" align="left">&nbsp;**4 use cases, tone and language**<br/>
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Startup, hackathon, freelance, portfolio. Gentle to savage. English or Hinglish.

<br/>

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Memo/3D/memo_3d.png" width="34" align="left">&nbsp;**History and comparison**<br/>
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Saved per browser. Tick two ideas to overlay their radar charts.

<br/>

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Shield/3D/shield_3d.png" width="34" align="left">&nbsp;**Built for the public web**<br/>
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Rate limits, private history, retry and model fallback, mobile layout.

</td>
</tr>
</table>

---

## 🧠 How it works

### 1. The big picture

```mermaid
flowchart LR
    U(["👤 You"]) -->|"pitch an idea"| UI

    subgraph FE["🖥️ Frontend · React + Three.js"]
        UI["Input and settings"]
        S3D["3D boardroom<br/>characters · POV camera"]
        CHAIN["Chain stepper<br/>and subtitle card"]
        REP["Report card<br/>radar · PDF"]
    end

    UI -->|"POST /boardroom"| API

    subgraph BE["⚙️ Backend · FastAPI"]
        API["Validation and<br/>rate limit"]
        PROMPT["Prompt builder<br/>mode · tone · language"]
        LOOP["Agent loop<br/>shared transcript"]
        PARSE["Judge JSON<br/>parser and validator"]
        DB[("SQLite<br/>private history")]
    end

    API --> PROMPT --> LOOP
    LOOP <-->|"streaming, retry,<br/>model fallback"| LLM["🧠 LLM provider<br/>OpenAI-compatible API"]
    LOOP --> PARSE --> DB

    LOOP -. "SSE: start · token · end" .-> S3D
    LOOP -. "SSE" .-> CHAIN
    PARSE -. "SSE: report" .-> REP

    classDef fe fill:#1d1748,stroke:#6bcbff,color:#fff
    classDef be fill:#1d1748,stroke:#ff6b9d,color:#fff
    classDef ai fill:#2a1a5e,stroke:#b388ff,color:#fff
    class UI,S3D,CHAIN,REP fe
    class API,PROMPT,LOOP,PARSE,DB be
    class LLM ai
```

### 2. One request, step by step

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant UI as React + 3D scene
    participant API as FastAPI
    participant LLM as LLM provider

    You->>UI: Type an idea, press Pitch
    UI->>API: POST /boardroom (idea, mode, tone, language)
    API->>API: Check rate limit, build the four prompts

    loop For each agent: Chintu, Uncle, Baba, Judge
        API-->>UI: event start (camera flies to the speaker)
        API->>LLM: role prompt + full transcript so far
        LLM-->>API: stream tokens
        API-->>UI: event token (speech bubble types live)
        API-->>UI: event end
    end

    API->>API: Parse and validate the judge JSON, save to SQLite
    API-->>UI: event report (score, radar, risks, stack, plan)
    UI-->>You: Gavel slam, score count-up, report card
```

### 3. Why it is "multi-agent": context grows along the chain

```mermaid
flowchart TD
    I["💡 <b>Idea</b>"] --> C1
    C1["🐦 <b>Chintu</b><br/>reads: idea<br/>says what is exciting"] --> C2
    C2["☕ <b>Uncle</b><br/>reads: idea + Chintu<br/>names the biggest risks"] --> C3
    C3["📡 <b>Baba</b><br/>reads: idea + Chintu + Uncle<br/>picks a stack and a first build"] --> C4
    C4["⚖️ <b>Judge</b><br/>reads: everything<br/>replies with strict JSON"] --> R
    R["📄 <b>Report</b><br/>score · radar · risks · stack · MVP plan"]

    style I fill:#ff6b9d,stroke:#fff,color:#000
    style C1 fill:#ffd93d,stroke:#fff,color:#000
    style C2 fill:#ff6b6b,stroke:#fff,color:#000
    style C3 fill:#6bcbff,stroke:#fff,color:#000
    style C4 fill:#b388ff,stroke:#fff,color:#000
    style R fill:#4ade80,stroke:#fff,color:#000
```

In the app this is visible: a glowing orb travels along an arc from one character to the next while the next agent is "thinking", and a counter shows how many words of context have been passed down the chain.

### 4. When the AI provider has a bad day

Free-tier APIs return `429` and `503` more often than you would like (I hit both while building). The backend handles it instead of crashing:

```mermaid
flowchart LR
    A["Call the model"] --> B{"Busy?<br/>429 or 5xx"}
    B -- "no" --> OK["Stream tokens to the UI"]
    B -- "yes" --> R["Wait 2s, 4s, 6s<br/>retry up to 3 times"]
    R --> C{"Recovered?"}
    C -- "yes" --> OK
    C -- "no" --> F{"Fallback<br/>model set?"}
    F -- "yes" --> A2["Try the fallback model"] --> OK
    F -- "no" --> E["Send an error event<br/>the UI shows a clear message"]
```

---

## 🎭 Meet the agents

<table>
<tr>
<th></th><th>Agent</th><th>Job</th><th>3D model (built from primitives, no model files)</th>
</tr>
<tr>
<td align="center"><img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Bird/3D/bird_3d.png" width="48"></td>
<td><b>Chintu</b><br/>Pigeon CEO</td>
<td>Hypes the idea and names who would love it</td>
<td>Crown, red tie, head bob, beak that moves when he talks</td>
</tr>
<tr>
<td align="center"><img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Hot%20beverage/3D/hot_beverage_3d.png" width="48"></td>
<td><b>Chai-Cup Uncle</b><br/>The critic</td>
<td>Finds the two biggest real risks. Tone follows the harshness slider</td>
<td>Glasses, moustache, grumpy brows, rising steam</td>
</tr>
<tr>
<td align="center"><img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Satellite%20antenna/3D/satellite_antenna_3d.png" width="48"></td>
<td><b>Router Baba</b><br/>The tech lead</td>
<td>Recommends a concrete stack and what to build first</td>
<td>Antennas, blinking LEDs, pulsing Wi-Fi waves, white beard</td>
</tr>
<tr>
<td align="center"><img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Balance%20scale/3D/balance_scale_3d.png" width="48"></td>
<td><b>The Judge</b><br/>Final verdict</td>
<td>Reads the whole debate and returns strict JSON</td>
<td>Wig, robe, gavel that slams when the verdict lands</td>
</tr>
</table>

---

## 🎯 Use cases

| | Mode | What changes | Plan format |
|---|---|---|---|
| <img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Rocket/3D/rocket_3d.png" width="28"> | **Startup idea** | Customers, business model, competition | 7 days |
| <img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Trophy/3D/trophy_3d.png" width="28"> | **Hackathon project** | What is buildable in 24 hours, demo wow-factor | 6 time blocks |
| <img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Briefcase/3D/briefcase_3d.png" width="28"> | **Freelance proposal** | Scope creep, deadlines, pricing | Scope, milestones, price, risks, delivery |
| <img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Graduation%20cap/3D/graduation_cap_3d.png" width="28"> | **Portfolio project** | Skills shown, uniqueness, completeness | 7 days |

Typical uses: picking one idea out of five at a hackathon, scoping a client request before quoting, choosing a portfolio project that is actually buildable, or starting a conversation in a community.

---

## 🛠️ Tech stack

<div align="center">

<img src="https://skillicons.dev/icons?i=react,vite,js,threejs,python,fastapi,sqlite,html,css,github,vercel&theme=dark" alt="Tech stack icons">

</div>

| Layer | Tech | Why this choice |
|---|---|---|
| 3D scene | **React Three Fiber, drei, Three.js** | Declarative 3D inside React. Characters are built from primitives, so there are no model files to load |
| UI | **React + Vite** | Fast dev loop, simple build |
| Streaming | **Server-Sent Events** | One-way token streaming is exactly what SSE is for, and it needs no WebSocket server |
| Backend | **FastAPI** | Async-friendly, typed request models, automatic docs at `/docs` |
| LLM access | **OpenAI-compatible client** | One code path works with Gemini, Ollama, Groq, OpenRouter and others. Only 3 settings change |
| Storage | **SQLite** | Zero setup, enough for per-visitor history |
| Audio | **Web Audio API, Speech Synthesis** | Sound effects are generated in the browser. Voices use the device's built-in text-to-speech |

---

## ⚡ Run it locally

**You need:** Python 3.10+, Node.js 18+, and an API key from any OpenAI-compatible provider (Google AI Studio has a free tier, or run a local model with Ollama).

### 1. Clone

```bash
git clone https://github.com/YOUR-USERNAME/chaos-boardroom.git
cd chaos-boardroom
```

### 2. Backend

```bash
cd backend
python -m pip install -r requirements.txt
```

Set the three provider settings, then start the server.

**Windows (PowerShell):**
```powershell
$env:LLM_BASE_URL="https://generativelanguage.googleapis.com/v1beta/openai/"
$env:LLM_API_KEY="your-key"
$env:LLM_MODEL="your-model-id"
$env:LLM_FALLBACK_MODEL="optional-backup-model-id"
python -m uvicorn main:app --reload
```
> If `python` is not recognized on Windows, use `py` instead (for example `py -m uvicorn main:app --reload`).

**macOS / Linux:**
```bash
export LLM_BASE_URL="https://generativelanguage.googleapis.com/v1beta/openai/"
export LLM_API_KEY="your-key"
export LLM_MODEL="your-model-id"
python -m uvicorn main:app --reload
```

Check **http://127.0.0.1:8000**. It should show the status and your model name.

<details>
<summary><b>Prefer to run everything free and offline with Ollama?</b></summary>

```bash
ollama pull llama3.2
```
```powershell
$env:LLM_BASE_URL="http://localhost:11434/v1"
$env:LLM_API_KEY="ollama"
$env:LLM_MODEL="llama3.2"
```
Small local models are weaker and sometimes break the Judge's JSON, but they cost nothing and have no rate limits.
</details>

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**, type an idea and press **Pitch it!**

---

## ⚙️ Configuration

<details>
<summary><b>Environment variables</b></summary>

**Backend**

| Variable | Default | Purpose |
|---|---|---|
| `LLM_BASE_URL` | Gemini OpenAI-compatible URL | Provider endpoint |
| `LLM_API_KEY` | none | Provider key. **Server side only, never in the frontend** |
| `LLM_MODEL` | none (required) | Main model id |
| `LLM_FALLBACK_MODEL` | none | Used if the main model keeps failing |
| `ALLOWED_ORIGINS` | `*` | Comma-separated frontend URLs allowed by CORS. Set this in production |
| `RATE_PER_HOUR` | `20` | Pitches per visitor per hour |
| `DAILY_CAP` | `300` | Pitches per day for the whole site |
| `DB_PATH` | `backend/history.db` | Where the SQLite file lives |

**Frontend**

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://127.0.0.1:8000` | Backend URL |
</details>

<details>
<summary><b>API reference</b></summary>

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | Health check, shows the active model |
| `POST` | `/boardroom` | Runs the debate. Body: `idea`, `mode`, `lang`, `harshness`. Returns an SSE stream |
| `GET` | `/history` | Your saved reports (needs the `X-Client-Id` header) |
| `GET` | `/history/{id}` | One saved report |
| `DELETE` | `/history/{id}` | Delete one saved report |

**SSE events from `/boardroom`**

| Event | Payload | What the UI does |
|---|---|---|
| `start` | `agent`, `name` | Camera flies to that character |
| `token` | `agent`, `text` | Appends words to the speech bubble |
| `end` | `agent` | Marks the step done, shows timing |
| `status` | `message` | Shows a "retrying" notice |
| `report` | `report`, `id` | Gavel slam, count-up score, radar chart |
| `error` | `message` | Shows a clear error message |
| `done` | none | Stream finished |

**Report shape**

```json
{
  "score": 8,
  "verdict": "One sentence summary",
  "scores": { "market": 7, "tech": 9, "time": 6, "competition": 4, "impact": 8 },
  "risks": ["..."],
  "stack": ["..."],
  "mvp_plan": ["Day 1: ...", "Day 2: ..."]
}
```
</details>

---

## 🗂️ Project structure

```text
chaos-boardroom/
├── assets/
│   └── banner.svg
├── docs/                   # screenshots and demo gif used in this README
├── backend/
│   ├── main.py             # FastAPI app: prompts, agent loop, SSE, retry, rate limit, SQLite
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── App.jsx         # 3D scene, characters, camera rig, chain stepper, report, history
│       ├── main.jsx
│       └── index.css
└── README.md
```

---

## 🧩 What I learned building it

| Problem I hit | What I did about it |
|---|---|
| **API credits ran out** mid-project | Made the LLM layer provider-independent (OpenAI-compatible client). Switching to another provider is 3 environment variables, no code change |
| **`503` and `429` errors** from a busy free tier | Added retries with backoff, an optional fallback model, and a clear in-app notice while it retries |
| **LLM returned JSON wrapped in extra text** | Server extracts the first `{` to the last `}`, validates and clamps every field, and fails with a readable message if it cannot |
| **A public link exposes my API quota** | Per-visitor and daily rate limits, plus CORS restricted to my frontend URL |
| **A shared database would leak ideas between visitors** | Each browser gets a random ID. History is only returned to the browser that created it |
| **Waiting feels slow when 4 agents run in sequence** | Streamed tokens, a visible chain with timings, rotating tips and a small game |
| **3D on a phone** | Lighter scene, no 3D bubbles on small screens, a subtitle card and a collapsible report sheet |

---

## 🔒 Safety and privacy

- The API key lives **only** in backend environment variables.
- History is stored per visitor ID (random, in the browser). Clearing browser storage loses it.
- Ideas are sent to the configured LLM provider. Do not paste anything confidential. Free tiers of some providers may use prompts to improve their products, so check your provider's terms.
- Input is capped at 300 characters.

---

## ⚠️ Limitations

- Output is **LLM opinion**, not research. It can be generic, wrong or overconfident.
- It does **not** search the web yet, so competitors are named from the model's own knowledge.
- The Judge occasionally returns broken JSON. The app shows an error and you can pitch again.
- Voices use the browser's built-in text-to-speech, so quality depends on the device and browser.
- The rate limiter is in memory. It resets on restart and is per server instance.
- On free hosting the disk may be temporary, so saved history can disappear.
- Characters are stylised shapes, not scanned 3D models.

---

## 🗺️ Roadmap

- [x] Multi-agent chain with streaming
- [x] 3D scene, POV camera, chain visualization
- [x] Use-case modes, tone and language settings
- [x] History, comparison, radar chart, PDF export
- [x] Rate limiting, private history, retry and fallback
- [x] Mobile layout
- [ ] Live deployment
- [ ] Web search so Baba can cite real competitors
- [ ] Debate rounds (agents reply to each other)
- [ ] Pick your own agents (Investor, Customer, Security Expert)
- [ ] Evaluation script: run 20 test ideas and measure JSON validity and score consistency
- [ ] Shareable image of the report
- [ ] Multiplayer room where a community votes on the next idea

---

## 🤝 Contributing

Ideas and pull requests are welcome. Open an issue first for bigger changes.

## 📄 License

MIT. See `LICENSE`.

---

<div align="center">

<img src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Seedling/3D/seedling_3d.png" width="40" alt="">

**Built by [YOUR NAME](https://github.com/YOUR-USERNAME)** · [LinkedIn](https://www.linkedin.com/in/YOUR-HANDLE)

*My first multi-agent project. If it helped you stress-test an idea, a ⭐ makes my day.*

<sub>3D icons by <a href="https://github.com/microsoft/fluentui-emoji">Microsoft Fluent Emoji</a> (MIT). Tech icons by <a href="https://skillicons.dev">skillicons.dev</a>.</sub>

</div>
