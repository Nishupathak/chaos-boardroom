import { useState, useRef, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Html, Stars, Sparkles, ContactShadows, Line } from "@react-three/drei";
import * as THREE from "three";

const HOST = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const API = HOST + "/boardroom";
const HIST = HOST + "/history";
const R = 4.2;

/* ------------------------------------------------------------------ */
/*  DATA                                                               */
/* ------------------------------------------------------------------ */
const BASE = [
  { id: "visionary", emoji: "🐦", name: "Chintu the Pigeon CEO", short: "Chintu", role: "The Hype Machine", color: "#ffd93d" },
  { id: "critic", emoji: "☕", name: "Chai-Cup Uncle", short: "Uncle", role: "The Grumpy Critic", color: "#ff6b6b" },
  { id: "builder", emoji: "📡", name: "Router Baba", short: "Baba", role: "The Tech Lead", color: "#6bcbff" },
  { id: "judge", emoji: "⚖️", name: "The Judge", short: "Judge", role: "Final Verdict", color: "#b388ff" },
];
const ANGLES = [-67.5, -22.5, 22.5, 67.5];
const AGENTS = BASE.map((a, i) => {
  const rad = (ANGLES[i] * Math.PI) / 180;
  const x = Math.sin(rad) * R;
  const z = -Math.cos(rad) * R;
  return { ...a, pos: [x, 0, z], rotY: Math.atan2(-x, -z) };
});

const NODE_POS = [[0, 2.0, 0], ...AGENTS.map((a) => [a.pos[0], 2.0, a.pos[2]])];
const BEAMS = AGENTS.map((a, i) => ({ key: a.id, from: NODE_POS[i], to: NODE_POS[i + 1], color: a.color, toId: a.id }));

const TIPS = [
  "Tip: a good MVP solves ONE problem for ONE type of user.",
  "Tip: talk to 5 real users before writing 5,000 lines of code.",
  "Tip: if you can't explain the idea in one sentence, simplify it.",
  "Tip: ship ugly, then improve. Nobody remembers v1.",
  "Tip: the best side projects scratch your own itch.",
  "Tip: a live link beats a perfect README every time.",
];

const wc = (s) => (s || "").trim().split(/\s+/).filter(Boolean).length;

const MODES = [
  { id: "startup", label: "🚀 Startup idea" },
  { id: "hackathon", label: "🏆 Hackathon project" },
  { id: "freelance", label: "💼 Freelance proposal" },
  { id: "portfolio", label: "🎓 Portfolio project" },
];
const EXAMPLES = {
  startup: ["Tinder for hackathon teammates", "AI that argues with my mom so I don’t have to", "A gym for pigeons"],
  hackathon: ["Real-time sign language to text translator", "AI that detects fake news in WhatsApp forwards", "Smart parking finder for Delhi"],
  freelance: ["Booking website for a local salon with online payments", "Portfolio site for a photographer with client login", "WhatsApp chatbot for a small restaurant"],
  portfolio: ["AI resume checker for freshers", "Study-group finder for college students", "Chat summarizer for community groups"],
};
const AXES = [["market", "Market"], ["tech", "Tech"], ["time", "Speed"], ["competition", "Niche"], ["impact", "Impact"]];
const TONE_LABELS = ["", "Gentle", "Friendly", "Grumpy but fair", "Harsh", "Savage"];
const VOICES = {
  visionary: { pitch: 1.35, rate: 1.08 },
  critic: { pitch: 0.75, rate: 0.92 },
  builder: { pitch: 1.0, rate: 1.12 },
  judge: { pitch: 0.85, rate: 0.95 },
};
const DEFAULTS = { useCase: "startup", lang: "hinglish", harsh: 3, sound: true, voice: false };
const loadSettings = () => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("cb-settings") || "{}") };
  } catch {
    return DEFAULTS;
  }
};

/* ---- sound effects (generated in the browser, no files needed) ---- */
let _ctx = null;
const audioCtx = () => {
  if (!_ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) _ctx = new C();
  }
  return _ctx;
};
function tone(freq, dur = 0.15, type = "sine", vol = 0.08, delay = 0) {
  const c = audioCtx();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur);
}
const sfx = {
  ding: () => {
    tone(880, 0.15);
    tone(1320, 0.2, "sine", 0.06, 0.1);
  },
  bang: () => {
    const c = audioCtx();
    if (!c) return;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.25), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = 0.4;
    src.buffer = buf;
    src.connect(g);
    g.connect(c.destination);
    src.start();
    tone(110, 0.25, "square", 0.15);
  },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, "triangle", 0.08, i * 0.12)),
};

/* ---- voice (uses the browser's built-in text-to-speech, free) ---- */
function assignVoices(voices, lang) {
  // Ranks the English voices installed on this device and gives each character a different one.
  const en = (voices || []).filter((v) => /^en/i.test(v.lang));
  if (!en.length) return {};
  const score = (v) => {
    const n = v.name.toLowerCase();
    let s = 0;
    if (/natural|neural|online/.test(n)) s += 6;
    if (/google/.test(n)) s += 3;
    if (lang === "hinglish" && /en[-_]in/i.test(v.lang)) s += 5;
    if (lang === "english" && /en[-_](us|gb)/i.test(v.lang)) s += 2;
    if (/espeak|compact/.test(n)) s -= 4;
    return s;
  };
  const pool = [...en].sort((a, b) => score(b) - score(a));
  const pick = (i) => pool[i % Math.min(pool.length, 4)];
  return { visionary: pick(0), critic: pick(1), builder: pick(2), judge: pick(3) };
}

function speak(text, id, lang, vm) {
  if (!("speechSynthesis" in window) || !text) return;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = vm?.[id] || null;
  u.pitch = VOICES[id].pitch;
  u.rate = VOICES[id].rate;
  u.lang = u.voice?.lang || (lang === "hinglish" ? "en-IN" : "en-US");
  window.speechSynthesis.speak(u);
}

/* ---- private visitor id, so history is never shared between people ---- */
let _cid = null;
function getClientId() {
  if (_cid) return _cid;
  try {
    _cid = localStorage.getItem("cb-client");
  } catch {
    _cid = null;
  }
  if (!_cid) {
    _cid = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-zA-Z0-9-]/g, "");
    try {
      localStorage.setItem("cb-client", _cid);
    } catch {
      /* storage not available, id lives until refresh */
    }
  }
  return _cid;
}
const hdr = (extra = {}) => ({ "X-Client-Id": getClientId(), ...extra });

function useIsMobile() {
  const [m, setM] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 760px)");
    const f = () => setM(q.matches);
    q.addEventListener("change", f);
    return () => q.removeEventListener("change", f);
  }, []);
  return m;
}


