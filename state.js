// ── PERSISTENCE ───────────────────────────────────────────────────────────
const STORAGE_KEY = "shortcut-trainer-stats";

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

function saveStats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      categories: S.stats,
      currentStreak: S.streak,
      bestStreak: S.bestStreak,
      totalPracticed: S.totalPracticed,
      lastCategory: S.cat,
      lastMode: S.mode,
      lastGitSub: S.gitSub,
      theme: S.theme,
      soundEnabled: S.soundEnabled,
    }));
  } catch {}
}

function initStatsForCat(cat) {
  if (!S.stats[cat]) {
    S.stats[cat] = {
      quiz: { totalAttempts: 0, correct: 0, bestStreak: 0, bestPct: 0 },
      practice: { completed: 0, sessions: 0 },
    };
  }
}

// ── SOUND ─────────────────────────────────────────────────────────────────
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playTone(freq, duration, type = "sine") {
  if (!S.soundEnabled || !audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = 0.08;
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function soundCorrect() {
  if (!S.soundEnabled) return;
  initAudio();
  playTone(523, 0.12); // C5
  setTimeout(() => playTone(659, 0.15), 100); // E5
}

function soundWrong() {
  if (!S.soundEnabled) return;
  initAudio();
  playTone(150, 0.22, "square");
}

function soundStreak() {
  if (!S.soundEnabled) return;
  initAudio();
  playTone(523, 0.1);
  setTimeout(() => playTone(659, 0.1), 80);
  setTimeout(() => playTone(784, 0.18), 160);
}

// ── STATE ─────────────────────────────────────────────────────────────────
const saved = loadStats();

let S = {
  cat: saved?.lastCategory || "Daily Use",
  mode: saved?.lastMode || "practice",
  gitSub: saved?.lastGitSub || "All",
  theme: saved?.theme || (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"),
  soundEnabled: saved?.soundEnabled ?? false,
  sidebarOpen: false,

  // Stats
  stats: saved?.categories || {},
  streak: saved?.currentStreak || 0,
  bestStreak: saved?.bestStreak || 0,
  totalPracticed: saved?.totalPracticed || 0,

  // Quiz state
  shuffled: [], idx: 0, status: null,
  score: { c: 0, t: 0 }, seqBuf: [], seqTimer: null,
  textInput: "", showAnswer: false, hint: false, pressed: [],

  // Practice state
  practiceItems: [], practiceIdx: 0, practiceStatus: null,
  practiceSeqBuf: [], practiceSeqTimer: null, practiceTextInput: "",
  practicePressed: [], practiceAttempts: 0, practiceCompleted: 0, practiceShowAnswer: false,

  // Start screen
  started: false,
};

// ── HELPERS ───────────────────────────────────────────────────────────────
function shuffle(a) { return [...a].sort(() => Math.random() - 0.5); }

function getItems() {
  if (S.cat !== "Git (CMD)") return CATS[S.cat].filter(x => !x.block);
  if (S.gitSub === "All") return CATS["Git (CMD)"];
  const f = GIT_SUBS[S.gitSub];
  return CATS["Git (CMD)"].filter(x => f.some(p => x.v.startsWith(p)));
}

function getAllItems() {
  return CATS[S.cat];
}

function norm(k) {
  const m = {
    Control: "control", Shift: "shift", Alt: "alt", Meta: "meta", Enter: "enter",
    Escape: "escape", Tab: "tab", ArrowUp: "arrowup", ArrowDown: "arrowdown",
    ArrowLeft: "arrowleft", ArrowRight: "arrowright",
    PageUp: "pageup", PageDown: "pagedown", Home: "home", End: "end",
    " ": "space", F2: "f2", F4: "f4", F7: "f7", F9: "f9", F11: "f11", F12: "f12",
    "+": "=", "_": "-", "?": "/", ">": ".", "<": ",",
    "!": "1", "@": "2", "#": "3", "$": "4", "%": "5", "^": "6", "&": "7", "*": "8", "(": "9", ")": "0",
    ":": ";", "\"": "'", "{": "[", "}": "]", "|": "\\", "~": "`", "`": "`"
  };
  return m[k] ?? k.toLowerCase();
}

function startCat() {
  S.shuffled = shuffle(getItems());
  S.idx = 0; S.status = null; S.score = { c: 0, t: 0 };
  S.seqBuf = []; S.textInput = ""; S.showAnswer = false; S.hint = false; S.pressed = [];
  S.practiceItems = getItems();
  S.practiceIdx = 0; S.practiceStatus = null;
  S.practiceSeqBuf = []; S.practiceTextInput = "";
  S.practicePressed = []; S.practiceAttempts = 0; S.practiceCompleted = 0; S.practiceShowAnswer = false;
  initStatsForCat(S.cat);
  saveStats();
}

function applyTheme() {
  document.documentElement.classList.toggle("dark", S.theme === "dark");
  document.documentElement.classList.toggle("light", S.theme === "light");
}
