import os
import json
import time
import sqlite3
from datetime import datetime, timezone

from openai import OpenAI
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

app = FastAPI()
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)

# ---------------------------------------------------------------- settings
BASE_URL = os.getenv("LLM_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai/")
API_KEY = os.getenv("LLM_API_KEY", "")
MODEL = os.getenv("LLM_MODEL", "")
FALLBACK = os.getenv("LLM_FALLBACK_MODEL", "")
TRANSIENT = (429, 500, 502, 503, 504)

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "history.db")

# ---------------------------------------------------------------- modes
MODES = {
    "startup": {
        "context": "The user is pitching a STARTUP idea. Think about customers, business model and competition.",
        "plan": "mvp_plan must have 7 short items, one per day, like 'Day 1: ...'.",
    },
    "hackathon": {
        "context": "The user is pitching a HACKATHON project. Think about what is buildable in 24 hours, demo wow-factor and what judges reward.",
        "plan": "mvp_plan must have 6 short items covering a 24-hour build, like 'Hours 0-4: ...'.",
    },
    "freelance": {
        "context": "The user is scoping a FREELANCE client project. Think about scope creep, deadlines, pricing and what to deliver.",
        "plan": "mvp_plan must have 5 short items: scope, milestones, price estimate, risks to tell the client, delivery.",
    },
    "portfolio": {
        "context": "The user is choosing a PORTFOLIO project to impress recruiters. Think about skills shown, uniqueness and completeness.",
        "plan": "mvp_plan must have 7 short items, one per day, like 'Day 1: ...'.",
    },
}

LANGS = {
    "english": "Reply in simple English.",
    "hinglish": "Reply in Hinglish (Hindi words written in Roman script mixed with English).",
}

TONES = {
    1: {"critic": "gentle and kind, point out risks softly", "judge": "very generous"},
    2: {"critic": "friendly but honest", "judge": "encouraging"},
    3: {"critic": "grumpy but fair", "judge": "fair"},
    4: {"critic": "harsh and blunt", "judge": "strict"},
    5: {"critic": "savage and brutally honest, but still genuinely helpful", "judge": "very strict"},
}

JUDGE_SHAPE = (
    '{"score": 7, "verdict": "one sentence", '
    '"scores": {"market": 7, "tech": 8, "time": 6, "competition": 5, "impact": 7}, '
    '"risks": ["risk 1", "risk 2"], '
    '"stack": ["tech 1", "tech 2", "tech 3"], '
    '"mvp_plan": ["step 1", "step 2", "step 3"]}'
)


def build_agents(mode, lang, harsh):
    m = MODES.get(mode, MODES["startup"])
    lang_line = LANGS.get(lang, LANGS["hinglish"])
    tone = TONES.get(harsh, TONES[3])
    common = f"{m['context']} {lang_line} Max 3 sentences."
    return [
        {
            "id": "visionary",
            "name": "Chintu the Pigeon CEO",
            "max_tokens": 600,
            "prompt": f"You are Chintu, a hyper-enthusiastic pigeon CEO. Say what is exciting about the idea and who would love it. Funny. {common}",
        },
        {
            "id": "critic",
            "name": "Chai-Cup Uncle",
            "max_tokens": 600,
            "prompt": f"You are Chai-Cup Uncle, a talking chai cup. Your tone: {tone['critic']}. Read the discussion and name the 2 biggest real risks. Funny. {common}",
        },
        {
            "id": "builder",
            "name": "Router Baba",
            "max_tokens": 600,
            "prompt": f"You are Router Baba, an overconfident Wi-Fi router who is a great engineer. Recommend a concrete tech stack and what to build first. Randomly 'lose signal' once. {common}",
        },
        {
            "id": "judge",
            "name": "The Judge",
            "max_tokens": 1200,
            "prompt": (
                f"You are a {tone['judge']} judge. {m['context']} Read the whole discussion and reply with "
                f"ONLY valid JSON, no markdown, no extra text. {lang_line} Keep the JSON keys in English. "
                f"Shape: {JUDGE_SHAPE} "
                "Rules: score is 1-10. Every value inside scores is 1-10 and higher is always better "
                "(competition: 10 means very little competition; time: 10 means very quick to build). "
                f"{m['plan']}"
            ),
        },
    ]


# ---------------------------------------------------------------- database
def run_sql(sql, args=(), fetch=None):
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.row_factory = sqlite3.Row
        cur = conn.execute(sql, args)
        conn.commit()
        if fetch == "all":
            return [dict(r) for r in cur.fetchall()]
        if fetch == "one":
            row = cur.fetchone()
            return dict(row) if row else None
        return cur.lastrowid
    finally:
        conn.close()


run_sql(
    """CREATE TABLE IF NOT EXISTS history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        idea TEXT NOT NULL,
        mode TEXT NOT NULL,
        score INTEGER,
        report TEXT NOT NULL,
        created_at TEXT NOT NULL
    )"""
)