const CSS = `
.cb-bubble{background:#fff;color:#1b1b2f;border:3px solid;border-radius:16px;padding:8px 11px;width:250px;font:500 12.5px/1.4 system-ui,sans-serif;position:relative;box-shadow:0 6px 24px #000a}
.cb-bubble:after{content:"";position:absolute;left:50%;bottom:-12px;margin-left:-9px;border:9px solid transparent;border-bottom:0;border-top-color:#fff}
.cb-name{font-weight:800;font-size:11px;margin-bottom:3px}
.cb-cursor{display:inline-block;width:7px;height:13px;background:#1b1b2f;margin-left:2px;vertical-align:-2px;animation:cb-blink .8s steps(2) infinite}
.cb-dots span{display:inline-block;width:6px;height:6px;margin:0 2px;background:#888;border-radius:50%;animation:cb-dot 1s infinite}
.cb-dots span:nth-child(2){animation-delay:.2s}.cb-dots span:nth-child(3){animation-delay:.4s}
.cb-plate{background:#120e30dd;border:2px solid;color:#fff;border-radius:20px;padding:3px 12px;font:700 12px system-ui,sans-serif;white-space:nowrap;transition:opacity .4s}
.cb-idea{background:linear-gradient(135deg,#ff6b9d33,#6bcbff33);border:1px solid #ff6b9d;color:#fff;border-radius:14px;padding:8px 14px;font:600 13px system-ui,sans-serif;max-width:260px;text-align:center;backdrop-filter:blur(6px);box-shadow:0 0 26px #ff6b9d66;animation:cb-float 3s ease-in-out infinite}
.cb-step{border:2px solid #2d2570;background:#120e30cc;border-radius:14px;padding:6px 10px;min-width:86px;text-align:center;color:#fff;font-family:system-ui,sans-serif;transition:all .4s}
.cb-step.live{animation:cb-pulse 1.2s ease-in-out infinite}
.cb-bars{display:inline-flex;gap:3px;align-items:flex-end;height:22px;margin-left:8px}
.cb-bars i{display:block;width:4px;border-radius:2px;animation:cb-bar .7s ease-in-out infinite}
.cb-bars i:nth-child(2){animation-delay:.15s}.cb-bars i:nth-child(3){animation-delay:.3s}.cb-bars i:nth-child(4){animation-delay:.45s}
.cb-game{position:absolute;left:14px;top:178px;width:250px;background:#120e30dd;border:1px solid #4b3f9e;border-radius:16px;padding:10px;color:#fff;font-family:system-ui,sans-serif}
.cb-arena{position:relative;height:150px;background:#0b0820;border-radius:10px;overflow:hidden;margin-top:8px;border:1px solid #2d2570}
.cb-target{position:absolute;font-size:28px;cursor:pointer;user-select:none;border:0;background:none;padding:0;animation:cb-pop .25s ease-out}
.cb-report{position:absolute;right:14px;top:178px;width:310px;max-height:calc(100vh - 360px);overflow-y:auto;background:#17123aee;border:1px solid #4b3f9e;border-radius:16px;padding:16px;color:#fff;font:13px system-ui,sans-serif;animation:cb-slide .5s ease-out}
.cb-sub{position:absolute;left:50%;transform:translateX(-50%);bottom:16px;width:min(780px,calc(100% - 24px));background:#0f0b2bf0;border:2px solid;border-radius:20px;padding:12px 16px;color:#fff;font-family:system-ui,sans-serif;display:flex;gap:14px;align-items:center;box-shadow:0 10px 40px #000a;transition:border-color .4s}
.cb-avatar{width:62px;height:62px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:34px;border:3px solid;background:#1b1544;flex:none}
.cb-btn{padding:8px 13px;border-radius:20px;border:1px solid #4b3f9e;background:#17123a;color:#cfc9ff;font:600 13px system-ui,sans-serif;cursor:pointer}
.cb-btn.on{background:#ff6b9d;color:#fff;border-color:#ff6b9d}
.cb-modal-bg{position:absolute;inset:0;background:#000b;display:flex;align-items:center;justify-content:center;z-index:50;padding:12px}
.cb-modal{width:min(620px,100%);max-height:84vh;overflow-y:auto;background:#17123af8;border:1px solid #4b3f9e;border-radius:18px;padding:18px;color:#fff;font:14px system-ui,sans-serif}
.cb-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #2d2570}
.cb-select{padding:9px 12px;border-radius:20px;border:1px solid #4b3f9e;background:#17123a;color:#cfc9ff;font:600 13px system-ui,sans-serif;cursor:pointer}
.cb-chip{border:1px solid #3d3485;background:#1d1748;color:#cfc9ff;border-radius:18px;padding:5px 11px;font:12px system-ui,sans-serif;cursor:pointer}
.cb-chip:hover{background:#2a2166}
@keyframes cb-blink{50%{opacity:0}}
@keyframes cb-dot{50%{transform:translateY(-5px);background:#ff6b9d}}
@keyframes cb-bar{0%,100%{height:5px}50%{height:22px}}
@keyframes cb-pulse{50%{box-shadow:0 0 22px var(--c);transform:translateY(-3px)}}
@keyframes cb-float{50%{transform:translateY(-6px)}}
@keyframes cb-pop{from{transform:scale(0)}to{transform:scale(1)}}
@keyframes cb-slide{from{transform:translateX(40px);opacity:0}to{transform:none;opacity:1}}
.cb-toggle{display:none}
@media(max-width:900px){.cb-game{display:none}}
@media(max-width:760px){
.cb-hide-m{display:none!important}
.cb-step{min-width:0;padding:4px 7px;border-radius:12px}
.cb-lab,.cb-sub2,.cb-ctx{display:none}
.cb-report{left:0;right:0;top:auto;bottom:0;width:auto;max-height:52vh;border-radius:18px 18px 0 0;z-index:30;padding:12px 14px;animation:none}
.cb-report.closed{max-height:62px;overflow:hidden}
.cb-toggle{display:inline-block}
.cb-sub{bottom:10px;padding:8px 10px;gap:10px;border-radius:16px}
.cb-sub.m-hide{display:none}
.cb-sub.m-up{bottom:72px}
.cb-avatar{width:44px;height:44px;font-size:24px}
.cb-modal{padding:14px}
.cb-btn{padding:8px 10px}
}
`;

/* ------------------------------------------------------------------ */
/*  3D CHARACTER PARTS                                                 */
/* ------------------------------------------------------------------ */
function Eye({ position, r = 0.09, sclera = "#ffffff", pupil = "#111111" }) {
  const g = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + position[0] * 3;
    const target = t % 4 > 3.85 ? 0.1 : 1;
    g.current.scale.y = THREE.MathUtils.lerp(g.current.scale.y, target, 0.5);
  });
  return (
    <group ref={g} position={position}>
      <mesh>
        <sphereGeometry args={[r, 16, 16]} />
        <meshStandardMaterial color={sclera} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0, r * 0.75]}>
        <sphereGeometry args={[r * 0.55, 12, 12]} />
        <meshStandardMaterial color={pupil} />
      </mesh>
    </group>
  );
}