# ---------------------------------------------------------------- helpers
class Pitch(BaseModel):
    idea: str
    mode: str = "startup"
    lang: str = "hinglish"
    harshness: int = 3


def sse(event: str, **data):
    return f"data: {json.dumps({'event': event, **data})}\n\n"


def _num(v, default=5):
    try:
        return max(1, min(10, int(round(float(v)))))
    except (TypeError, ValueError):
        return default


def extract_report(text):
    a, b = text.find("{"), text.rfind("}")
    if a == -1 or b <= a:
        raise ValueError("Judge did not return JSON. Try pitching again.")
    try:
        data = json.loads(text[a : b + 1])
    except json.JSONDecodeError:
        raise ValueError("Judge returned broken JSON. Try pitching again.")
    scores = data.get("scores") or {}
    return {
        "score": _num(data.get("score")),
        "verdict": str(data.get("verdict", ""))[:300],
        "scores": {k: _num(scores.get(k)) for k in ("market", "tech", "time", "competition", "impact")},
        "risks": [str(x)[:200] for x in (data.get("risks") or [])][:5],
        "stack": [str(x)[:60] for x in (data.get("stack") or [])][:8],
        "mvp_plan": [str(x)[:200] for x in (data.get("mvp_plan") or [])][:10],
    }


def ask_agent(client, agent, transcript):
    """Yields ('token', text) or ('status', message). Retries when the provider is busy."""
    models = [MODEL] + ([FALLBACK] if FALLBACK else [])
    last_err = None

    for model in models:
        for attempt in range(3):
            got_any = False
            try:
                response = client.chat.completions.create(
                    model=model,
                    max_tokens=agent["max_tokens"],
                    stream=True,
                    messages=[
                        {"role": "system", "content": agent["prompt"]},
                        {"role": "user", "content": transcript},
                    ],
                )
                for chunk in response:
                    if not chunk.choices:
                        continue
                    text = chunk.choices[0].delta.content
                    if text:
                        got_any = True
                        yield ("token", text)
                return
            except Exception as e:
                last_err = e
                code = getattr(e, "status_code", None)
                print(f"[{model}] attempt {attempt + 1} failed:", repr(e))
                if got_any:
                    raise
                if code not in TRANSIENT:
                    break
                yield ("status", f"The AI is busy, retrying ({attempt + 1}/3)...")
                time.sleep(2 * (attempt + 1))

    raise last_err


# ---------------------------------------------------------------- routes
@app.get("/")
def home():
    return {"status": "Chaos Boardroom backend is running", "model": MODEL, "fallback": FALLBACK}


@app.post("/boardroom")
def boardroom(pitch: Pitch):
    idea = pitch.idea.strip()[:300]
    mode = pitch.mode if pitch.mode in MODES else "startup"
    lang = pitch.lang if pitch.lang in LANGS else "hinglish"
    harsh = max(1, min(5, pitch.harshness))

    def stream():
        try:
            if not idea:
                raise ValueError("Please type an idea first.")
            if not MODEL:
                raise ValueError("LLM_MODEL is not set in this terminal")
            client = OpenAI(base_url=BASE_URL, api_key=API_KEY or "none", max_retries=0)
            transcript = f"THE IDEA: {idea}\n"
            judge_text = ""

            for agent in build_agents(mode, lang, harsh):
                yield sse("start", agent=agent["id"], name=agent["name"])
                full = ""
                for kind, value in ask_agent(client, agent, transcript):
                    if kind == "token":
                        full += value
                        yield sse("token", agent=agent["id"], text=value)
                    else:
                        yield sse("status", message=value)
                transcript += f"\n{agent['name']}: {full}\n"
                if agent["id"] == "judge":
                    judge_text = full
                yield sse("end", agent=agent["id"])

            report = extract_report(judge_text)
            hid = run_sql(
                "INSERT INTO history (idea, mode, score, report, created_at) VALUES (?, ?, ?, ?, ?)",
                (idea, mode, report["score"], json.dumps(report), datetime.now(timezone.utc).isoformat()),
            )
            yield sse("report", report=report, id=hid)
            yield sse("done")
        except Exception as e:
            print("BOARDROOM ERROR:", repr(e))
            yield sse("error", message=str(e)[:300])

    return StreamingResponse(stream(), media_type="text/event-stream")


@app.get("/history")
def history_list():
    return run_sql(
        "SELECT id, idea, mode, score, created_at FROM history ORDER BY id DESC LIMIT 50", fetch="all"
    )


@app.get("/history/{item_id}")
def history_get(item_id: int):
    row = run_sql("SELECT * FROM history WHERE id = ?", (item_id,), fetch="one")
    if not row:
        raise HTTPException(status_code=404, detail="Not found")
    row["report"] = json.loads(row["report"])
    return row


@app.delete("/history/{item_id}")
def history_delete(item_id: int):
    run_sql("DELETE FROM history WHERE id = ?", (item_id,))
    return {"deleted": item_id}