function Pigeon({ talk }) {
  const body = useRef();
  const head = useRef();
  const beak = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    body.current.position.y = 0.95 + Math.sin(t * 2) * 0.03;
    head.current.position.z = 0.42 + Math.sin(t * 4) * 0.03;
    head.current.rotation.z = talk ? Math.sin(t * 9) * 0.12 : 0;
    beak.current.rotation.x = Math.PI / 2 + (talk ? Math.abs(Math.sin(t * 16)) * 0.4 : 0);
  });
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.2, 0.32, 0.1]}>
            <cylinderGeometry args={[0.04, 0.04, 0.64, 8]} />
            <meshStandardMaterial color="#ff8f6b" />
          </mesh>
          <mesh position={[s * 0.2, 0.04, 0.2]}>
            <boxGeometry args={[0.2, 0.06, 0.34]} />
            <meshStandardMaterial color="#ff8f6b" />
          </mesh>
        </group>
      ))}
      <group ref={body} position={[0, 0.95, 0]}>
        <mesh scale={[0.85, 0.85, 1.15]}>
          <sphereGeometry args={[0.6, 32, 32]} />
          <meshStandardMaterial color="#9aa5c0" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.02, 0.38]} scale={[0.9, 0.9, 0.9]}>
          <sphereGeometry args={[0.45, 24, 24]} />
          <meshStandardMaterial color="#cfd6ea" roughness={0.8} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.52, 0, -0.05]} rotation={[0, 0, s * 0.18]} scale={[0.2, 0.7, 1]}>
            <sphereGeometry args={[0.5, 20, 20]} />
            <meshStandardMaterial color="#7f8aa6" roughness={0.7} />
          </mesh>
        ))}
        <mesh position={[0, -0.1, -0.78]} rotation={[0.3, 0, 0]}>
          <boxGeometry args={[0.5, 0.1, 0.6]} />
          <meshStandardMaterial color="#5c6682" />
        </mesh>
        <mesh position={[0, 0.5, 0.28]}>
          <sphereGeometry args={[0.33, 20, 20]} />
          <meshStandardMaterial color="#5fbf9a" emissive="#6a4bd8" emissiveIntensity={0.3} roughness={0.35} metalness={0.4} />
        </mesh>
        <mesh position={[0, -0.05, 0.66]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.12, 0.45, 4]} />
          <meshStandardMaterial color="#e63946" />
        </mesh>
        <group ref={head} position={[0, 0.85, 0.42]}>
          <mesh>
            <sphereGeometry args={[0.31, 24, 24]} />
            <meshStandardMaterial color="#a7b1cb" roughness={0.6} />
          </mesh>
          <Eye position={[-0.15, 0.07, 0.22]} r={0.08} sclera="#ff9b2e" />
          <Eye position={[0.15, 0.07, 0.22]} r={0.08} sclera="#ff9b2e" />
          <mesh ref={beak} position={[0, -0.04, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.07, 0.28, 12]} />
            <meshStandardMaterial color="#f2c89b" />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <coneGeometry args={[0.2, 0.28, 5]} />
            <meshStandardMaterial color="#ffd700" emissive="#ffb300" emissiveIntensity={0.5} metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Steam() {
  const g = useRef();
  useFrame(({ clock }) => {
    g.current.children.forEach((c, i) => {
      const t = (clock.elapsedTime * 0.5 + i / 4) % 1;
      c.position.y = t * 0.9;
      c.position.x = Math.sin(t * 6 + i) * 0.12;
      c.scale.setScalar(0.5 + t * 0.9);
      c.material.opacity = 0.5 * (1 - t);
    });
  });
  return (
    <group ref={g} position={[0, 1.55, 0]}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.12, 10, 10]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function ChaiUncle({ talk }) {
  const mouth = useRef();
  const cup = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mouth.current.scale.y = talk ? 0.4 + Math.abs(Math.sin(t * 13)) * 2.2 : 0.5;
    cup.current.rotation.z = talk ? Math.sin(t * 8) * 0.04 : Math.sin(t * 1.2) * 0.015;
  });
  return (
    <group>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[1.05, 0.9, 0.1, 40]} />
        <meshStandardMaterial color="#efe6d4" roughness={0.3} />
      </mesh>
      <group ref={cup} position={[0, 0, 0]}>
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.75, 0.55, 1.3, 40]} />
          <meshStandardMaterial color="#f6eddc" roughness={0.25} metalness={0.05} />
        </mesh>
        <mesh position={[0, 1.52, 0]}>
          <cylinderGeometry args={[0.7, 0.7, 0.02, 40]} />
          <meshStandardMaterial color="#b86a2d" emissive="#5a2a08" emissiveIntensity={0.4} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.75, 0.04, 10, 48]} />
          <meshStandardMaterial color="#ffffff" roughness={0.2} />
        </mesh>
        <mesh position={[0.9, 0.95, 0]}>
          <torusGeometry args={[0.3, 0.08, 12, 28]} />
          <meshStandardMaterial color="#f6eddc" roughness={0.25} />
        </mesh>
        <Eye position={[-0.25, 1.12, 0.62]} r={0.1} />
        <Eye position={[0.25, 1.12, 0.62]} r={0.1} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.25, 1.3, 0.68]} rotation={[0, 0, s * 0.35]}>
              <boxGeometry args={[0.28, 0.06, 0.06]} />
              <meshStandardMaterial color="#2a1d18" />
            </mesh>
            <mesh position={[s * 0.25, 1.12, 0.73]}>
              <torusGeometry args={[0.14, 0.014, 8, 24]} />
              <meshStandardMaterial color="#333" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[s * 0.15, 0.9, 0.7]} rotation={[0, 0, s * -0.3]} scale={[1, 0.45, 0.5]}>
              <sphereGeometry args={[0.2, 14, 14]} />
              <meshStandardMaterial color="#2a1d18" roughness={0.9} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 1.12, 0.74]}>
          <boxGeometry args={[0.1, 0.02, 0.02]} />
          <meshStandardMaterial color="#333" />
        </mesh>
        <mesh ref={mouth} position={[0, 0.76, 0.68]}>
          <boxGeometry args={[0.2, 0.08, 0.05]} />
          <meshStandardMaterial color="#5a1010" />
        </mesh>
      </group>
      <Steam />
    </group>
  );
}

function RouterBaba({ talk }) {
  const mouth = useRef();
  const leds = useRef();
  const ants = useRef();
  const wifi = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mouth.current.scale.x = talk ? 0.4 + Math.abs(Math.sin(t * 14)) * 0.9 : 0.6;
    ants.current.children.forEach((c, i) => {
      c.rotation.z = (1 - i) * 0.25 + Math.sin(t * 2 + i) * 0.06;
    });
    leds.current.children.forEach((c, i) => {
      c.material.emissiveIntensity = Math.sin(t * 5 + i * 1.7) > 0.2 ? 1.6 : 0.1;
    });
    wifi.current.children.forEach((c, i) => {
      c.material.opacity = 0.2 + 0.7 * Math.max(0, Math.sin(t * 3 - i * 0.8));
    });
  });
  const ledColors = ["#22c55e", "#f59e0b", "#22c55e", "#ef4444"];
  return (
    <group>
      <mesh position={[0, 1.0, 0]}>
        <boxGeometry args={[1.5, 1.3, 0.6]} />
        <meshStandardMaterial color="#262b4d" roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.08, 0.31]}>
        <boxGeometry args={[1.3, 0.9, 0.04]} />
        <meshStandardMaterial color="#0d1028" roughness={0.3} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.3, 1.25, 0.36]} scale={[1, 1.1, 0.5]}>
          <sphereGeometry args={[0.11, 16, 16]} />
          <meshStandardMaterial color="#6bcbff" emissive="#6bcbff" emissiveIntensity={1.5} />
        </mesh>
      ))}
      <mesh ref={mouth} position={[0, 0.95, 0.34]}>
        <boxGeometry args={[0.5, 0.07, 0.03]} />
        <meshStandardMaterial color="#6bcbff" emissive="#6bcbff" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0, 0.5, 0.4]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.36, 0.7, 16]} />
        <meshStandardMaterial color="#ececf5" roughness={0.9} />
      </mesh>
      <group ref={leds} position={[0, 0.5, 0]}>
        {ledColors.map((c, i) => (
          <mesh key={i} position={[-0.6 + i * 0.12, 0.3, 0.31]}>
            <sphereGeometry args={[0.035, 8, 8]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1} />
          </mesh>
        ))}
      </group>
      <group ref={ants} position={[0, 1.65, -0.1]}>
        {[0, 1, 2].map((i) => (
          <group key={i} position={[(i - 1) * 0.45, 0, 0]}>
            <mesh position={[0, 0.45, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.9, 8]} />
              <meshStandardMaterial color="#444b73" metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.92, 0]}>
              <sphereGeometry args={[0.06, 10, 10]} />
              <meshStandardMaterial color="#6bcbff" emissive="#6bcbff" emissiveIntensity={1.2} />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={wifi} position={[0, 2.75, 0.1]}>
        {[0.22, 0.42, 0.62].map((r, i) => (
          <mesh key={i} rotation={[0, 0, Math.PI / 2 - Math.PI * 0.3]}>
            <torusGeometry args={[r, 0.03, 8, 32, Math.PI * 0.6]} />
            <meshBasicMaterial color="#6bcbff" transparent opacity={0.6} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Judge({ talk, slam }) {
  const gavel = useRef();
  const mouth = useRef();
  const head = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const bang = talk || slam;
    gavel.current.rotation.x = bang ? -0.9 * Math.pow(Math.max(0, Math.sin(t * 6)), 2) : -0.1;
    mouth.current.scale.y = talk ? 0.4 + Math.abs(Math.sin(t * 12)) * 2 : 0.5;
    head.current.rotation.y = talk ? Math.sin(t * 3) * 0.15 : Math.sin(t * 0.8) * 0.05;
  });
  return (
    <group>
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.45, 0.85, 1.4, 28]} />
        <meshStandardMaterial color="#15112e" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.5, 0]} scale={[1.15, 0.55, 0.75]}>
        <sphereGeometry args={[0.45, 24, 24]} />
        <meshStandardMaterial color="#15112e" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.4, 0.38]}>
        <boxGeometry args={[0.3, 0.38, 0.06]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <group ref={head} position={[0, 1.88, 0.05]}>
        <mesh>
          <sphereGeometry args={[0.33, 24, 24]} />
          <meshStandardMaterial color="#e9bd98" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.1, -0.08]} scale={[1, 0.85, 1]}>
          <sphereGeometry args={[0.4, 24, 24]} />
          <meshStandardMaterial color="#f4f4f8" roughness={0.95} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.38, -0.12, 0]}>
              <sphereGeometry args={[0.17, 14, 14]} />
              <meshStandardMaterial color="#f4f4f8" roughness={0.95} />
            </mesh>
            <mesh position={[s * 0.36, -0.3, -0.02]}>
              <sphereGeometry args={[0.14, 14, 14]} />
              <meshStandardMaterial color="#f4f4f8" roughness={0.95} />
            </mesh>
            <mesh position={[s * 0.13, 0, 0.34]}>
              <torusGeometry args={[0.1, 0.012, 8, 20]} />
              <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        ))}
        <Eye position={[-0.13, 0, 0.27]} r={0.06} />
        <Eye position={[0.13, 0, 0.27]} r={0.06} />
        <mesh position={[0, -0.07, 0.33]}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshStandardMaterial color="#d9a97f" />
        </mesh>
        <mesh ref={mouth} position={[0, -0.17, 0.3]}>
          <boxGeometry args={[0.12, 0.03, 0.03]} />
          <meshStandardMaterial color="#5a1010" />
        </mesh>
      </group>
      <group ref={gavel} position={[0.82, 1.3, 0.5]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.6, 10]} />
          <meshStandardMaterial color="#8b5a2b" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.58, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.12, 0.12, 0.4, 16]} />
          <meshStandardMaterial color="#6b3f17" roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

const MODELS = { visionary: Pigeon, critic: ChaiUncle, builder: RouterBaba, judge: Judge };

/* ------------------------------------------------------------------ */
/*  SEAT = pedestal + character + light + nameplate + speech bubble     */
/* ------------------------------------------------------------------ */
function Seat({ a, active, talk, slam, text, started, hideBubble, thinkingLabel, compact }) {
  const inner = useRef();
  const light = useRef();
  const ringMat = useRef();
  const Model = MODELS[a.id];

  useFrame((_, dt) => {
    const k = Math.min(1, dt * 6);
    inner.current.position.y = THREE.MathUtils.lerp(inner.current.position.y, active ? 0.28 : 0.15, k);
    inner.current.scale.setScalar(THREE.MathUtils.lerp(inner.current.scale.x, active ? 1.12 : 1, k));
    light.current.intensity = THREE.MathUtils.lerp(light.current.intensity, active ? 70 : 10, k);
    ringMat.current.emissiveIntensity = THREE.MathUtils.lerp(ringMat.current.emissiveIntensity, active ? 3.5 : 0.7, k);
  });

  const showBubble = !hideBubble && !compact && (text || active);

  return (
    <group position={a.pos} rotation={[0, a.rotY, 0]}>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[1.05, 1.15, 0.16, 40]} />
        <meshStandardMaterial color="#1b1545" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.08, 0.03, 8, 64]} />
        <meshStandardMaterial ref={ringMat} color={a.color} emissive={a.color} emissiveIntensity={0.7} />
      </mesh>
      <pointLight ref={light} position={[0, 3.2, 1.5]} color={a.color} intensity={10} distance={9} decay={2} />
      <group ref={inner} position={[0, 0.15, 0]}>
        <Model talk={talk} slam={slam} />
      </group>
      <Html center position={[0, 0.05, 1.45]} style={{ pointerEvents: "none" }}>
        <div className="cb-plate" style={{ borderColor: a.color, opacity: started || !thinkingLabel ? 1 : 0.5 }}>
          {a.emoji} {a.short}
        </div>
      </Html>
      {showBubble && (
        <Html center position={[0, 3.5, 0]} style={{ pointerEvents: "none" }}>
          <div className="cb-bubble" style={{ borderColor: a.color, opacity: active ? 1 : 0.88 }}>
            <div className="cb-name" style={{ color: a.color === "#ffd93d" ? "#b8860b" : a.color }}>
              {a.emoji} {a.short}
            </div>
            {text ? (
              <span>
                {text}
                {active && <span className="cb-cursor" />}
              </span>
            ) : (
              <span className="cb-dots">
                {thinkingLabel} <span /><span /><span />
              </span>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  CHAIN BEAMS: the message travelling from one agent to the next      */
/* ------------------------------------------------------------------ */
function Beam({ from, to, color, state }) {
  const orb = useRef();
  const curve = useRef(null);
  if (!curve.current) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const m = a.clone().add(b).multiplyScalar(0.5);
    m.y += 1.2;
    curve.current = new THREE.QuadraticBezierCurve3(a, m, b);
  }
  const pts = useRef(curve.current.getPoints(40));

  useFrame(({ clock }) => {
    if (!orb.current) return;
    if (state === "travel") {
      orb.current.visible = true;
      orb.current.position.copy(curve.current.getPoint((clock.elapsedTime * 0.7) % 1));
      orb.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 10) * 0.25);
    } else {
      orb.current.visible = false;
    }
  });

  if (state === "idle") return null;
  return (
    <group>
      <Line points={pts.current} color={color} lineWidth={state === "travel" ? 3 : 1.5} transparent opacity={state === "travel" ? 1 : 0.35} />
      <mesh ref={orb}>
        <sphereGeometry args={[0.17, 16, 16]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  TABLE + HOLOGRAM                                                    */
/* ------------------------------------------------------------------ */
function Table({ pitch }) {
  const r1 = useRef();
  const r2 = useRef();
  useFrame((_, dt) => {
    r1.current.rotation.z += dt * 0.6;
    r2.current.rotation.z -= dt * 0.4;
  });
  return (
    <group>
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[2.2, 2.2, 0.18, 64]} />
        <meshStandardMaterial color="#241c5c" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[2.0, 2.0, 0.02, 64]} />
        <meshStandardMaterial color="#3a2a9f" emissive="#3a2a9f" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.5, 0.9, 0.8, 32]} />
        <meshStandardMaterial color="#1b1545" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh ref={r1} position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.6, 0.02, 8, 90]} />
        <meshBasicMaterial color="#ff6b9d" />
      </mesh>
      <mesh ref={r2} position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.25, 0.02, 8, 90]} />
        <meshBasicMaterial color="#6bcbff" />
      </mesh>
      {pitch && (
        <Html center position={[0, 2.5, 0]} style={{ pointerEvents: "none" }}>
          <div className="cb-idea">💡 {pitch}</div>
        </Html>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  CAMERA: cinema / character POV / free                               */
/* ------------------------------------------------------------------ */
function CameraRig({ focus, mode, isMobile }) {
  const look = useRef(new THREE.Vector3(0, 1.1, -1.5));
  const goalPos = useRef(new THREE.Vector3());
  const goalLook = useRef(new THREE.Vector3());

  useFrame(({ camera, clock }, dt) => {
    if (mode === "free") return;
    const t = clock.elapsedTime;
    const a = AGENTS.find((x) => x.id === focus);
    if (!a) {
      goalPos.current.set(Math.sin(t * 0.12) * (isMobile ? 2 : 3), isMobile ? 8.5 : 5.2, isMobile ? 18 : 11);
      goalLook.current.set(0, 1.1, -1.5);
    } else if (mode === "pov") {
      goalPos.current.set(a.pos[0] * 0.86, 2.0, a.pos[2] * 0.86);
      goalLook.current.set(0, 1.2, 0);
    } else {
      const len = Math.hypot(a.pos[0], a.pos[2]);
      const dx = -a.pos[0] / len;
      const dz = -a.pos[2] / len;
      const d = isMobile ? 3.4 : 4.2;
      const side = isMobile ? 0.8 : 1.6;
      goalPos.current.set(a.pos[0] + dx * d - dz * side, isMobile ? 2.8 : 2.5, a.pos[2] + dz * d + dx * side);
      goalLook.current.set(a.pos[0], 1.4, a.pos[2]);
    }
    const k = Math.min(1, dt * 2.2);
    camera.position.lerp(goalPos.current, k);
    look.current.lerp(goalLook.current, k);
    camera.lookAt(look.current);
  });
  return null;
}

/* ------------------------------------------------------------------ */
/*  WAIT-TIME GAME                                                      */
/* ------------------------------------------------------------------ */
function CatchGame({ running }) {
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [items, setItems] = useState([]);
  const idRef = useRef(0);

  useEffect(() => {
    if (!running) {
      setItems([]);
      return;
    }
    setScore(0);
    const spawn = setInterval(() => {
      const id = ++idRef.current;
      const gold = Math.random() < 0.12;
      const e = gold ? "🌟" : ["☕", "🐦", "📡", "💡"][Math.floor(Math.random() * 4)];
      setItems((list) => [...list.slice(-7), { id, x: 6 + Math.random() * 80, y: 6 + Math.random() * 65, e, pts: gold ? 5 : 1 }]);
      setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 1700);
    }, 650);
    return () => clearInterval(spawn);
  }, [running]);

  useEffect(() => {
    setBest((b) => Math.max(b, score));
  }, [score]);

  const hit = (it) => {
    setScore((s) => s + it.pts);
    setItems((list) => list.filter((i) => i.id !== it.id));
  };

  return (
    <div className="cb-game">
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700 }}>
        <span>{running ? "⏳ While they debate: catch 'em!" : "🎮 Wait-time game"}</span>
        <span style={{ color: "#ffd93d" }}>
          {score} · best {best}
        </span>
      </div>
      <div className="cb-arena">
        {!running && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#8a84c4", fontSize: 12, textAlign: "center", padding: 10 }}>
            Starts when you pitch an idea.
            <br />
            🌟 = 5 points
          </div>
        )}
        {items.map((it) => (
          <button key={it.id} className="cb-target" style={{ left: it.x + "%", top: it.y + "%" }} onMouseDown={() => hit(it)}>
            {it.e}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  REPORT CARD, RADAR, SETTINGS, HISTORY                               */
/* ------------------------------------------------------------------ */
function useCountUp(target) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      n++;
      setV(Math.min(n, target));
      if (n >= target) clearInterval(t);
    }, 110);
    return () => clearInterval(t);
  }, [target]);
  return v;
}

const clamp10 = (v) => Math.max(0, Math.min(10, Number(v) || 0));

function Radar({ series }) {
  const size = 240;
  const c = size / 2;
  const rad = 78;
  const pt = (i, v) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;
    return [c + Math.cos(ang) * rad * (v / 10), c + Math.sin(ang) * rad * (v / 10)];
  };
  return (
    <svg viewBox={`0 0 ${size} ${size}`} style={{ width: "100%", maxWidth: 260, display: "block", margin: "8px auto" }}>
      {[2, 4, 6, 8, 10].map((l) => (
        <polygon key={l} points={AXES.map((_, i) => pt(i, l).join(",")).join(" ")} fill="none" stroke="#2d2570" />
      ))}
      {AXES.map(([k, label], i) => {
        const [x, y] = pt(i, 10);
        const [lx, ly] = pt(i, 12.8);
        return (
          <g key={k}>
            <line x1={c} y1={c} x2={x} y2={y} stroke="#2d2570" />
            <text x={lx} y={ly} fill="#b6b0e8" fontSize="10" textAnchor="middle" dominantBaseline="middle">
              {label}
            </text>
          </g>
        );
      })}
      {series.map((s, si) => (
        <polygon
          key={si}
          points={AXES.map(([k], i) => pt(i, clamp10(s.scores?.[k])).join(",")).join(" ")}
          fill={s.color + "44"}
          stroke={s.color}
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

function exportPdf(r, pitch) {
  const esc = (s) => String(s).replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]));
  const li = (a) => (a || []).map((x) => `<li>${esc(x)}</li>`).join("");
  const sc = AXES.map(([k, label]) => `${label}: ${r.scores?.[k] ?? "-"}/10`).join(" &nbsp;|&nbsp; ");
  const w = window.open("", "_blank");
  if (!w) {
    alert("Please allow pop-ups for this page, then click again.");
    return;
  }
  w.document.write(`<html><head><title>Chaos Boardroom Report</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:30px auto;color:#222;line-height:1.5}
h1{margin:0}.s{font-size:54px;font-weight:900;color:#d97706}.m{color:#666}h3{margin-bottom:4px}</style></head><body>
<h1>🏢 Chaos Boardroom Report</h1><div class="m">Idea: ${esc(pitch)}</div>
<div class="s">${esc(r.score)}/10</div><p><b>${esc(r.verdict)}</b></p>
<p class="m">${sc}</p>
<h3>Risks</h3><ul>${li(r.risks)}</ul>
<h3>Recommended stack</h3><ul>${li(r.stack)}</ul>
<h3>MVP plan</h3><ul>${li(r.mvp_plan)}</ul>
<p class="m">Generated by Chaos Boardroom. This is AI opinion, not market validation.</p>
</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
}

function Report({ r, pitch, open = true, setOpen }) {
  const score = useCountUp(Number(r.score) || 0);
  const [copied, setCopied] = useState(false);
  const copy = () => {
    const txt = [
      `Chaos Boardroom report: ${pitch}`,
      `Score: ${r.score}/10`,
      `Verdict: ${r.verdict}`,
      `Risks:\n- ${(r.risks || []).join("\n- ")}`,
      `Stack: ${(r.stack || []).join(", ")}`,
      `MVP plan:\n- ${(r.mvp_plan || []).join("\n- ")}`,
    ].join("\n\n");
    navigator.clipboard?.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className={"cb-report" + (open ? "" : " closed")}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 60, fontWeight: 900, color: "#ffd93d", lineHeight: 1 }}>{score}/10</div>
        <button className="cb-btn cb-toggle" onClick={() => setOpen?.(!open)}>{open ? "⌄ Hide" : "⌃ Show"}</button>
      </div>
      <div style={{ margin: "6px 0 4px" }}>{r.verdict}</div>
      {r.scores && <Radar series={[{ scores: r.scores, color: "#ffd93d" }]} />}
      <b>⚠️ Risks</b>
      <ul style={{ paddingLeft: 18 }}>{r.risks?.map((x, i) => <li key={i}>{x}</li>)}</ul>
      <b>🛠️ Stack</b>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "6px 0 12px" }}>
        {r.stack?.map((x, i) => (
          <span key={i} style={{ background: "#2d2570", borderRadius: 12, padding: "3px 10px" }}>{x}</span>
        ))}
      </div>
      <b>📅 MVP plan</b>
      <ul style={{ paddingLeft: 18 }}>{r.mvp_plan?.map((x, i) => <li key={i}>{x}</li>)}</ul>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="cb-btn" onClick={copy}>{copied ? "✅ Copied!" : "📋 Copy"}</button>
        <button className="cb-btn" onClick={() => exportPdf(r, pitch)}>📄 Save as PDF</button>
      </div>
    </div>
  );
}

function SettingRow({ label, hint, children }) {
  return (
    <div className="cb-row">
      <div>
        <div style={{ fontWeight: 700 }}>{label}</div>
        {hint && <div style={{ fontSize: 12, color: "#a9a3d6" }}>{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function SettingsModal({ s, set, onClose, onPreview }) {
  return (
    <div className="cb-modal-bg" onMouseDown={onClose}>
      <div className="cb-modal" onMouseDown={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>⚙️ Settings</h3>
          <button className="cb-btn" onClick={onClose}>Close ✕</button>
        </div>
        <SettingRow label="Use case" hint="Changes how the agents think and what the plan looks like">
          <select className="cb-select" value={s.useCase} onChange={(e) => set("useCase", e.target.value)}>
            {MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </SettingRow>
        <SettingRow label="Language" hint="How the characters speak">
          <select className="cb-select" value={s.lang} onChange={(e) => set("lang", e.target.value)}>
            <option value="hinglish">Hinglish</option>
            <option value="english">English</option>
          </select>
        </SettingRow>
        <SettingRow label={`Harshness: ${TONE_LABELS[s.harsh]}`} hint="Affects Chai-Cup Uncle and the Judge">
          <input type="range" min="1" max="5" value={s.harsh} onChange={(e) => set("harsh", Number(e.target.value))} />
        </SettingRow>
        <SettingRow label="Sound effects" hint="Ding, gavel bang, win jingle">
          <button className={"cb-btn" + (s.sound ? " on" : "")} onClick={() => set("sound", !s.sound)}>{s.sound ? "On" : "Off"}</button>
        </SettingRow>
        <SettingRow label="Character voices" hint="Uses your browser's built-in voices, so quality depends on your device. Chrome or Edge usually sound best.">
          <div style={{ display: "flex", gap: 6 }}>
            <button className="cb-btn" onClick={onPreview}>▶ Preview</button>
            <button className={"cb-btn" + (s.voice ? " on" : "")} onClick={() => set("voice", !s.voice)}>{s.voice ? "On" : "Off"}</button>
          </div>
        </SettingRow>
      </div>
    </div>
  );
}

function HistoryModal({ onClose, onLoad }) {
  const [items, setItems] = useState(null);
  const [picked, setPicked] = useState([]);
  const [cmp, setCmp] = useState(null);
  const [err, setErr] = useState("");

  const load = async () => {
    try {
      const r = await fetch(HIST, { headers: hdr() });
      setItems(await r.json());
    } catch (e) {
      setErr("Could not load history. Is the backend running? (" + e.message + ")");
    }
  };
  useEffect(() => {
    load();
  }, []);

  const open = async (id) => {
    const r = await fetch(`${HIST}/${id}`, { headers: hdr() });
    onLoad(await r.json());
  };
  const del = async (id) => {
    await fetch(`${HIST}/${id}`, { method: "DELETE", headers: hdr() });
    setPicked((p) => p.filter((x) => x !== id));
    setCmp(null);
    load();
  };
  const toggle = (id) => {
    setCmp(null);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id]));
  };
  const compare = async () => {
    const rs = await Promise.all(picked.map(async (id) => (await fetch(`${HIST}/${id}`, { headers: hdr() })).json()));
    setCmp(rs);
  };
  const colors = ["#ffd93d", "#6bcbff"];

  return (
    <div className="cb-modal-bg" onMouseDown={onClose}>
      <div className="cb-modal" onMouseDown={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>📜 Past boardrooms</h3>
          <button className="cb-btn" onClick={onClose}>Close ✕</button>
        </div>
        {err && <p style={{ color: "#ff8a8a" }}>{err}</p>}
        {items && items.length === 0 && <p style={{ color: "#a9a3d6" }}>Nothing saved yet. Pitch an idea and it shows up here.</p>}
        {items && items.length > 0 && (
          <p style={{ fontSize: 12, color: "#a9a3d6" }}>Tick two ideas to compare them side by side.</p>
        )}
        {items?.map((it) => (
          <div className="cb-row" key={it.id}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", flex: 1, minWidth: 0, cursor: "pointer" }}>
              <input type="checkbox" checked={picked.includes(it.id)} onChange={() => toggle(it.id)} />
              <span style={{ color: "#ffd93d", fontWeight: 800 }}>{it.score}/10</span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.idea}</span>
            </label>
            <span style={{ fontSize: 11, color: "#a9a3d6" }}>{it.mode}</span>
            <button className="cb-btn" onClick={() => open(it.id)}>Open</button>
            <button className="cb-btn" onClick={() => del(it.id)}>🗑️</button>
          </div>
        ))}
        {picked.length === 2 && !cmp && (
          <button className="cb-btn on" style={{ marginTop: 12 }} onClick={compare}>⚔️ Compare these two</button>
        )}
        {cmp && (
          <div style={{ marginTop: 14 }}>
            <Radar series={cmp.map((d, i) => ({ scores: d.report.scores, color: colors[i] }))} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {cmp.map((d, i) => (
                <div key={d.id} style={{ border: `2px solid ${colors[i]}`, borderRadius: 12, padding: 10 }}>
                  <div style={{ fontSize: 30, fontWeight: 900, color: colors[i] }}>{d.report.score}/10</div>
                  <b>{d.idea}</b>
                  <div style={{ fontSize: 12, margin: "6px 0", color: "#cfc9ff" }}>{d.report.verdict}</div>
                  <div style={{ fontSize: 12 }}>🛠️ {d.report.stack?.join(", ")}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  MAIN APP                                                            */
/* ------------------------------------------------------------------ */
export default function App() {
  const [idea, setIdea] = useState("");
  const [pitch, setPitch] = useState("");
  const [running, setRunning] = useState(false);
  const [active, setActive] = useState(null);
  const [focus, setFocus] = useState(null);
  const [lastSpoken, setLastSpoken] = useState(null);
  const [texts, setTexts] = useState({});
  const [steps, setSteps] = useState({});
  const [report, setReport] = useState(null);
  const [slam, setSlam] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState("cinema");
  const [tipIdx, setTipIdx] = useState(0);
  const [modal, setModal] = useState(null);
  const [settings, setSettings] = useState(loadSettings);
  const fullRef = useRef({});
  const [reportOpen, setReportOpen] = useState(true);
  const isMobile = useIsMobile();

  useEffect(() => {
    document.title = "Chaos Boardroom | AI Idea Validator";
    window.speechSynthesis?.getVoices?.(); // some browsers load voices lazily
  }, []);
  useEffect(() => {
    if (report) setReportOpen(true);
  }, [report]);

  const previewVoices = () => {
    window.speechSynthesis?.cancel();
    const vm = assignVoices(window.speechSynthesis?.getVoices?.() || [], settings.lang);
    [
      ["visionary", "Chintu here. Big idea, boss!"],
      ["critic", "Hmm. And who will pay for this?"],
      ["builder", "Baba online. Build it in a weekend."],
      ["judge", "Order! The verdict is in."],
    ].forEach(([id, t]) => speak(t, id, settings.lang, vm));
  };

  const setS = (k, v) =>
    setSettings((s) => {
      const n = { ...s, [k]: v };
      try {
        localStorage.setItem("cb-settings", JSON.stringify(n));
      } catch {
        /* storage not available, ignore */
      }
      return n;
    });

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setTipIdx((i) => (i + 1) % TIPS.length), 4000);
    return () => clearInterval(t);
  }, [running]);

  const loadFromHistory = (d) => {
    setPitch(d.idea);
    setReport(d.report);
    setTexts({});
    setSteps({});
    setLastSpoken(null);
    setActive(null);
    setError("");
    setModal(null);
  };

  async function run(text) {
    const q = (typeof text === "string" ? text : idea).trim();
    if (!q || running) return;
    setIdea(q);
    if (settings.sound) audioCtx()?.resume?.();
    window.speechSynthesis?.cancel();
    const vm = assignVoices(window.speechSynthesis?.getVoices?.() || [], settings.lang);
    fullRef.current = {};
    setRunning(true);
    setPitch(q);
    setTexts({});
    setSteps({});
    setReport(null);
    setError("");
    setNotice("");
    setActive(null);
    setFocus(null);
    setLastSpoken(null);
    setSlam(false);
    let judgeText = "";
    let gotReport = false;

    const showReport = (rep) => {
      gotReport = true;
      setReport(rep);
      setFocus("judge");
      setSlam(true);
      if (settings.sound) {
        sfx.bang();
        setTimeout(sfx.win, 500);
      }
      if (settings.voice) speak(rep.verdict, "judge", settings.lang, vm);
      setTimeout(() => setSlam(false), 2800);
      setTimeout(() => setFocus(null), 5500);
    };

    try {
      const res = await fetch(API, {
        method: "POST",
        headers: hdr({ "Content-Type": "application/json" }),
        body: JSON.stringify({ idea: q, mode: settings.useCase, lang: settings.lang, harshness: settings.harsh }),
      });
      if (!res.ok) throw new Error("Server error " + res.status);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop();

        for (const p of parts) {
          if (!p.startsWith("data: ")) continue;
          const ev = JSON.parse(p.slice(6));

          if (ev.event === "start") {
            setActive(ev.agent);
            setFocus(ev.agent);
            setLastSpoken(ev.agent);
            if (settings.sound) sfx.ding();
            setSteps((s) => ({ ...s, [ev.agent]: { status: "think", t0: Date.now(), secs: 0 } }));
          }
          if (ev.event === "token") {
            setNotice("");
            fullRef.current[ev.agent] = (fullRef.current[ev.agent] || "") + ev.text;
            setTexts((t) => ({ ...t, [ev.agent]: (t[ev.agent] || "") + ev.text }));
            setSteps((s) => (s[ev.agent]?.status === "think" ? { ...s, [ev.agent]: { ...s[ev.agent], status: "talk" } } : s));
            if (ev.agent === "judge") judgeText += ev.text;
          }
          if (ev.event === "end") {
            setSteps((s) => ({
              ...s,
              [ev.agent]: { ...s[ev.agent], status: "done", secs: (Date.now() - (s[ev.agent]?.t0 || Date.now())) / 1000 },
            }));
            if (settings.voice && ev.agent !== "judge") speak(fullRef.current[ev.agent], ev.agent, settings.lang, vm);
          }
          if (ev.event === "status") setNotice(ev.message);
          if (ev.event === "report") showReport(ev.report);
          if (ev.event === "error") {
            setError(ev.message);
            setActive(null);
            setFocus(null);
          }
          if (ev.event === "done") {
            setActive(null);
            if (!gotReport) {
              try {
                const a = judgeText.indexOf("{");
                const b = judgeText.lastIndexOf("}");
                showReport(JSON.parse(judgeText.slice(a, b + 1)));
              } catch {
                setError("Judge did not return clean JSON. Try pitching again.");
                setFocus(null);
              }
            }
          }
        }
      }
    } catch (e) {
      setError("Could not reach the backend. Is uvicorn running? (" + e.message + ")");
      setFocus(null);
      setActive(null);
    }
    setRunning(false);
  }

  /* ---------- derived values ---------- */
  const spoken = (id) => (id === "judge" ? report?.verdict || "" : texts[id] || "");
  const status = (id) => {
    if (id === "idea") return pitch ? "done" : "wait";
    if (id === "report") return report ? "done" : steps.judge?.status === "done" ? "think" : "wait";
    return steps[id]?.status || "wait";
  };
  const sub = (id) => {
    const st = status(id);
    if (id === "idea") return pitch ? "submitted" : "waiting";
    if (id === "report") return st === "done" ? "ready ✨" : st === "think" ? "building…" : "—";
    if (st === "think") return "thinking…";
    if (st === "talk") return id === "judge" ? "writing verdict" : `speaking · ${wc(texts[id])}w`;
    if (st === "done") return `done · ${steps[id].secs.toFixed(1)}s`;
    return "waiting";
  };
  const nodes = [
    { id: "idea", emoji: "💡", label: "Idea", color: "#ff6b9d" },
    ...AGENTS.map((a) => ({ id: a.id, emoji: a.emoji, label: a.short, color: a.color })),
    { id: "report", emoji: "📄", label: "Report", color: "#4ade80" },
  ];
  const ctxWords = wc(pitch) + ["visionary", "critic", "builder"].reduce((n, id) => n + wc(texts[id]), 0);

  const current = AGENTS.find((a) => a.id === (active || lastSpoken));
  const curText = current ? spoken(current.id) : "";
  const curThinking = current && active === current.id && !curText;
  const accent = current ? current.color : "#4b3f9e";

  return (
    <div style={{ width: "100vw", height: "100dvh", position: "relative", overflow: "hidden", background: "#0b0820" }}>
      <style>{CSS}</style>

      <Canvas camera={{ position: isMobile ? [0, 8.5, 18] : [0, 5.2, 11], fov: isMobile ? 55 : 50 }} dpr={isMobile ? [1, 1.25] : [1, 1.75]}>
        <color attach="background" args={["#0b0820"]} />
        <fog attach="fog" args={["#0b0820", 16, 36]} />
        <ambientLight intensity={0.55} />
        <hemisphereLight args={["#8f86ff", "#1a1440", 0.6]} />
        <directionalLight position={[5, 10, 6]} intensity={0.9} />
        <Stars radius={70} depth={40} count={isMobile ? 1000 : 2500} factor={4} fade />
        <Sparkles count={isMobile ? 25 : 70} scale={[16, 5, 14]} size={3} speed={0.4} color="#b388ff" position={[0, 2.5, -1]} />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <circleGeometry args={[16, 64]} />
          <meshStandardMaterial color="#0a0720" roughness={0.85} />
        </mesh>
        <gridHelper args={[32, 32, "#4b3f9e", "#1d1748"]} position={[0, 0.01, 0]} />
        <ContactShadows position={[0, 0.02, 0]} opacity={0.6} scale={22} blur={2.5} far={4} />

        <Table pitch={pitch} />

        {AGENTS.map((a) => (
          <Seat
            key={a.id}
            a={a}
            active={active === a.id}
            talk={active === a.id}
            slam={a.id === "judge" && slam}
            text={spoken(a.id)}
            started={!!steps[a.id]}
            thinkingLabel={a.id === "judge" ? "deliberating" : "thinking"}
            hideBubble={mode === "pov" && active === a.id}
            compact={isMobile}
          />
        ))}

        {BEAMS.map((b) => {
          const st = steps[b.toId]?.status;
          const state = !st ? "idle" : st === "think" ? "travel" : "done";
          return <Beam key={b.key} from={b.from} to={b.to} color={b.color} state={state} />;
        })}

        <CameraRig focus={focus} mode={mode} isMobile={isMobile} />
        <OrbitControls enabled={mode === "free"} enablePan={false} minDistance={4} maxDistance={22} target={[0, 1, -1.5]} />
      </Canvas>

      {/* top bar */}
      <div style={{ position: "absolute", top: 12, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", padding: "0 12px", alignItems: "center" }}>
        <input
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && run()}
          placeholder="Pitch your idea to the boardroom..."
          style={{ padding: "11px 18px", width: "min(400px, 90%)", borderRadius: 30, border: "2px solid #4b3f9e", background: "#17123a", color: "white", fontSize: 16, outline: "none" }}
        />
        <button
          onClick={() => run()}
          disabled={running}
          style={{ padding: "11px 22px", borderRadius: 30, border: 0, background: "linear-gradient(90deg,#ff6b9d,#ff9a3d)", color: "white", fontWeight: 700, fontSize: 15, cursor: running ? "wait" : "pointer", opacity: running ? 0.6 : 1 }}
        >
          {running ? "Debating..." : "Pitch it! 🚀"}
        </button>
        <select className="cb-select cb-hide-m" value={settings.useCase} onChange={(e) => setS("useCase", e.target.value)} title="Use case">
          {MODES.map((m) => (
            <option key={m.id} value={m.id}>{m.label}</option>
          ))}
        </select>
        <button className="cb-btn" onClick={() => setModal("settings")} title="Settings">⚙️</button>
        <button className="cb-btn" onClick={() => setModal("history")} title="History">📜</button>
        {[["cinema", "🎬 Cinema"], ["pov", "🧑 POV"], ["free", "🕹️ Free"]].map(([m, label]) => (
          <button key={m} className={"cb-btn" + (mode === m ? " on" : "")} onClick={() => setMode(m)}>
            <span>{label.split(" ")[0]}</span>
            <span className="cb-hide-m"> {label.split(" ").slice(1).join(" ")}</span>
          </button>
        ))}
      </div>

      {/* chain stepper */}
      <div style={{ position: "absolute", top: 62, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "0 8px", overflowX: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          {nodes.map((n, i) => {
            const st = status(n.id);
            const live = st === "think" || st === "talk";
            return (
              <div key={n.id} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <div
                  className={"cb-step" + (live ? " live" : "")}
                  style={{ "--c": n.color, borderColor: st === "wait" ? "#2d2570" : n.color, opacity: st === "wait" ? 0.55 : 1 }}
                >
                  <div style={{ fontSize: 20 }}>{st === "done" && n.id !== "idea" ? "✅" : n.emoji}</div>
                  <div className="cb-lab" style={{ fontSize: 12, fontWeight: 700 }}>{n.label}</div>
                  <div className="cb-sub2" style={{ fontSize: 10, color: "#b6b0e8" }}>{sub(n.id)}</div>
                </div>
                {i < nodes.length - 1 && (
                  <span style={{ color: status(nodes[i + 1].id) === "wait" ? "#3a3290" : n.color, fontSize: 18 }}>➜</span>
                )}
              </div>
            );
          })}
        </div>
        {(running || report) && (
          <div className="cb-ctx" style={{ fontSize: 11, color: "#a9a3d6", fontFamily: "system-ui" }}>
            🧠 Context passed down the chain: <b style={{ color: "#fff" }}>{ctxWords} words</b> (each agent reads everything said before)
          </div>
        )}
      </div>

      <CatchGame running={running} />
      {report && <Report r={report} pitch={pitch} open={reportOpen} setOpen={setReportOpen} />}

      {error && (
        <div style={{ position: "absolute", bottom: 130, left: 20, right: 20, color: "#ff8a8a", fontFamily: "system-ui", textAlign: "center", fontSize: 14 }}>
          {error}
        </div>
      )}

      {notice && (
        <div style={{ position: "absolute", bottom: 130, left: 20, right: 20, color: "#ffd93d", fontFamily: "system-ui", textAlign: "center", fontSize: 14 }}>
          ⏳ {notice}
        </div>
      )}
      {modal === "settings" && <SettingsModal s={settings} set={setS} onClose={() => setModal(null)} onPreview={previewVoices} />}
      {modal === "history" && <HistoryModal onClose={() => setModal(null)} onLoad={loadFromHistory} />}

      {/* POV subtitle card */}
      <div className={"cb-sub" + (report ? (reportOpen ? " m-hide" : " m-up") : "")} style={{ borderColor: accent }}>
        {current ? (
          <>
            <div className="cb-avatar" style={{ borderColor: current.color, boxShadow: active ? `0 0 24px ${current.color}` : "none" }}>
              {current.emoji}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <b style={{ color: current.color }}>{current.name}</b>
                <span style={{ fontSize: 12, color: "#a9a3d6" }}>{current.role}</span>
                {mode === "pov" && active && (
                  <span style={{ fontSize: 10, background: "#ff6b9d", borderRadius: 8, padding: "1px 7px", fontWeight: 800 }}>👁 POV</span>
                )}
                {active === current.id && (
                  <span className="cb-bars">
                    {[0, 1, 2, 3].map((i) => (
                      <i key={i} style={{ background: current.color }} />
                    ))}
                  </span>
                )}
              </div>
              {curThinking ? (
                <div style={{ fontSize: 15, color: "#cfc9ff", marginTop: 4 }}>
                  {current.id === "judge" ? "Deliberating… writing the final verdict" : "Thinking…"} <span style={{ color: "#8a84c4" }}>· {TIPS[tipIdx]}</span>
                </div>
              ) : (
                <div style={{ fontSize: 17, lineHeight: 1.4, marginTop: 4 }}>
                  “{curText}”
                  {active === current.id && <span className="cb-cursor" style={{ background: "#fff" }} />}
                </div>
              )}
            </div>
          </>
        ) : (
          <div style={{ width: "100%", textAlign: "center", color: "#cfc9ff", fontSize: 15 }}>
            🏢 The boardroom is empty. Pitch an idea, or try one:
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", marginTop: 8 }}>
              {EXAMPLES[settings.useCase].map((x) => (
                <button key={x} className="cb-chip" onClick={() => run(x)}>{x}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
