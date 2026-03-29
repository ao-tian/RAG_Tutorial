// RAG scrolly: 1D teaching axis, σ = drawn query width, k = neighbors in prompts.

const HERO_SCENES = [
  {
    q: "What is a system call?",
    a: "Grounded: a trap to kernel mode to request OS services — from your retrieved notes.",
  },
  {
    q: "How does virtual memory map pages?",
    a: "Grounded: the MMU translates virtual addresses using page tables — per your VM reading.",
  },
  {
    q: "How does retrieval augmented generation work?",
    a: "Grounded: retrieve passages, add them to the prompt, then generate — per your RAG summary.",
  },
];

const heroStageEl = document.getElementById("heroStage");
let heroAnimToken = 0;
let heroAnimTimer = null;
let heroSleepTimer = null;
let captionCharTimer = null;
let captionResolve = null;
let sleepResolve = null;

const HERO_CAPTIONS = {
  idle: "You ask a question…",
  embed: "We look through your notes…",
  retrieve: "We grab the bits that fit best…",
  answer: "We stitch them into an answer!",
};

function clearCaptionTimers() {
  if (captionCharTimer) {
    clearTimeout(captionCharTimer);
    captionCharTimer = null;
  }
  if (captionResolve) {
    const r = captionResolve;
    captionResolve = null;
    r();
  }
}

function stopHeroAnim() {
  heroAnimToken += 1;
  clearCaptionTimers();
  if (heroAnimTimer) {
    clearTimeout(heroAnimTimer);
    heroAnimTimer = null;
  }
  if (heroSleepTimer) {
    clearTimeout(heroSleepTimer);
    heroSleepTimer = null;
  }
  if (sleepResolve) {
    const r = sleepResolve;
    sleepResolve = null;
    r();
  }
  const cap = document.getElementById("heroMidCaption");
  if (cap) cap.textContent = "";
  const qEl = document.getElementById("heroQueryText");
  const aEl = document.getElementById("heroAnswerText");
  if (qEl) qEl.textContent = "";
  if (aEl) {
    aEl.textContent = "";
    aEl.classList.remove("hero-typed");
  }
}

function sleep(ms) {
  return new Promise((resolve) => {
    sleepResolve = resolve;
    heroSleepTimer = setTimeout(() => {
      heroSleepTimer = null;
      sleepResolve = null;
      resolve();
    }, ms);
  });
}

function typeCaption(text, myRun) {
  return new Promise((resolve) => {
    const cap = document.getElementById("heroMidCaption");
    if (!cap) {
      resolve();
      return;
    }
    captionResolve = resolve;
    cap.textContent = "";
    let i = 0;
    const msPerChar = 22;
    function step() {
      if (myRun !== heroAnimToken) {
        captionResolve = null;
        resolve();
        return;
      }
      if (i <= text.length) {
        cap.textContent = text.slice(0, i);
        i += 1;
        captionCharTimer = setTimeout(step, msPerChar);
      } else {
        captionCharTimer = setTimeout(() => {
          captionCharTimer = null;
          captionResolve = null;
          resolve();
        }, 320);
      }
    }
    step();
  });
}

function setHeroPhase(phase) {
  if (heroStageEl) heroStageEl.dataset.phase = phase;
  if (state.step === "problem-c" && gRoot) drawViz();
}

function clearHeroAnswer() {
  const aEl = document.getElementById("heroAnswerText");
  if (!aEl) return;
  aEl.textContent = "";
  aEl.classList.remove("hero-typed");
}

function typeHeroLine(el, text, myRun, msPerChar = 38) {
  return new Promise((resolve) => {
    if (!el) {
      resolve();
      return;
    }
    el.textContent = "";
    let i = 0;
    function step() {
      if (myRun !== heroAnimToken) {
        resolve();
        return;
      }
      if (i <= text.length) {
        el.textContent = text.slice(0, i);
        i += 1;
        setTimeout(step, msPerChar);
      } else {
        resolve();
      }
    }
    step();
  });
}

function pulseHeroTyped(el) {
  if (!el) return;
  el.classList.remove("hero-typed");
  void el.offsetWidth;
  el.classList.add("hero-typed");
}

function startHeroAnim() {
  stopHeroAnim();
  const myRun = heroAnimToken;

  requestAnimationFrame(() => {
    if (state.step !== "problem-c" || myRun !== heroAnimToken) return;

    (async () => {
      const qEl = document.getElementById("heroQueryText");
      const aEl = document.getElementById("heroAnswerText");
      let sceneIdx = 0;
      while (myRun === heroAnimToken && state.step === "problem-c") {
        const scene = HERO_SCENES[sceneIdx % HERO_SCENES.length];

        clearHeroAnswer();
        await typeHeroLine(qEl, scene.q, myRun, 38);
        if (myRun !== heroAnimToken || state.step !== "problem-c") return;

        setHeroPhase("idle");
        await typeCaption(HERO_CAPTIONS.idle, myRun);
        if (myRun !== heroAnimToken || state.step !== "problem-c") return;
        await sleep(420);

        setHeroPhase("embed");
        await typeCaption(HERO_CAPTIONS.embed, myRun);
        if (myRun !== heroAnimToken || state.step !== "problem-c") return;
        await sleep(450);

        setHeroPhase("retrieve");
        await typeCaption(HERO_CAPTIONS.retrieve, myRun);
        if (myRun !== heroAnimToken || state.step !== "problem-c") return;
        await sleep(450);

        setHeroPhase("answer");
        await typeCaption(HERO_CAPTIONS.answer, myRun);
        if (myRun !== heroAnimToken || state.step !== "problem-c") return;
        await sleep(240);

        await typeHeroLine(aEl, scene.a, myRun, 38);
        if (myRun !== heroAnimToken || state.step !== "problem-c") return;
        pulseHeroTyped(aEl);
        await sleep(3400);

        sceneIdx += 1;
      }
    })();
  });
}

const THEME_SNIPPETS = {
  kernel: [
    "OS notes — The scheduler assigns runnable threads to CPU cores.",
    "Kernel sheet — Timer interrupts can preempt a running thread.",
    "Lecture — System calls transition from user mode to kernel mode.",
    "man 2 syscall — Programs request kernel services for I/O and memory.",
  ],
  proc: [
    "Process table — Each process has a PID, address space, and file descriptors.",
    "POSIX — fork() creates a child; exec() replaces the program image.",
    "Debug — ps lists processes; signals deliver asynchronous notifications.",
  ],
  io: [
    "I/O path — Block devices queue requests; completion raises interrupts.",
    "Async I/O — The driver may return EAGAIN until the buffer is ready.",
    "Network — Packets ascend from the NIC driver toward sockets.",
    "RAG note — Embeddings map text chunks to vectors for similarity search.",
  ],
};

const CLUSTER_ORDER = ["kernel", "proc", "io"];
const CLUSTER_CENTER = { kernel: 0.2, proc: 0.48, io: 0.76 };

const VIZ = {
  corpus: "#38bdf8",
  corpusFill: "rgba(56, 189, 248, 0.08)",
  queryKernel: "#fb923c",
  axis: "rgba(148, 163, 184, 0.22)",
  axisStrong: "rgba(226, 232, 240, 0.42)",
  queryLine: "rgba(251, 146, 60, 0.9)",
  handleFill: "rgba(251, 146, 60, 0.25)",
  handleStroke: "#fb923c",
  dotMuted: "rgba(148, 163, 184, 0.38)",
  dotPick: "#fef9c3",
  bgPanel: "rgba(0, 0, 0, 0.2)",
  ghostQuery: "rgba(56, 189, 248, 0.2)",
};

const VECTOR_WAVE1 = ["retrieve", "OS", "notes", "kernel", "prompt", "memory", "ground", "weights"];
const VECTOR_WAVE2 = ["chunk", "embed", "index", "vector", "search", "nearest", "passage", "context"];

let ingestSeq = 0;
let vectorSeq = 0;
let animFrameId = null;

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(x, mu, sigma) {
  if (sigma < 1e-9) sigma = 1e-9;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z);
}

function questionToEmbedding01(text) {
  const s = String(text).trim().toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function makeChunks(seed = 42, n = 90) {
  const rand = mulberry32(seed);
  const chunks = [];
  for (let i = 0; i < n; i++) {
    const ci = Math.floor(rand() * CLUSTER_ORDER.length);
    const theme = CLUSTER_ORDER[ci];
    const center = CLUSTER_CENTER[theme];
    const pool = THEME_SNIPPETS[theme];
    const x = Math.min(0.98, Math.max(0.02, center + (rand() - 0.5) * 0.24));
    chunks.push({ id: i, x, label: pool[i % pool.length], theme });
  }
  chunks.sort((a, b) => a.x - b.x);
  return chunks;
}

function getChunkSampleCharCount() {
  const el = document.getElementById("chunkSample");
  const raw = el?.textContent?.replace(/\s+/g, " ").trim() || "";
  return Math.max(240, raw.length);
}

function effectiveChunkCount() {
  const el = document.getElementById("chunkSizeSlider");
  const size = Math.max(12, Number(el?.value) || 72);
  const corpusChars = getChunkSampleCharCount();
  const scaled = Math.floor((corpusChars * 6.15) / size);
  return Math.min(168, Math.max(14, scaled));
}

function chunkLayoutSeed(sliderVal, n) {
  return ((Math.round(sliderVal) * 7919 + n * 104729 + 42) >>> 0) || 42;
}

let lastChunkSyncKey = "";
let vizChunks = [];
let ragDataset = null;
let ragCorpusPool = [];

function subsampleCorpusDeterministic(all, seed, want) {
  if (!all?.length) return [];
  const n = Math.min(want, all.length);
  const rnd = mulberry32(seed >>> 0);
  const scored = all.map((c) => ({ c, k: rnd() }));
  scored.sort((a, b) => a.k - b.k);
  return scored.slice(0, n).map((s) => s.c).sort((a, b) => a.x - b.x);
}

function syncVizChunksFromSlider() {
  const el = document.getElementById("chunkSizeSlider");
  const v = el ? Number(el.value) : 72;
  const n = effectiveChunkCount();
  const key = `${state.activeCorpusId}|${v}|${n}`;
  if (key === lastChunkSyncKey && vizChunks.length) return;
  lastChunkSyncKey = key;
  if (ragCorpusPool.length) {
    vizChunks = subsampleCorpusDeterministic(ragCorpusPool, chunkLayoutSeed(v, n), n);
  } else {
    vizChunks = makeChunks(chunkLayoutSeed(v, n), n);
  }
}

function usesChunkSliderCorpus() {
  return (
    state.step === "chunk" ||
    state.step === "embed" ||
    state.step === "index" ||
    state.step === "retrieve" ||
    state.step === "augment" ||
    state.step === "generate" ||
    state.step === "toy" ||
    state.step === "final-notes" ||
    state.step === "viz3d"
  );
}

function getChunksForViz() {
  if (state.step === "ingest") {
    return state.ingested.map((d) => ({
      id: d.id,
      x: d.x,
      theme: d.theme,
      label: d.label,
      coarse: true,
      cy: d.cy,
    }));
  }
  if (state.step === "problem-a" || state.step === "problem-b" || state.step === "problem-c") {
    return state.vectorDots.map((d) => ({
      id: d.id,
      x: d.x,
      theme: d.theme,
      label: d.label,
      intro: true,
      cy: d.cy,
    }));
  }
  syncVizChunksFromSlider();
  return vizChunks;
}

function pickEmbedSpotlightChunks(chunks) {
  if (!chunks?.length) return [];
  const sorted = [...chunks].sort((a, b) => a.x - b.x);
  const want = 6;
  const k = Math.min(want, sorted.length);
  if (k <= 1) return sorted.slice(0, 1);
  const seen = new Set();
  const out = [];
  for (let i = 0; i < k; i++) {
    const idx = Math.round((i * (sorted.length - 1)) / Math.max(1, k - 1));
    const c = sorted[idx];
    if (!seen.has(c.id)) {
      seen.add(c.id);
      out.push(c);
    }
  }
  return out;
}

function vizPhaseWithQueryUI(label, dotScale = 1) {
  return {
    label,
    showAxis: true,
    showAxisGlow: false,
    showHeroPulse: false,
    showDots: true,
    showCorpusCurve: true,
    showCorpusArea: true,
    showQueryKernel: true,
    showQueryLine: true,
    showPipelineRibbon: false,
    showGhostQuery: false,
    dotScale,
  };
}

function getVizPhase() {
  const s = state.step;
  const phases = {
    hero: {
      label: "The embedding line — your tour will build on this axis",
      showAxis: true,
      showAxisGlow: true,
      showHeroPulse: false,
      showDots: false,
      showCorpusCurve: false,
      showCorpusArea: false,
      showQueryKernel: false,
      showQueryLine: false,
      showPipelineRibbon: false,
      showGhostQuery: false,
      dotScale: 1,
    },
    "problem-a": {
      label: "Words become points — simplified “embedding” on one axis",
      showAxis: true,
      showAxisGlow: true,
      showHeroPulse: false,
      showDots: true,
      showCorpusCurve: false,
      showCorpusArea: false,
      showQueryKernel: false,
      showQueryLine: false,
      showPipelineRibbon: false,
      showGhostQuery: false,
      dotScale: 1.15,
    },
    "problem-b": {
      label: "More tokens → more retrievable positions",
      showAxis: true,
      showAxisGlow: true,
      showHeroPulse: false,
      showDots: true,
      showCorpusCurve: false,
      showCorpusArea: false,
      showQueryKernel: false,
      showQueryLine: false,
      showPipelineRibbon: false,
      showGhostQuery: false,
      dotScale: 1.1,
    },
    "problem-c": {
      label: "Ground answers in your notes — not only weights",
      showAxis: true,
      showAxisGlow: true,
      showHeroPulse: false,
      showDots: true,
      showCorpusCurve: true,
      showCorpusArea: true,
      showQueryKernel: false,
      showQueryLine: false,
      showPipelineRibbon: false,
      showGhostQuery: true,
      dotScale: 1,
    },
    idea: {
      label: "",
      showAxis: true,
      showAxisGlow: true,
      showHeroPulse: false,
      showDots: false,
      showCorpusCurve: false,
      showCorpusArea: false,
      showQueryKernel: false,
      showQueryLine: false,
      showPipelineRibbon: false,
      showGhostQuery: false,
      dotScale: 1,
    },
    ingest: {
      label: "Ingest — each source → burst of passage-dots; real chunking is next",
      showAxis: true,
      showAxisGlow: false,
      showHeroPulse: false,
      showDots: true,
      showCorpusCurve: false,
      showCorpusArea: false,
      showQueryKernel: false,
      showQueryLine: false,
      showPipelineRibbon: false,
      showGhostQuery: false,
      dotScale: 1.45,
    },
    chunk: {
      label: "Chunk — smaller target size → more dots; the teal curve can look bumpier (still a smooth blend)",
      showAxis: true,
      showAxisGlow: false,
      showHeroPulse: false,
      showDots: true,
      showCorpusCurve: true,
      showCorpusArea: true,
      showQueryKernel: false,
      showQueryLine: false,
      showPipelineRibbon: false,
      showGhostQuery: false,
      dotScale: 1,
    },
    embed: {
      label: "Embed — sample chunks as dots; hover for a demo vector (compute below → graph pulses)",
      showAxis: true,
      showAxisGlow: false,
      showHeroPulse: false,
      showDots: true,
      showCorpusCurve: true,
      showCorpusArea: true,
      showQueryKernel: false,
      showQueryLine: false,
      showPipelineRibbon: false,
      showGhostQuery: false,
      dotScale: 1.12,
    },
    index: {
      label: "Index — vectors are organized for fast nearest-neighbor lookup",
      showAxis: true,
      showAxisGlow: false,
      showHeroPulse: false,
      showDots: true,
      showCorpusCurve: true,
      showCorpusArea: true,
      showQueryKernel: false,
      showQueryLine: false,
      showPipelineRibbon: false,
      showGhostQuery: false,
      dotScale: 1,
    },
    retrieve: vizPhaseWithQueryUI("Retrieve — nearest chunks by distance"),
    augment: vizPhaseWithQueryUI("Augment — passages + question → prompt"),
    generate: vizPhaseWithQueryUI("Generate — model reads the augmented prompt"),
    toy: vizPhaseWithQueryUI(
      "Playground — full RAG-style knobs: query, σ, k, chunks, corpus, window, rank, bell height"
    ),
    "final-notes": vizPhaseWithQueryUI("Playground — scroll up to adjust; limits in this panel"),
    viz3d: vizPhaseWithQueryUI("Embedding space is high-D—this view is a tiny 3D metaphor next to the 1D lesson"),
  };
  return phases[s] || phases.hero;
}

const vizLayer = document.getElementById("vizLayer");

const mainSvg = d3.select("#mainSvg");
const llmText = document.getElementById("llmText");
const querySlider = document.getElementById("querySlider");
const bwSlider = document.getElementById("bwSlider");
const kSlider = document.getElementById("kSlider");
const bwValue = document.getElementById("bwValue");
const qValue = document.getElementById("qValue");
const queryInput = document.getElementById("queryInput");
const applyQuestion = document.getElementById("applyQuestion");

let state = {
  step: "hero",
  q: 0.5,
  bandwidth: 0.08,
  k: 4,
  ingested: [],
  ingestSeen: new Set(),
  vectorDots: [],
  lastLayout: null,
  vectorWave2Played: false,
  ideaPipelineStage: -1,
  ideaTwTimer: null,
  embedPulseUntil: 0,
  indexAbsorbed: false,
  indexFlyActive: false,
  queryBellLocked: false,
  embedComputeDone: false,
  corpusBwMult: 1,
  retrievalWindow: 0.06,
  retrievalMetricBlend: 0.35,
  playgroundPulseUntil: 0,
  bellDisplayGain: 1,
  activeCorpusId: "balanced",
};

let indexFlyToken = 0;

let width = 0;
let height = 0;
let margin = { top: 72, right: 48, bottom: 120, left: 420 };
let xScale;
let yDensity;
let yKernel;
let gRoot;

function marginLeftPx() {
  const sr = document.querySelector(".scroll-root");
  if (sr && width > 520) {
    const r = sr.getBoundingClientRect();
    const fromCol = r.right + 12;
    return Math.min(Math.max(fromCol, width * 0.34), width * 0.56);
  }
  return Math.min(Math.max(width * 0.4, 380), 540);
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  margin.left = marginLeftPx();
  mainSvg.attr("width", width).attr("height", height);
  if (gRoot) drawViz();
}

// Teal curve bandwidth: from main σ on intro/problem; from slider+density when using chunk corpus.
function corpusDensityBandwidth(chunks) {
  if (!usesChunkSliderCorpus() || !chunks?.length) {
    return state.bandwidth;
  }
  const n = chunks.length;
  const el = document.getElementById("chunkSizeSlider");
  const target = el ? Math.max(28, Number(el.value)) : 72;
  const hBase = 0.0065 + 0.12 / Math.pow(Math.max(n, 12) / 21, 0.92);
  const targetNorm = Math.min(2, Math.max(0.42, target / 72));
  const out = hBase * Math.pow(targetNorm, 0.38) * (state.corpusBwMult ?? 1);
  return Math.min(0.12, Math.max(0.0045, out));
}

function densityCurve(x, chunks) {
  const h = corpusDensityBandwidth(chunks);
  let s = 0;
  for (const ch of chunks) {
    s += gaussian(x, ch.x, h);
  }
  return s;
}

function kernelAtQuery(x) {
  return gaussian(x, state.q, state.bandwidth);
}

function retrievalRankScore(x, q) {
  const dx = Math.abs(x - q);
  const w = state.retrievalMetricBlend ?? 0;
  const linear = dx;
  const curved = dx * dx + 0.29 * dx * dx * dx;
  return (1 - w) * linear + w * curved;
}

function topK() {
  const chunks = getChunksForViz();
  const win = Math.max(0.02, Math.min(0.49, state.retrievalWindow ?? 0.06));
  const scored = chunks.map((ch) => {
    const dx = Math.abs(ch.x - state.q);
    return { ch, dx, score: retrievalRankScore(ch.x, state.q) };
  });
  const inBand = scored.filter((s) => s.dx <= win);
  const pool = inBand.length >= state.k ? inBand : scored;
  const sorted = [...pool].sort((a, b) => a.score - b.score);
  return sorted.slice(0, state.k).map((s) => s.ch);
}

function buildPaths(chunks) {
  const n = usesChunkSliderCorpus() ? 720 : 400;
  const xs = d3.range(n).map((i) => i / (n - 1));
  const dens = xs.map((x) => densityCurve(x, chunks));
  const kern = xs.map((x) => kernelAtQuery(x));
  const maxD = Math.max(...dens, 1e-6);
  const maxK = Math.max(...kern, 1e-6);
  const normD = dens.map((v) => v / maxD);
  const gain = Math.max(0.28, Math.min(1.22, state.bellDisplayGain ?? 1));
  const normK = kern.map((v) => (v / maxK) * 0.85 * gain);

  return { xs, normD, normK, dens, rawMaxD: maxD };
}

function normDAtX(x0, xs, normD) {
  if (!xs.length || !normD.length) return 0;
  if (x0 <= xs[0]) return normD[0];
  const last = xs.length - 1;
  if (x0 >= xs[last]) return normD[last];
  let i = 0;
  while (i < last && xs[i + 1] < x0) i += 1;
  const xa = xs[i];
  const xb = xs[i + 1];
  const t = (x0 - xa) / (xb - xa || 1e-9);
  return normD[i] + t * (normD[i + 1] - normD[i]);
}

function heroStoryPhaseToX(phase) {
  switch (phase) {
    case "idle":
      return 0.2;
    case "embed":
      return 0.38;
    case "retrieve":
      return 0.56;
    case "answer":
      return 0.74;
    default:
      return 0.34;
  }
}

function themeForIntroToken(token) {
  const t = String(token).toLowerCase();
  if (/kernel|syscall|sched|interrupt|cpu|mode|memory|ground|os|weights/.test(t)) return "kernel";
  if (/process|fork|pid|fd|prompt|passage|nearest|search/.test(t)) return "proc";
  if (/io|vector|chunk|embed|index|retrieve|context/.test(t)) return "io";
  return CLUSTER_ORDER[Math.floor(Math.abs(questionToEmbedding01(token)) * 10) % 3];
}

function scheduleVectorWave(waveNum) {
  const words = waveNum === 1 ? VECTOR_WAVE1 : VECTOR_WAVE2;
  const chartTop = state.lastLayout?.chartTop ?? window.innerHeight * 0.24;
  words.forEach((token, i) => {
    window.setTimeout(() => {
      if (!["problem-a", "problem-b", "problem-c"].includes(state.step)) return;
      const x = Math.min(0.97, Math.max(0.03, questionToEmbedding01(`${token}#${vectorSeq}`)));
      const theme = themeForIntroToken(token);
      const id = `v${vectorSeq++}`;
      state.vectorDots.push({
        id,
        x,
        label: token,
        theme,
        falling: true,
        cy: chartTop - 28,
      });
      ensureAnimLoop();
    }, i * 130);
  });
}

const INGEST_DROPS_PER_SOURCE = 11;

function addIngestDrop(file, themeHint) {
  if (state.ingestSeen.has(file)) return;
  state.ingestSeen.add(file);
  const t =
    themeHint && CLUSTER_CENTER[themeHint] !== undefined
      ? themeHint
      : CLUSTER_ORDER[Math.floor(Math.abs(questionToEmbedding01(file)) * 10) % 3];
  const center = CLUSTER_CENTER[t] ?? 0.5;
  const chartTop = state.lastLayout?.chartTop ?? window.innerHeight * 0.24;
  ingestSeq += 1;
  const batch = ingestSeq;
  for (let i = 0; i < INGEST_DROPS_PER_SOURCE; i++) {
    window.setTimeout(() => {
      if (state.step !== "ingest") return;
      const seed = (questionToEmbedding01(`${file}#${batch}#${i}`) * 1e7) >>> 0;
      const rand = mulberry32(seed);
      const spread = 0.26 + rand() * 0.12;
      const x = Math.min(0.97, Math.max(0.03, center + (rand() - 0.5) * spread));
      const lift = 18 + (i % 5) * 9 + rand() * 22;
      const wobble = (rand() - 0.5) * 14;
      state.ingested.push({
        id: `ing${batch}_${i}`,
        x,
        label: file,
        theme: t,
        falling: true,
        cy: chartTop - 26 - lift + wobble,
      });
      ensureAnimLoop();
    }, i * 42);
  }
}

function fallSpeedForId(id) {
  let h = 2166136261;
  const s = String(id);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 0.078 + (Math.abs(h) % 45) / 1200;
}

function stepFallingDots() {
  const ty = state.lastLayout?.dotY ?? height * 0.83;
  let changed = false;
  for (const d of state.ingested) {
    if (!d.falling) continue;
    if (d.cy >= ty - 0.8) {
      d.cy = ty;
      d.falling = false;
      changed = true;
    } else {
      const sp = fallSpeedForId(d.id);
      d.cy += (ty - d.cy) * sp + 1.88;
      changed = true;
    }
  }
  for (const d of state.vectorDots) {
    if (!d.falling) continue;
    if (d.cy >= ty - 0.8) {
      d.cy = ty;
      d.falling = false;
      changed = true;
    } else {
      d.cy += (ty - d.cy) * 0.11 + 2.2;
      changed = true;
    }
  }
  return changed;
}

function ensureAnimLoop() {
  if (animFrameId != null) return;
  function tick() {
    const changed = stepFallingDots();
    if (changed && gRoot) drawViz();
    const has =
      state.ingested.some((d) => d.falling) || state.vectorDots.some((d) => d.falling);
    if (has) {
      animFrameId = requestAnimationFrame(tick);
    } else {
      animFrameId = null;
    }
  }
  animFrameId = requestAnimationFrame(tick);
}

const PIPELINE_STAGES = [
  { key: "ingest", label: "Ingest", fill: "rgba(204, 251, 241, 0.94)", stroke: "#0d9488", text: "#115e59" },
  { key: "chunk", label: "Chunk", fill: "rgba(207, 250, 254, 0.94)", stroke: "#0891b2", text: "#155e75" },
  { key: "embed", label: "Embed", fill: "rgba(224, 231, 255, 0.96)", stroke: "#6366f1", text: "#3730a3" },
  { key: "index", label: "Index", fill: "rgba(254, 243, 199, 0.96)", stroke: "#ca8a04", text: "#854d0e" },
  { key: "retrieve", label: "Retrieve", fill: "rgba(255, 237, 213, 0.96)", stroke: "#ea580c", text: "#9a3412" },
  { key: "augment", label: "Augment", fill: "rgba(209, 250, 229, 0.96)", stroke: "#059669", text: "#065f46" },
  { key: "generate", label: "Generate", fill: "rgba(252, 231, 243, 0.96)", stroke: "#db2777", text: "#9d174d" },
];

const IDEA_INGEST_TEXT = [
  "Your course OS materials—PDFs, Markdown labs, HTML exports—arrive as raw files. ",
  "Nothing is searchable until ingestion: paths, MIME types, and text extraction run in a pipeline. ",
  "Lecture notes describe how system calls trap from user mode into kernel mode; labs walk through paging and address spaces. ",
  "Drivers and I/O paths explain blocking, interrupts, and completion. ",
  "Together, these sources become the corpus RAG will later retrieve from—grounded in your own notes instead of the model’s weights alone.",
].join("");

const IDEA_CHUNK_SOURCE = IDEA_INGEST_TEXT;

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function ideaSentenceParts(text) {
  const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  return parts.length ? parts : [text];
}

function ideaChunkColoredHTML(text) {
  const parts = ideaSentenceParts(text);
  const colors = ["idea-c-s0", "idea-c-s1", "idea-c-s2", "idea-c-s3", "idea-c-s4"];
  return parts
    .map((p, i) => `<span class="idea-sent ${colors[i % colors.length]}">${escapeHtml(p.trim())}</span>`)
    .join(" ");
}

function fakeVecCompact(seedText) {
  const vals = [];
  for (let i = 0; i < 4; i++) {
    const t = questionToEmbedding01(`${seedText}#${i}`);
    vals.push((Math.sin(t * 12.9898) * 0.92).toFixed(2));
  }
  return vals.join(" ");
}

function ideaWordEmbedHTML(text) {
  const tokens = text.split(/(\s+)/);
  let wordIdx = 0;
  return tokens
    .map((tok) => {
      if (!tok.trim()) return escapeHtml(tok);
      const nums = fakeVecCompact(tok);
      const delay = Math.min(wordIdx * 0.015, 0.75);
      wordIdx += 1;
      return `<span class="idea-vec-tok" style="animation-delay:${delay}s">${escapeHtml(nums)}</span>`;
    })
    .join("");
}

function ideaIndexedHTML(text) {
  const parts = ideaSentenceParts(text);
  const colors = ["idea-c-s0", "idea-c-s1", "idea-c-s2", "idea-c-s3", "idea-c-s4"];
  return parts
    .map((p, i) => {
      const slot = ((i * 17 + 13) % 97) + 1;
      return `<span class="idea-sent ${colors[i % colors.length]} idea-sent--slot">${escapeHtml(p.trim())}<sup class="idea-idx">${slot}</sup></span>`;
    })
    .join("");
}

function ideaRetrieveHTML(text) {
  const parts = ideaSentenceParts(text);
  const colors = ["idea-c-s0", "idea-c-s1", "idea-c-s2", "idea-c-s3", "idea-c-s4"];
  return parts
    .map((p, i) => {
      const pick = i < 3 ? " idea-sent--pick" : "";
      const col = colors[i % colors.length];
      return `<span class="idea-sent ${col}${pick}">${escapeHtml(p.trim())}</span>`;
    })
    .join(" ");
}

function clearIdeaPipelineTimers() {
  if (state.ideaTwTimer != null) {
    clearInterval(state.ideaTwTimer);
    state.ideaTwTimer = null;
  }
}

function ideaTabEnabled(stageIndex) {
  const s = state.ideaPipelineStage;
  if (s < 0) return stageIndex === 0;
  return stageIndex === s || stageIndex === s + 1;
}

function updateIdeaPipelineTabs() {
  const tabs = document.querySelectorAll(".idea-stage-tab");
  tabs.forEach((btn, i) => {
    const on = i === state.ideaPipelineStage;
    const enabled = ideaTabEnabled(i);
    btn.disabled = !enabled;
    btn.setAttribute("aria-selected", on ? "true" : "false");
    btn.classList.toggle("idea-stage-tab--active", on);
  });
}

function renderIdeaStageBody() {
  const body = document.getElementById("ideaStageBody");
  const hint = document.getElementById("ideaStageHint");
  const para = document.getElementById("ideaPipelinePara");
  const overlay = document.getElementById("ideaParaOverlay");
  const genLine = document.getElementById("ideaGenLine");
  if (!body || !hint || !para) return;

  clearIdeaPipelineTimers();
  hint.hidden = false;
  body.hidden = true;
  para.textContent = "";
  para.removeAttribute("style");
  if (overlay) overlay.innerHTML = "";
  if (overlay) overlay.setAttribute("aria-hidden", "true");
  if (genLine) {
    genLine.hidden = true;
    genLine.textContent = "";
  }

  const st = state.ideaPipelineStage;
  if (st < 0) return;

  hint.hidden = true;
  body.hidden = false;

  const full = IDEA_INGEST_TEXT;

  if (st === 0) {
    body.className = "idea-stage-body idea-stage-body--s0";
    let i = 0;
    state.ideaTwTimer = window.setInterval(() => {
      if (state.step !== "idea" || state.ideaPipelineStage !== 0) {
        clearIdeaPipelineTimers();
        return;
      }
      i += 14;
      para.textContent = full.slice(0, Math.min(i, full.length));
      if (i >= full.length) clearIdeaPipelineTimers();
    }, 7);
    return;
  }

  body.className = `idea-stage-body idea-stage-body--s${st}`;

  if (st === 1) {
    para.innerHTML = ideaChunkColoredHTML(full);
    return;
  }

  if (st === 2) {
    para.innerHTML = ideaWordEmbedHTML(full);
    return;
  }

  if (st === 3) {
    para.innerHTML = ideaIndexedHTML(full);
    return;
  }

  if (st === 4) {
    para.innerHTML = ideaRetrieveHTML(full);
    return;
  }

  if (st === 5) {
    para.innerHTML = ideaRetrieveHTML(full);
    if (overlay) {
      overlay.innerHTML = `<div class="idea-ov augment-ov">
        <div class="idea-ov-row"><span class="idea-ov-k">system</span> Answer using only the passages in context.</div>
        <div class="idea-ov-row"><span class="idea-ov-k">context</span> Top-3 chunks from index (nearest on this 1D axis).</div>
        <div class="idea-ov-row"><span class="idea-ov-k">user</span> What is a system call?</div>
      </div>`;
      overlay.setAttribute("aria-hidden", "false");
    }
    return;
  }

  if (st === 6) {
    para.innerHTML = ideaRetrieveHTML(full);
    if (overlay) {
      overlay.innerHTML = `<div class="idea-ov augment-ov idea-ov--dim">
        <div class="idea-ov-row"><span class="idea-ov-k">system</span> Answer using only the passages in context.</div>
        <div class="idea-ov-row"><span class="idea-ov-k">context</span> Top-3 chunks…</div>
        <div class="idea-ov-row"><span class="idea-ov-k">user</span> What is a system call?</div>
      </div>`;
      overlay.setAttribute("aria-hidden", "false");
    }
    if (genLine) {
      genLine.hidden = false;
      genLine.textContent =
        "Grounded: a system call is a controlled transition from user mode to kernel mode so the OS can run privileged code on your behalf—tied to the passages above, not invented from thin air.";
    }
  }
}

function selectIdeaStage(index) {
  if (!ideaTabEnabled(index)) return;
  if (index === state.ideaPipelineStage) {
    renderIdeaStageBody();
    return;
  }
  if (index !== state.ideaPipelineStage + 1 && state.ideaPipelineStage >= 0) return;
  state.ideaPipelineStage = index;
  updateIdeaPipelineTabs();
  renderIdeaStageBody();
}

function resetIdeaPipeline() {
  clearIdeaPipelineTimers();
  state.ideaPipelineStage = -1;
  const hint = document.getElementById("ideaStageHint");
  const body = document.getElementById("ideaStageBody");
  if (hint) {
    hint.hidden = false;
    hint.textContent = "Click on above stage to learn.";
  }
  if (body) {
    body.hidden = true;
    const para = document.getElementById("ideaPipelinePara");
    const overlay = document.getElementById("ideaParaOverlay");
    const genLine = document.getElementById("ideaGenLine");
    if (para) para.textContent = "";
    if (overlay) overlay.innerHTML = "";
    if (genLine) {
      genLine.hidden = true;
      genLine.textContent = "";
    }
  }
  updateIdeaPipelineTabs();
}

function syncIdeaStageHud() {
  const hud = document.getElementById("ideaStageHud");
  if (!hud) return;
  if (state.step === "idea") {
    hud.hidden = false;
    updateIdeaPipelineTabs();
    if (state.ideaPipelineStage < 0) {
      const hint = document.getElementById("ideaStageHint");
      const body = document.getElementById("ideaStageBody");
      const para = document.getElementById("ideaPipelinePara");
      const overlay = document.getElementById("ideaParaOverlay");
      const genLine = document.getElementById("ideaGenLine");
      if (hint) hint.hidden = false;
      if (body) body.hidden = true;
      if (para) para.textContent = "";
      if (overlay) overlay.innerHTML = "";
      if (genLine) {
        genLine.hidden = true;
        genLine.textContent = "";
      }
    } else {
      renderIdeaStageBody();
    }
  } else {
    hud.hidden = true;
    clearIdeaPipelineTimers();
  }
}

function initIdeaPipelineHud() {
  const tabsEl = document.getElementById("ideaStageTabs");
  const restart = document.getElementById("ideaPipelineRestart");
  if (!tabsEl || tabsEl.children.length > 0) return;

  PIPELINE_STAGES.forEach((st, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "idea-stage-tab";
    btn.id = `ideaTab-${st.key}`;
    btn.setAttribute("role", "tab");
    btn.setAttribute("data-stage-index", String(i));
    btn.textContent = st.label;
    btn.style.setProperty("--tab-fill", st.fill);
    btn.style.setProperty("--tab-stroke", st.stroke);
    btn.style.setProperty("--tab-color", st.text);
    btn.addEventListener("click", () => selectIdeaStage(i));
    tabsEl.appendChild(btn);
  });

  restart?.addEventListener("click", () => {
    resetIdeaPipeline();
  });

  updateIdeaPipelineTabs();
}

const INDEX_DB_VB_CX = 24;
const INDEX_DB_VB_CY = 28;
const INDEX_DB_SCALE = 1.22;
const INDEX_DB_CENTER_DX = 38;
const INDEX_DB_CENTER_DY = 34;
const INDEX_DB_LAND_SPREAD_FACTOR = 21;
const INDEX_ABSORB_STAGGER_MS = 44;
const INDEX_ABSORB_GROW_MS = 520;
const INDEX_ABSORB_FLY_MS = 1780;

function indexDbChartTransform() {
  const L = state.lastLayout;
  if (!L) return null;
  const s = INDEX_DB_SCALE;
  const cx = L.left + INDEX_DB_CENTER_DX;
  const cy = L.chartTop + INDEX_DB_CENTER_DY;
  return {
    cx,
    cy,
    s,
    tx: cx - INDEX_DB_VB_CX * s,
    ty: cy - INDEX_DB_VB_CY * s,
  };
}

function indexLandedDotPositions(n, cx, cy, spread) {
  if (n <= 0) return [];
  if (n === 1) return [{ x: cx, y: cy }];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const out = [];
  for (let i = 0; i < n; i++) {
    const idx = i + 0.5;
    const r = spread * Math.sqrt(idx / n);
    const theta = idx * golden;
    out.push({ x: cx + r * Math.cos(theta), y: cy + r * Math.sin(theta) });
  }
  return out;
}

function relayoutIndexLandedDots() {
  if (!gRoot || state.step !== "index" || !state.indexAbsorbed) return;
  const landed = gRoot.select(".index-landed-layer");
  if (landed.empty()) return;
  const tfm = indexDbChartTransform();
  if (!tfm) return;
  const circles = landed.selectAll("circle");
  const n = circles.size();
  if (!n) return;
  const spread = INDEX_DB_LAND_SPREAD_FACTOR * tfm.s;
  const pts = indexLandedDotPositions(n, tfm.cx, tfm.cy, spread);
  circles.each(function (_d, i) {
    const p = pts[i];
    if (!p) return;
    d3.select(this).attr("cx", p.x).attr("cy", p.y);
  });
}

function runIndexAbsorbAnimation() {
  if (!gRoot || state.step !== "index") return;
  if (state.indexAbsorbed || state.indexFlyActive) return;

  const tfm = indexDbChartTransform();
  if (!tfm) return;
  const spread = INDEX_DB_LAND_SPREAD_FACTOR * tfm.s;

  const nodes = gRoot.selectAll(".chunk-dot").nodes();
  const snapshots = nodes
    .map((node) => {
      const c = d3.select(node);
      return {
        cx: Number(c.attr("cx")),
        cy: Number(c.attr("cy")),
        r: Number(c.attr("r")),
        fill: c.attr("fill"),
        stroke: c.attr("stroke") || "none",
        sw: Number(c.attr("stroke-width") || 0),
      };
    })
    .filter((s) => Number.isFinite(s.cx) && Number.isFinite(s.cy) && Number.isFinite(s.r));

  if (!snapshots.length) {
    state.indexAbsorbed = true;
    drawViz();
    return;
  }

  const myToken = ++indexFlyToken;
  state.indexFlyActive = true;
  drawViz();

  gRoot.selectAll(".index-fly-layer").remove();
  gRoot.selectAll(".index-landed-layer").remove();
  const dest = indexLandedDotPositions(snapshots.length, tfm.cx, tfm.cy, spread);

  const flyG = gRoot.append("g").attr("class", "index-fly-layer").style("pointer-events", "none");
  flyG
    .selectAll("circle")
    .data(snapshots)
    .join("circle")
    .attr("cx", (d) => d.cx)
    .attr("cy", (d) => d.cy)
    .attr("r", (d) => d.r)
    .attr("fill", (d) => d.fill)
    .attr("stroke", (d) => d.stroke)
    .attr("stroke-width", (d) => (d.stroke && d.stroke !== "none" ? d.sw : 0))
    .attr("opacity", 1)
    .each(function (d, i) {
      const p = dest[i];
      if (!p) return;
      const r1 = Math.max(3, Math.min(7.2, d.r * 0.48));
      const rGrow = Math.max(d.r * 1.85, 10);
      const sw0 = d.stroke && d.stroke !== "none" ? d.sw : 0;
      const sw1 = sw0 > 0 ? Math.max(sw0 * 1.15, 1.85) : 0;
      d3.select(this)
        .transition()
        .delay(i * INDEX_ABSORB_STAGGER_MS)
        .duration(INDEX_ABSORB_GROW_MS)
        .ease(d3.easeQuadOut)
        .attr("r", rGrow)
        .attr("stroke-width", sw1)
        .transition()
        .duration(INDEX_ABSORB_FLY_MS)
        .ease(d3.easeCubicInOut)
        .attr("cx", p.x)
        .attr("cy", p.y)
        .attr("r", r1)
        .attr("stroke-width", sw0 > 0 ? Math.max(sw0, 1.1) : 0);
    });

  const n = snapshots.length;
  const lastEnd = (n - 1) * INDEX_ABSORB_STAGGER_MS + INDEX_ABSORB_GROW_MS + INDEX_ABSORB_FLY_MS;
  window.setTimeout(() => {
    if (myToken !== indexFlyToken) return;
    state.indexFlyActive = false;
    state.indexAbsorbed = true;
    gRoot.select(".index-fly-layer").attr("class", "index-landed-layer");
    const db = document.getElementById("indexDbIcon");
    if (db) {
      db.classList.add("index-db-icon--pulse");
      window.setTimeout(() => db.classList.remove("index-db-icon--pulse"), 700);
    }
    drawViz();
  }, lastEnd + 40);
}

function drawViz() {
  if (!gRoot) return;
  const chunksForCurve = getChunksForViz();
  const chunksForDots = state.step === "embed" ? pickEmbedSpotlightChunks(chunksForCurve) : chunksForCurve;
  const ph = { ...getVizPhase() };
  if (state.step === "chunk") {
    const sv = Number(document.getElementById("chunkSizeSlider")?.value) || 72;
    ph.label = `Chunk — ${chunksForCurve.length} demo chunks · target ${sv} chars (more dots → narrower bumps, more peaks; the teal curve is still a smooth blend)`;
  }
  const innerW = width - margin.left - margin.right;
  const chartTop = height * 0.24;
  const curveBot = height * 0.795;
  const dotY = height * 0.83;
  const chartPad = 6;

  xScale = d3.scaleLinear().domain([0, 1]).range([margin.left, margin.left + innerW]);
  yDensity = d3.scaleLinear().domain([0, 1]).range([curveBot, chartTop]);
  yKernel = d3.scaleLinear().domain([0, 1]).range([curveBot, chartTop]);

  state.lastLayout = { chartTop, curveBot, dotY, left: margin.left, innerW };

  const { xs, normD, normK } = buildPaths(chunksForCurve);

  const corpusCurve = usesChunkSliderCorpus() ? d3.curveLinear : d3.curveMonotoneX;

  const lineBlue = d3
    .line()
    .x((_, i) => xScale(xs[i]))
    .y((d) => yDensity(d))
    .curve(corpusCurve);

  const lineRed = d3
    .line()
    .x((_, i) => xScale(xs[i]))
    .y((d) => yKernel(d))
    .curve(d3.curveMonotoneX);

  const areaCorpus = d3
    .area()
    .x((_, i) => xScale(xs[i]))
    .y0(curveBot)
    .y1((d) => yDensity(d))
    .curve(corpusCurve);

  let selected;
  try {
    selected = new Set(topK().map((c) => c.id));
  } catch (_) {
    selected = new Set();
  }

  const now = Date.now();
  const embedPulse = state.step === "embed" && now < state.embedPulseUntil;
  const playgroundPulse = isInteractiveStep() && now < state.playgroundPulseUntil;

  const isHeroStoryStep = state.step === "problem-c";

  const curveOp = ph.showCorpusCurve ? 1 : 0;
  let areaOp = ph.showCorpusArea
    ? isHeroStoryStep
      ? 0.34
      : embedPulse
        ? 0.72
        : 0.6
    : 0;
  if (ph.showCorpusArea && playgroundPulse && !isHeroStoryStep && !embedPulse) {
    areaOp = Math.min(0.82, areaOp + 0.12);
  }
  const kernOp = ph.showQueryKernel ? (playgroundPulse ? 0.98 : 0.92) : 0;
  const qOp = ph.showQueryLine ? 1 : 0;
  const dotOp = ph.showDots ? 1 : 0;
  const indexDotsHidden =
    state.step === "index" && (state.indexAbsorbed || state.indexFlyActive);
  const dotOpacityShown = indexDotsHidden ? 0 : dotOp;
  const retWin = Math.max(0.02, Math.min(0.49, state.retrievalWindow ?? 0.06));
  const dimOutsideBand = isInteractiveStep() && usesChunkSliderCorpus() && ph.showDots;

  gRoot
    .select(".viz-bg")
    .attr("x", margin.left - chartPad)
    .attr("y", chartTop - 10)
    .attr("width", innerW + chartPad * 2)
    .attr("height", curveBot - chartTop + 82)
    .attr("opacity", 0.92);

  gRoot.select(".axis-glow").attr("x1", margin.left).attr("x2", margin.left + innerW).attr("y1", curveBot).attr("y2", curveBot).attr("opacity", ph.showAxisGlow ? 0.55 : 0.2);

  gRoot
    .select(".axis-line")
    .attr("x1", margin.left)
    .attr("x2", margin.left + innerW)
    .attr("y1", curveBot)
    .attr("y2", curveBot)
    .attr("opacity", ph.showAxis ? 1 : 0);

  const showFullAxes = ph.showCorpusCurve || ph.showQueryKernel;
  const showAxisGuides = ph.showAxis && (showFullAxes || ph.showDots);
  const xTickVals = [0, 0.25, 0.5, 0.75, 1];
  gRoot.select(".plot-axes").attr("opacity", showAxisGuides ? 1 : 0);
  gRoot
    .select(".y-axis-line")
    .attr("x1", margin.left)
    .attr("x2", margin.left)
    .attr("y1", chartTop)
    .attr("y2", curveBot)
    .attr("opacity", showFullAxes ? 1 : 0);
  gRoot
    .select(".axis-label-y")
    .attr("opacity", showFullAxes ? 1 : 0)
    .attr(
      "transform",
      `translate(${Math.max(52, margin.left - 62)},${(chartTop + curveBot) / 2}) rotate(-90)`
    )
    .attr("text-anchor", "middle")
    .attr("font-size", "15px")
    .attr("font-weight", "700")
    .text("Relative density (normalized)");
  const xTickJoin = gRoot
    .select(".x-tick-group")
    .selectAll("g.x-tick")
    .data(showAxisGuides ? xTickVals : [])
    .join("g")
    .attr("class", "x-tick");
  xTickJoin
    .selectAll("line")
    .data((d) => [d])
    .join("line")
    .attr("x1", (t) => xScale(t))
    .attr("x2", (t) => xScale(t))
    .attr("y1", curveBot)
    .attr("y2", curveBot + 6)
    .attr("stroke", VIZ.axisStrong)
    .attr("stroke-width", 1);
  xTickJoin
    .selectAll("text")
    .data((d) => [d])
    .join("text")
    .attr("x", (t) => xScale(t))
    .attr("y", curveBot + 34)
    .attr("text-anchor", "middle")
    .attr("fill", "rgba(226, 232, 240, 0.9)")
    .attr("font-size", "15px")
    .attr("font-weight", "600")
    .attr("font-family", "JetBrains Mono, ui-monospace, monospace")
    .text((t) => String(t));
  gRoot
    .select(".axis-label-x")
    .attr("x", margin.left + innerW / 2)
    .attr("y", curveBot + (showFullAxes ? 68 : 62))
    .attr("font-size", "16px")
    .attr("font-weight", "700")
    .text("Chunk position on this axis (0 → 1, 1D projection)");

  const showRetBand = isInteractiveStep() && ph.showDots && ph.showCorpusCurve;
  const qBandLo = Math.max(0, state.q - retWin);
  const qBandHi = Math.min(1, state.q + retWin);
  gRoot
    .select(".retrieval-window-band")
    .attr("x", xScale(qBandLo))
    .attr("y", chartTop)
    .attr("width", Math.max(2, xScale(qBandHi) - xScale(qBandLo)))
    .attr("height", curveBot - chartTop)
    .attr("opacity", showRetBand ? 1 : 0);

  gRoot
    .select(".corpus-area")
    .datum(normD)
    .attr("d", areaCorpus)
    .attr("fill", VIZ.corpusFill)
    .attr("opacity", areaOp);

  gRoot
    .select(".curve-blue")
    .datum(normD)
    .attr("d", lineBlue)
    .attr("stroke", VIZ.corpus)
    .attr("opacity", curveOp)
    .attr(
      "stroke-width",
      isHeroStoryStep ? 2.85 : embedPulse ? 6.6 : playgroundPulse ? 5.95 : 4.25
    );

  gRoot.select(".curve-red").datum(normK).attr("d", lineRed).attr("opacity", kernOp);

  const baseR = (d) => {
    if (state.step === "embed") return selected.has(d.id) ? 6.4 : 5.5;
    if (d.intro) return selected.has(d.id) ? 4.8 : 3.3;
    if (selected.has(d.id)) return 5.2;
    if (d.coarse) return 9;
    return 3.4;
  };
  const scale = ph.dotScale || 1;
  const embedDotBoost = embedPulse ? 1.32 : state.step === "embed" ? 1.06 : 1;
  const embedHot = state.step === "embed" && state.embedComputeDone;
  const playPulseSz = playgroundPulse && isInteractiveStep() ? 1.065 : 1;

  const dotJoin = gRoot
    .selectAll(".chunk-dot")
    .data(chunksForDots, (d) => d.id)
    .join("circle")
    .attr("class", "chunk-dot")
    .attr("cx", (d) => xScale(d.x))
    .attr("cy", (d) => (d.cy != null && !Number.isNaN(d.cy) ? d.cy : dotY))
    .attr("r", (d) => baseR(d) * scale * embedDotBoost * playPulseSz)
    .attr("fill", (d) => {
      if (embedHot) {
        return selected.has(d.id) ? "#fef08a" : "rgba(199, 182, 255, 0.98)";
      }
      return selected.has(d.id) ? VIZ.dotPick : d.intro ? "rgba(186, 230, 253, 0.55)" : VIZ.dotMuted;
    })
    .attr("stroke", (d) => {
      if (embedHot) {
        return selected.has(d.id) ? "rgba(124, 58, 237, 0.95)" : "rgba(91, 33, 182, 0.95)";
      }
      if (state.step === "embed") {
        return selected.has(d.id) ? "rgba(255,255,255,0.55)" : "rgba(125, 211, 252, 0.7)";
      }
      return selected.has(d.id)
        ? "rgba(255,255,255,0.55)"
        : d.coarse
          ? "rgba(52,211,153,0.45)"
          : "none";
    })
    .attr("stroke-width", (d) => {
      if (embedHot) return selected.has(d.id) ? 2.45 : 2.15;
      if (state.step === "embed") return selected.has(d.id) ? 2 : 1.35;
      return d.coarse ? 1.5 : 1;
    })
    .attr("opacity", (d) => {
      let op = dotOpacityShown;
      if (!op) return 0;
      if (dimOutsideBand && !selected.has(d.id) && Math.abs(d.x - state.q) > retWin) {
        op *= 0.4;
      }
      return op;
    });

  if (state.step === "embed" && embedHot) {
    dotJoin
      .style("cursor", "pointer")
      .attr("pointer-events", "auto")
      .on("pointerenter.embedtip", (event, d) => showEmbedDotTooltip(event, d))
      .on("pointermove.embedtip", (event) => moveEmbedDotTooltip(event.clientX, event.clientY))
      .on("pointerleave.embedtip", hideEmbedDotTooltip);
  } else {
    dotJoin
      .style("cursor", null)
      .attr("pointer-events", state.step === "embed" ? "none" : null)
      .on("pointerenter.embedtip", null)
      .on("pointermove.embedtip", null)
      .on("pointerleave.embedtip", null);
  }

  const qx = xScale(state.q);
  gRoot
    .select(".query-line")
    .attr("x1", qx)
    .attr("x2", qx)
    .attr("y1", chartTop - 4)
    .attr("y2", dotY + 18)
    .attr("opacity", qOp);

  gRoot.select(".query-handle").attr("cx", qx).attr("cy", dotY).attr("opacity", qOp);

  const ghostX = xScale(0.5);
  gRoot
    .select(".ghost-query")
    .attr("x1", ghostX)
    .attr("x2", ghostX)
    .attr("y1", chartTop)
    .attr("y2", dotY + 12)
    .attr("opacity", ph.showGhostQuery ? 0.35 : 0);

  const cxHero = margin.left + innerW * 0.5;
  gRoot.select(".hero-pulse").attr("cx", cxHero).attr("cy", curveBot - 6).attr("opacity", ph.showHeroPulse ? 0.75 : 0);

  const heroPhase = heroStageEl?.dataset?.phase || "idle";
  const showHeroRider = isHeroStoryStep && ph.showCorpusCurve && curveOp > 0;
  if (showHeroRider) {
    const xr = heroStoryPhaseToX(heroPhase);
    const ny = normDAtX(xr, xs, normD);
    gRoot
      .select(".hero-rider-dot")
      .attr("cx", xScale(xr))
      .attr("cy", yDensity(ny))
      .attr("r", 9)
      .attr("fill", "#fbbf24")
      .attr("stroke", "rgba(15, 23, 42, 0.9)")
      .attr("stroke-width", 2.25)
      .attr("opacity", 1);
  } else {
    gRoot.select(".hero-rider-dot").attr("opacity", 0);
  }

  const captionX = margin.left + innerW - 18;
  gRoot
    .select(".phase-caption")
    .attr("x", captionX)
    .attr("text-anchor", "end")
    .attr("y", chartTop - 22)
    .attr("opacity", ph.label ? 1 : 0)
    .text(ph.label || "");

  const idxTfm = state.step === "index" ? indexDbChartTransform() : null;
  const idxRoot = gRoot.select("#indexDbIcon");
  if (idxTfm) {
    idxRoot
      .attr("transform", `translate(${idxTfm.tx},${idxTfm.ty}) scale(${idxTfm.s})`)
      .attr("opacity", 1);
  } else {
    idxRoot.attr("opacity", 0);
  }

  if (state.step === "index" && state.indexAbsorbed) relayoutIndexLandedDots();

  const landedG = gRoot.select(".index-landed-layer");
  if (!landedG.empty()) {
    landedG.attr("opacity", state.step === "index" && state.indexAbsorbed ? 1 : 0);
  }

  const showBellHint = queryBellChartActive();
  gRoot.select(".bell-hint-group").attr("opacity", showBellHint ? 1 : 0);
  if (showBellHint) {
    const hintY1 = chartTop - 118;
    const hintY2 = chartTop - 86;
    gRoot
      .select(".bell-hint-line1")
      .attr("x", margin.left)
      .attr("y", hintY1)
      .attr("font-size", "23px")
      .attr("font-weight", "800")
      .attr("fill", "#ef4444")
      .text("Hover on the chart: the orange σ bell follows your pointer (updates q).");
    gRoot
      .select(".bell-hint-line2")
      .attr("x", margin.left)
      .attr("y", hintY2)
      .attr("font-size", "20px")
      .attr("font-weight", "700")
      .attr("fill", "#f87171")
      .text(
        state.queryBellLocked
          ? "Locked — click the chart again to unlock. You can still move q with the slider."
          : "Click the chart once to lock q; click again to unlock."
      );
  }

  const rib = gRoot.select(".pipeline-ribbon").attr("opacity", ph.showPipelineRibbon ? 1 : 0);
  rib
    .selectAll("text")
    .filter(function () {
      return this.parentNode === rib.node();
    })
    .remove();
  const nSt = PIPELINE_STAGES.length;
  const gapPx = 7;
  const chipW = Math.min(92, Math.max(34, (innerW - gapPx * (nSt - 1)) / nSt));
  const chipH = 28;
  const yChip = chartTop - 52;
  const ribG = rib
    .selectAll("g.pipeline-stage")
    .data(PIPELINE_STAGES)
    .join("g")
    .attr("class", "pipeline-stage")
    .attr(
      "transform",
      (_, i) =>
        `translate(${margin.left + i * (chipW + gapPx) + chipW / 2}, ${yChip + chipH / 2})`
    );

  ribG
    .selectAll("rect")
    .data((d) => [d])
    .join("rect")
    .attr("x", -chipW / 2)
    .attr("y", -chipH / 2)
    .attr("width", chipW)
    .attr("height", chipH)
    .attr("rx", 9)
    .attr("fill", (d) => d.fill)
    .attr("stroke", (d) => d.stroke)
    .attr("stroke-width", 2.25)
    .attr("filter", "drop-shadow(0 2px 6px rgba(0,0,0,0.35))");

  ribG
    .selectAll("text")
    .data((d) => [d])
    .join("text")
    .attr("text-anchor", "middle")
    .attr("dy", "0.35em")
    .attr("font-family", "JetBrains Mono, monospace")
    .attr("font-size", chipW < 64 ? "9px" : "11px")
    .attr("font-weight", "700")
    .attr("letter-spacing", "0.04em")
    .attr("fill", (d) => d.text)
    .text((d) => d.label);

  gRoot.select(".viz-bg").lower();
  gRoot.select(".bell-hint-group").raise();
  gRoot.select(".phase-caption").raise();
  gRoot.select(".pipeline-ribbon").raise();
  gRoot.select(".query-line").raise();
  gRoot.select(".query-handle").raise();
  gRoot.select(".hero-rider-dot").raise();
  gRoot.select("#indexDbIcon").raise();
  gRoot.select(".index-fly-layer").raise();
  gRoot.select(".index-landed-layer").raise();
  gRoot.select(".drag-surface").raise();

  const surf = gRoot.select(".drag-surface");
  if (queryBellChartActive()) {
    surf.style("cursor", state.queryBellLocked ? "default" : "crosshair");
  } else {
    surf.style("cursor", "grab");
  }

  updatePipelineWidgets();
  if (state.step === "toy") updatePlaygroundInsights();
}

function initSvg() {
  mainSvg.selectAll("*").remove();

  const defs = mainSvg.append("defs");
  const grad = defs
    .append("linearGradient")
    .attr("id", "vizStageGrad")
    .attr("x1", "0%")
    .attr("y1", "0%")
    .attr("x2", "0%")
    .attr("y2", "100%");
  grad.append("stop").attr("offset", "0%").attr("stop-color", "rgba(15, 23, 42, 0.15)");
  grad.append("stop").attr("offset", "100%").attr("stop-color", "rgba(0, 0, 0, 0.45)");

  gRoot = mainSvg.append("g").attr("class", "root");

  gRoot
    .append("rect")
    .attr("class", "viz-bg")
    .attr("rx", 14)
    .attr("ry", 14)
    .attr("fill", "url(#vizStageGrad)")
    .attr("stroke", "rgba(56, 189, 248, 0.06)")
    .attr("stroke-width", 1);

  gRoot
    .append("rect")
    .attr("class", "retrieval-window-band")
    .attr("fill", "rgba(251, 191, 36, 0.12)")
    .attr("stroke", "rgba(251, 191, 36, 0.35)")
    .attr("stroke-width", 1)
    .attr("rx", 8)
    .attr("ry", 8)
    .attr("opacity", 0)
    .attr("pointer-events", "none");

  gRoot
    .append("line")
    .attr("class", "axis-glow")
    .attr("stroke", VIZ.axisStrong)
    .attr("stroke-width", 6.5)
    .attr("stroke-linecap", "round")
    .attr("opacity", 0.45);

  gRoot.append("line").attr("class", "axis-line").attr("stroke", VIZ.axisStrong).attr("stroke-width", 2.35);

  gRoot.append("path").attr("class", "corpus-area").attr("fill", VIZ.corpusFill).attr("stroke", "none");

  gRoot
    .append("path")
    .attr("class", "curve-blue")
    .attr("fill", "none")
    .attr("stroke", VIZ.corpus)
    .attr("stroke-width", 4.25)
    .attr("stroke-linejoin", "round");

  gRoot
    .append("path")
    .attr("class", "curve-red")
    .attr("fill", "none")
    .attr("stroke", VIZ.queryKernel)
    .attr("stroke-width", 3.35)
    .attr("stroke-linejoin", "round")
    .attr("stroke-dasharray", "6 5");

  gRoot
    .append("circle")
    .attr("class", "hero-rider-dot")
    .attr("r", 9)
    .attr("opacity", 0)
    .attr("pointer-events", "none");

  const plotAxes = gRoot.append("g").attr("class", "plot-axes").attr("pointer-events", "none");
  plotAxes.append("line").attr("class", "y-axis-line").attr("stroke", VIZ.axisStrong).attr("stroke-width", 1.35);
  plotAxes.append("g").attr("class", "x-tick-group");
  plotAxes
    .append("text")
    .attr("class", "axis-label-y")
    .attr("font-family", "Outfit, system-ui, sans-serif")
    .attr("font-size", "16px")
    .attr("font-weight", "700")
    .attr("fill", "rgba(241, 245, 249, 0.92)");
  plotAxes
    .append("text")
    .attr("class", "axis-label-x")
    .attr("font-family", "Outfit, system-ui, sans-serif")
    .attr("font-size", "16px")
    .attr("font-weight", "700")
    .attr("fill", "rgba(241, 245, 249, 0.92)")
    .attr("text-anchor", "middle");

  gRoot
    .append("line")
    .attr("class", "ghost-query")
    .attr("stroke", "rgba(52, 211, 153, 0.55)")
    .attr("stroke-width", 2.35)
    .attr("stroke-dasharray", "4 6");

  gRoot
    .append("line")
    .attr("class", "query-line")
    .attr("stroke", VIZ.queryLine)
    .attr("stroke-width", 2.35)
    .attr("stroke-dasharray", "7 5");

  gRoot.append("g").attr("class", "pipeline-ribbon");

  gRoot
    .append("circle")
    .attr("class", "hero-pulse")
    .attr("r", 6)
    .attr("fill", "rgba(52, 211, 153, 0.28)")
    .attr("stroke", "rgba(52, 211, 153, 0.5)");

  gRoot
    .append("text")
    .attr("class", "phase-caption")
    .attr("text-anchor", "end")
    .attr("fill", "rgba(241, 245, 249, 0.95)")
    .attr("font-family", "Outfit, system-ui, sans-serif")
    .attr("font-size", "18px")
    .attr("font-weight", "600");

  const bellHint = gRoot.append("g").attr("class", "bell-hint-group").attr("pointer-events", "none");
  bellHint
    .append("text")
    .attr("class", "bell-hint-line1")
    .attr("font-family", "Outfit, system-ui, sans-serif")
    .attr("font-size", "23px")
    .attr("font-weight", "800")
    .attr("fill", "#ef4444");
  bellHint
    .append("text")
    .attr("class", "bell-hint-line2")
    .attr("font-family", "Outfit, system-ui, sans-serif")
    .attr("font-size", "20px")
    .attr("font-weight", "700")
    .attr("fill", "#f87171");

  gRoot
    .append("circle")
    .attr("class", "query-handle")
    .attr("r", 9)
    .attr("fill", VIZ.handleFill)
    .attr("stroke", VIZ.handleStroke)
    .attr("stroke-width", 2);

  const indexDbRoot = gRoot
    .append("g")
    .attr("id", "indexDbIcon")
    .attr("class", "index-on-chart")
    .attr("opacity", 0)
    .style("pointer-events", "none");
  const indexDbDraw = indexDbRoot.append("g").attr("class", "index-on-chart-draw");
  indexDbDraw
    .append("ellipse")
    .attr("cx", 24)
    .attr("cy", 10)
    .attr("rx", 18)
    .attr("ry", 7)
    .attr("fill", "rgba(30,41,59,0.94)")
    .attr("stroke", "rgba(251,191,36,0.9)")
    .attr("stroke-width", 2);
  indexDbDraw
    .append("path")
    .attr("d", "M6 10 v28 q0 7 18 7 q18 0 18 -7 V10")
    .attr("fill", "rgba(51,65,85,0.96)")
    .attr("stroke", "rgba(251,191,36,0.9)")
    .attr("stroke-width", 2);
  indexDbDraw
    .append("ellipse")
    .attr("cx", 24)
    .attr("cy", 38)
    .attr("rx", 18)
    .attr("ry", 7)
    .attr("fill", "rgba(30,41,59,0.9)")
    .attr("stroke", "rgba(251,191,36,0.9)")
    .attr("stroke-width", 2);
  indexDbDraw
    .append("path")
    .attr("d", "M6 10 V38 M42 10 V38")
    .attr("stroke", "rgba(251,191,36,0.75)")
    .attr("stroke-width", 2)
    .attr("fill", "none");

  gRoot.append("rect").attr("class", "drag-surface").attr("fill", "transparent").attr("cursor", "grab");
}

function isInteractiveStep() {
  return ["retrieve", "augment", "generate", "toy", "final-notes", "viz3d"].includes(state.step);
}

function queryBellChartActive() {
  if (!isInteractiveStep()) return false;
  const ph = getVizPhase();
  return Boolean(ph.showQueryKernel || ph.showQueryLine);
}

const THEME_COMPARE_COLORS = {
  sample: "rgba(100, 116, 139, 0.85)",
  topk: "rgba(13, 148, 136, 0.9)",
};

const THEME_COMPARE_LABELS = { kernel: "Kernel", proc: "Processes", io: "I/O" };

function passageCharLen(ch) {
  if (ch.char_len != null && Number.isFinite(Number(ch.char_len))) return Math.round(Number(ch.char_len));
  return String(ch.label || "").length;
}

function drawThemeCompareChart(visible, picks) {
  const svgEl = document.getElementById("themeCompareSvg");
  if (!svgEl) return;
  const W = 640;
  const H = 312;
  const margin = { top: 22, right: 24, bottom: 72, left: 64 };
  const iw = W - margin.left - margin.right;
  const ih = H - margin.top - margin.bottom;
  const themes = CLUSTER_ORDER;
  const nV = Math.max(1, visible.length);
  const nK = Math.max(1, picks.length);
  const data = themes.map((t) => ({
    t,
    s: visible.filter((c) => c.theme === t).length / nV,
    k: picks.filter((c) => c.theme === t).length / nK,
  }));

  const svg = d3.select(svgEl);
  svg.attr("viewBox", `0 0 ${W} ${H}`).attr("preserveAspectRatio", "xMidYMid meet");
  svg.selectAll("*").remove();

  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
  const x0 = d3.scaleBand().domain(themes).range([0, iw]).paddingInner(0.24);
  const x1 = d3.scaleBand().domain(["sample", "topk"]).range([0, x0.bandwidth()]).padding(0.15);
  const y = d3.scaleLinear().domain([0, 1]).nice().range([ih, 0]);

  const axisInk = "rgba(15, 23, 42, 0.92)";
  const axisLine = "rgba(51, 65, 85, 0.45)";

  g.append("g")
    .attr("transform", `translate(0,${ih})`)
    .call(
      d3
        .axisBottom(x0)
        .tickFormat((d) => THEME_COMPARE_LABELS[d] || d)
        .tickSizeOuter(0)
        .tickPadding(10)
    )
    .call((ag) => ag.select(".domain").attr("stroke", axisLine).attr("stroke-width", 1.25))
    .call((ag) => ag.selectAll(".tick line").attr("stroke", axisLine))
    .selectAll("text")
    .attr("fill", axisInk)
    .style("font-size", "16px")
    .style("font-weight", "700");

  g.append("g")
    .call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")).tickSizeOuter(0).tickPadding(8))
    .call((ag) => ag.select(".domain").attr("stroke", axisLine).attr("stroke-width", 1.25))
    .call((ag) => ag.selectAll(".tick line").attr("stroke", axisLine).attr("stroke-width", 1))
    .selectAll("text")
    .attr("fill", axisInk)
    .style("font-size", "14px")
    .style("font-weight", "600");

  const groups = g.append("g").selectAll("g").data(data).join("g").attr("transform", (d) => `translate(${x0(d.t)},0)`);

  groups
    .selectAll("rect")
    .data((d) => [
      { key: "sample", v: d.s },
      { key: "topk", v: d.k },
    ])
    .join("rect")
    .attr("x", (d) => x1(d.key))
    .attr("y", (d) => y(d.v))
    .attr("width", x1.bandwidth())
    .attr("height", (d) => Math.max(0, ih - y(d.v)))
    .attr("fill", (d) => (d.key === "sample" ? THEME_COMPARE_COLORS.sample : THEME_COMPARE_COLORS.topk))
    .attr("rx", 2);

  const legY = H - 28;
  const leg = svg.append("g").attr("transform", `translate(${margin.left}, ${legY})`);
  [
    { c: THEME_COMPARE_COLORS.sample, t: "Visible sample" },
    { c: THEME_COMPARE_COLORS.topk, t: "Top picks" },
  ].forEach((item, i) => {
    const gx = i * 228;
    leg.append("rect").attr("x", gx).attr("width", 18).attr("height", 18).attr("y", 1).attr("fill", item.c).attr("rx", 4);
    leg
      .append("text")
      .attr("x", gx + 26)
      .attr("y", 16)
      .attr("fill", axisInk)
      .style("font-size", "15px")
      .style("font-weight", "700")
      .text(item.t);
  });
}

const PLAYGROUND_PASSAGE_LIST_MAX = 3;

function updatePlaygroundInsights() {
  const listEl = document.getElementById("retrievalPassagesList");
  const statsEl = document.getElementById("retrievalStatsSummary");
  if (!listEl) return;

  const visible = getChunksForViz();
  const picks = topK();
  const picksForList = picks.slice(0, PLAYGROUND_PASSAGE_LIST_MAX);

  listEl.replaceChildren();
  if (!picks.length) {
    const li = document.createElement("li");
    li.className = "retrieval-passages-empty";
    li.textContent =
      "No chunks in the current candidate set—widen the gold band, move the query, or raise k.";
    listEl.appendChild(li);
  } else {
    picksForList.forEach((ch, i) => {
      const li = document.createElement("li");
      li.className = "retrieval-passages-item";
      const card = document.createElement("div");
      card.className = "retrieval-passage-card";
      const rank = document.createElement("span");
      rank.className = "retrieval-passage-row__rank";
      rank.textContent = `#${i + 1}`;
      const meta = document.createElement("span");
      meta.className = "retrieval-passage-row__meta";
      const theme = ch.theme ?? "—";
      const doc = ch.doc_id ?? "—";
      meta.textContent = `${theme} · ${doc} · ${passageCharLen(ch)} chars`;
      const preview = document.createElement("span");
      preview.className = "retrieval-passage-row__preview";
      const lbl = String(ch.label || "");
      preview.textContent = lbl.length > 220 ? `${lbl.slice(0, 220)}…` : lbl;
      card.append(rank, meta, preview);
      li.appendChild(card);
      listEl.appendChild(li);
    });
  }

  if (statsEl) {
    const docIds = picks.map((p) => p.doc_id).filter((x) => x != null && String(x).length > 0);
    const nDocs = new Set(docIds).size;
    const docPhrase =
      !picks.length ? "0 documents" : nDocs === 0 ? "document labels not in this subset" : `${nDocs} distinct documents`;
    const avgVis = visible.length ? d3.mean(visible, (d) => passageCharLen(d)) : NaN;
    const avgPk = picks.length ? d3.mean(picks, (d) => passageCharLen(d)) : NaN;
    const fmt = (x) => (Number.isFinite(x) ? String(Math.round(x)) : "—");
    const listNote =
      picks.length > PLAYGROUND_PASSAGE_LIST_MAX
        ? ` Passage list: top ${PLAYGROUND_PASSAGE_LIST_MAX} ranks only.`
        : "";
    statsEl.textContent = `Top picks: ${picks.length} passage${picks.length === 1 ? "" : "s"}, ${docPhrase}, mean length ${fmt(avgPk)} characters. Visible sample: ${visible.length} chunks, mean length ${fmt(avgVis)} characters.${listNote}`;
  }

  drawThemeCompareChart(visible, picks);
}

function setupDragSurface() {
  const innerW = width - margin.left - margin.right;
  const chartTop = state.lastLayout?.chartTop ?? height * 0.24;
  const dotY = state.lastLayout?.dotY ?? height * 0.83;

  mainSvg
    .select(".drag-surface")
    .attr("x", margin.left)
    .attr("y", chartTop - 4)
    .attr("width", innerW)
    .attr("height", dotY + 28 - (chartTop - 4))
    .style("pointer-events", queryBellChartActive() ? "all" : "none");
}

function updatePipelineWidgets() {
  updatePromptPreview();
}

function setRagCorpus(id) {
  state.activeCorpusId = id || "balanced";
  const c = ragDataset?.corpora?.find((x) => x.id === state.activeCorpusId);
  ragCorpusPool =
    c?.chunks?.map((ch) => ({
      id: ch.chunk_id,
      x: ch.x,
      theme: ch.theme,
      label: ch.label,
      doc_id: ch.doc_id,
      char_len: ch.char_len,
    })) ?? [];
  lastChunkSyncKey = "";
  syncVizChunksFromSlider();
  if (gRoot) drawViz();
}

async function loadRagOsDataset() {
  try {
    ragDataset = await d3.json("data/rag_os_corpus.json");
    state.activeCorpusId = ragDataset.default_corpus || ragDataset.corpora[0]?.id || "balanced";
    const sel = document.getElementById("corpusVariantSelect");
    if (sel && ragDataset.corpora?.length) {
      sel.replaceChildren();
      for (const corp of ragDataset.corpora) {
        const o = document.createElement("option");
        o.value = corp.id;
        o.textContent = corp.label;
        sel.appendChild(o);
      }
      sel.value = state.activeCorpusId;
    }
    setRagCorpus(state.activeCorpusId);
  } catch (err) {
    console.warn("data/rag_os_corpus.json not available — falling back to procedural demo chunks.", err);
    ragDataset = null;
    ragCorpusPool = [];
    lastChunkSyncKey = "";
    syncVizChunksFromSlider();
    if (gRoot) drawViz();
  }
}

const AUGMENT_PREVIEW_PASSAGES = [
  {
    n: 1,
    theme: "kernel",
    text: "A system call is a controlled transition from user mode to kernel mode so the OS can run privileged work on your behalf—for example opening a file or allocating memory.",
  },
  {
    n: 2,
    theme: "kernel",
    text: "The kernel validates the syscall number and arguments, switches stacks, and may block the calling thread until I/O or another event completes.",
  },
  {
    n: 3,
    theme: "io",
    text: "Retrieval pipelines inject passages like this into the prompt before generation so answers can track your stored notes instead of guessing from weights alone.",
  },
];

function updatePromptPreview() {
  const el = document.getElementById("promptPreview");
  const strict = document.getElementById("strictPrompt");
  if (!el || !strict) return;
  const head = strict.checked
    ? "Answer using only the passages below. If they are insufficient, say you cannot tell from the provided text."
    : "Prefer the passages below; use general knowledge only if necessary.";
  const modeStrict = strict.checked;
  const passageLis = AUGMENT_PREVIEW_PASSAGES.map(
    (p) => `<li class="prompt-preview__passage">
      <span class="prompt-preview__passage-meta"><span class="prompt-preview__passage-n">[${p.n}]</span>
        <span class="prompt-preview__theme">${escapeHtml(p.theme)}</span></span>
      <span class="prompt-preview__passage-text">${escapeHtml(p.text)}</span>
    </li>`
  ).join("");

  el.innerHTML = `
    <div class="prompt-preview__shell">
      <p class="prompt-preview__lede">This is one possible <strong>messages</strong>-style layout: the model usually sees system + user + context in a single structured prompt. Values below are hard-coded for teaching; in code you’d substitute strings returned from your retriever.</p>
      <div class="prompt-preview__templates" role="note">
        <span class="prompt-preview__templates-label">Typical template slots</span>
        <p class="prompt-preview__templates-body"><code class="prompt-preview__code">{{question}}</code>
          <span class="prompt-preview__templates-sep">·</span>
          <code class="prompt-preview__code">{{chunk_1}}</code> … <code class="prompt-preview__code">{{chunk_k}}</code></p>
      </div>
      <div class="prompt-preview__mode ${modeStrict ? "prompt-preview__mode--strict" : "prompt-preview__mode--loose"}">
        <span class="prompt-preview__mode-pill">${modeStrict ? "Strict grounding" : "Loose grounding"}</span>
        <span class="prompt-preview__mode-desc">${modeStrict ? "Model is instructed not to invent beyond the supplied passages." : "Model is nudged toward passages but may lean on priors if needed."}</span>
      </div>
      <div class="prompt-preview__block prompt-preview__block--system">
        <span class="prompt-preview__role">System</span>
        <p class="prompt-preview__block-text">${escapeHtml(head)}</p>
      </div>
      <div class="prompt-preview__block prompt-preview__block--user">
        <span class="prompt-preview__role">User</span>
        <p class="prompt-preview__block-text">What is a system call?</p>
      </div>
      <div class="prompt-preview__passages-head">
        <span class="prompt-preview__role prompt-preview__role--sub">Passages</span>
        <span class="prompt-preview__passages-caption">Retrieved context inserted verbatim (demo text)</span>
      </div>
      <ul class="prompt-preview__passage-list">${passageLis}</ul>
    </div>`;
}

function syncSlidersFromState() {
  querySlider.value = String(Math.round(state.q * 1000));
  bwSlider.value = String(Math.round(state.bandwidth * 1000));
  kSlider.value = String(state.k);
  bwValue.textContent = state.bandwidth.toFixed(3);
  if (qValue) qValue.textContent = state.q.toFixed(3);
}

function readPlaygroundPanelState() {
  const elBw = document.getElementById("playCorpusBwSlider");
  if (elBw) state.corpusBwMult = Math.min(1.75, Math.max(0.45, Number(elBw.value) / 100));
  const elW = document.getElementById("playRetrievalWindowSlider");
  if (elW) state.retrievalWindow = 0.06 + (Number(elW.value) / 100) * 0.43;
  const elM = document.getElementById("playMetricSlider");
  if (elM) state.retrievalMetricBlend = Number(elM.value) / 100;
  const elBell = document.getElementById("playBellGainSlider");
  if (elBell) state.bellDisplayGain = Number(elBell.value) / 100;
}

function updatePlaygroundValueLabels() {
  const a = document.getElementById("playCorpusBwVal");
  if (a) a.textContent = `×${(state.corpusBwMult ?? 1).toFixed(2)}`;
  const b = document.getElementById("playWindowVal");
  if (b) b.textContent = (state.retrievalWindow ?? 0.06).toFixed(2);
  const c = document.getElementById("playMetricVal");
  if (c) {
    const w = state.retrievalMetricBlend ?? 0;
    c.textContent = w < 0.22 ? "linear |Δ|" : w > 0.78 ? "curved" : "blend";
  }
  const bell = document.getElementById("playBellGainVal");
  if (bell) bell.textContent = `${(state.bellDisplayGain ?? 1).toFixed(2)}×`;
}

function bumpPlaygroundPulse() {
  state.playgroundPulseUntil = Date.now() + 500;
  [45, 160, 340].forEach((ms) => window.setTimeout(() => gRoot && drawViz(), ms));
  if (gRoot) drawViz();
}

function syncStateFromSliders() {
  state.q = Number(querySlider.value) / 1000;
  state.bandwidth = Number(bwSlider.value) / 1000;
  state.k = Number(kSlider.value);
  bwValue.textContent = state.bandwidth.toFixed(3);
  if (qValue) qValue.textContent = state.q.toFixed(3);
  readPlaygroundPanelState();
  updatePlaygroundValueLabels();
  bumpPlaygroundPulse();
  drawViz();
}

function applyQuestionToAxis() {
  if (!queryInput) return;
  const t = queryInput.value.trim();
  state.q = t ? questionToEmbedding01(t) : 0.5;
  state.q = Math.min(0.99, Math.max(0.01, state.q));
  syncSlidersFromState();
  readPlaygroundPanelState();
  updatePlaygroundValueLabels();
  bumpPlaygroundPulse();
  drawViz();
}

function typewriterProblem() {
  if (!llmText) return;
  const full =
    "Q: What is a system call?\n\nA: It is handled entirely in <span class='wrong'>user space</span> with no kernel trap—";
  llmText.innerHTML = "";
  let i = 0;
  const tick = () => {
    if (state.step !== "problem-c") return;
    if (i <= full.length) {
      const slice = full.slice(0, i);
      llmText.innerHTML = slice + "<span class='cursor-blink'></span>";
      i += 2;
      requestAnimationFrame(() => setTimeout(tick, 28));
    } else {
      llmText.innerHTML = full + " <em>oops.</em>";
    }
  };
  tick();
}

function applyStep(step) {
  if (state.step === step) return;
  const from = state.step;
  state.queryBellLocked = false;
  if (from === "index" && step !== "index") {
    indexFlyToken += 1;
    state.indexFlyActive = false;
    if (gRoot) gRoot.selectAll(".index-fly-layer").remove();
  }
  state.step = step;

  if (step !== "embed") {
    hideEmbedDotTooltip();
  }

  syncIdeaStageHud();

  if (step === "problem-c") {
    typewriterProblem();
  }

  if (step === "hero") {
    stopHeroAnim();
    if (heroStageEl) heroStageEl.hidden = true;
    mainSvg.style.opacity = "1";
    state.vectorDots = [];
    state.vectorWave2Played = false;
  } else if (step === "problem-c") {
    if (heroStageEl) heroStageEl.hidden = false;
    mainSvg.style.opacity = "1";
    startHeroAnim();
  } else {
    stopHeroAnim();
    if (heroStageEl) heroStageEl.hidden = true;
    mainSvg.style.opacity = "1";
  }

  if (step === "problem-a") {
    state.vectorDots = [];
    state.vectorWave2Played = false;
    requestAnimationFrame(() => {
      if (state.step === "problem-a") scheduleVectorWave(1);
    });
  }
  if (step === "problem-b" && !state.vectorWave2Played) {
    state.vectorWave2Played = true;
    requestAnimationFrame(() => {
      if (state.step === "problem-b") scheduleVectorWave(2);
    });
  }

  vizLayer.classList.toggle("interactive", isInteractiveStep() || step === "embed");

  if (gRoot) {
    drawViz();
    setupDragSurface();
  }
}

function observeSteps() {
  const steps = document.querySelectorAll(".step[data-step]");
  const stepRatios = new Map();
  steps.forEach((el) => stepRatios.set(el.dataset.step, 0));

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const step = e.target.dataset.step;
        const ratio = e.isIntersecting && e.intersectionRatio > 0 ? e.intersectionRatio : 0;
        stepRatios.set(step, ratio);
      }

      let bestStep = null;
      let bestRatio = -1;
      for (const [step, ratio] of stepRatios) {
        if (ratio > bestRatio) {
          bestRatio = ratio;
          bestStep = step;
        }
      }
      if (bestRatio <= 0 || !bestStep) return;

      const heroRatio = stepRatios.get("hero") || 0;
      let pick = bestStep;
      if (heroRatio >= 0.18 && bestStep !== "hero" && heroRatio + 0.12 >= bestRatio) {
        pick = "hero";
      }
      applyStep(pick);
    },
    { threshold: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9], rootMargin: "-14% 0px -14% 0px" }
  );
  steps.forEach((s) => io.observe(s));
}

function rebuildChunkPreview() {
  const out = document.getElementById("chunkPreview");
  const src = document.getElementById("chunkSample");
  const slider = document.getElementById("chunkSizeSlider");
  const val = document.getElementById("chunkSizeVal");
  if (!out || !src || !slider) return;
  const size = Math.max(12, Number(slider.value));
  if (val) val.textContent = String(size);
  const text = src.textContent || "";
  const parts = [];
  for (let i = 0; i < text.length; i += size) {
    parts.push(text.slice(i, i + size));
  }
  out.innerHTML = parts.map((p) => `<span class="seg">${p}</span>`).join("");
}

function fakeVec8(seedText) {
  const vals = [];
  for (let i = 0; i < 8; i++) {
    const t = questionToEmbedding01(`${seedText}#${i}`);
    vals.push((Math.sin(t * 12.9898) * 0.92).toFixed(4));
  }
  return `[ ${vals.join(", ")} ]`;
}

function chunkDemoEmbeddingLine(chunk) {
  const seed = `${chunk.theme}|${chunk.id}|${String(chunk.label).slice(0, 120)}`;
  return fakeVec8(seed);
}

function hideEmbedDotTooltip() {
  const el = document.getElementById("embedDotTooltip");
  if (el) el.hidden = true;
}

function moveEmbedDotTooltip(clientX, clientY) {
  const el = document.getElementById("embedDotTooltip");
  if (!el || el.hidden) return;
  const pad = 12;
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  let x = clientX + 16;
  let y = clientY + 16;
  if (x + w > window.innerWidth - pad) x = clientX - w - 16;
  if (y + h > window.innerHeight - pad) y = clientY - h - 16;
  el.style.left = `${Math.max(pad, x)}px`;
  el.style.top = `${Math.max(pad, y)}px`;
}

function showEmbedDotTooltip(event, chunk) {
  if (!state.embedComputeDone) return;
  const box = document.getElementById("embedDotTooltip");
  const vecEl = document.getElementById("embedDotTooltipVec");
  if (!box || !vecEl) return;
  vecEl.textContent = chunkDemoEmbeddingLine(chunk);
  box.hidden = false;
  moveEmbedDotTooltip(event.clientX, event.clientY);
}

function initPlaygroundHelpPopovers() {
  document.querySelectorAll(".playground-help__tip").forEach((tip) => {
    if (tip.querySelector(".playground-help__close")) return;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "playground-help__close";
    close.setAttribute("aria-label", "Close explanation");
    close.innerHTML = "\u00D7";
    tip.insertBefore(close, tip.firstChild);
  });

  document.querySelectorAll(".playground-help-wrap").forEach((wrap) => {
    if (wrap.dataset.helpBound === "1") return;
    wrap.dataset.helpBound = "1";
    const control = wrap.closest(".playground-control");
    const tip = control?.querySelector(".playground-help__tip");
    const btn = wrap.querySelector(".playground-help__btn");
    const closeBtn = tip?.querySelector(".playground-help__close");
    btn?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const wasOpen = wrap.classList.contains("is-open");
      document.querySelectorAll(".playground-help-wrap.is-open").forEach((w) => w.classList.remove("is-open"));
      if (!wasOpen) wrap.classList.add("is-open");
    });
    closeBtn?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      wrap.classList.remove("is-open");
    });
  });

  if (!document.documentElement.dataset.playgroundHelpDocBound) {
    document.documentElement.dataset.playgroundHelpDocBound = "1";
    document.addEventListener("click", (e) => {
      if (e.target.closest(".playground-help-wrap") || e.target.closest(".playground-help__tip")) return;
      document.querySelectorAll(".playground-help-wrap.is-open").forEach((w) => w.classList.remove("is-open"));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      document.querySelectorAll(".playground-help-wrap.is-open").forEach((w) => w.classList.remove("is-open"));
    });
  }
}

function initStepWidgets() {
  const ingestList = document.getElementById("ingestList");
  document.querySelectorAll(".ingest-add").forEach((btn) => {
    btn.addEventListener("click", () => {
      const name = btn.getAttribute("data-file");
      const theme = btn.getAttribute("data-theme");
      if (!ingestList || !name) return;
      if (state.ingestSeen.has(name)) return;
      const li = document.createElement("li");
      li.textContent = name;
      ingestList.appendChild(li);
      btn.disabled = true;
      addIngestDrop(name, theme || undefined);
    });
  });
  document.getElementById("ingestClear")?.addEventListener("click", () => {
    if (ingestList) ingestList.innerHTML = "";
    state.ingested = [];
    state.ingestSeen.clear();
    ingestSeq = 0;
    document.querySelectorAll(".ingest-add").forEach((b) => {
      b.disabled = false;
    });
    if (gRoot) drawViz();
  });

  document.getElementById("chunkSizeSlider")?.addEventListener("input", () => {
    rebuildChunkPreview();
    lastChunkSyncKey = "";
    syncVizChunksFromSlider();
    const playCh = document.getElementById("playChunkSlider");
    const mainCh = document.getElementById("chunkSizeSlider");
    if (playCh && mainCh) playCh.value = mainCh.value;
    if (typeof drawViz === "function" && gRoot) drawViz();
  });
  rebuildChunkPreview();

  const playCh = document.getElementById("playChunkSlider");
  const mainCh = document.getElementById("chunkSizeSlider");
  if (playCh && mainCh) {
    playCh.value = mainCh.value;
    playCh.addEventListener("input", () => {
      mainCh.value = playCh.value;
      mainCh.dispatchEvent(new Event("input"));
      readPlaygroundPanelState();
      updatePlaygroundValueLabels();
      bumpPlaygroundPulse();
    });
  }

  readPlaygroundPanelState();
  updatePlaygroundValueLabels();
  document.getElementById("playCorpusBwSlider")?.addEventListener("input", () => {
    readPlaygroundPanelState();
    updatePlaygroundValueLabels();
    bumpPlaygroundPulse();
  });
  document.getElementById("playRetrievalWindowSlider")?.addEventListener("input", () => {
    readPlaygroundPanelState();
    updatePlaygroundValueLabels();
    bumpPlaygroundPulse();
  });
  document.getElementById("playMetricSlider")?.addEventListener("input", () => {
    readPlaygroundPanelState();
    updatePlaygroundValueLabels();
    bumpPlaygroundPulse();
  });
  document.getElementById("playBellGainSlider")?.addEventListener("input", () => {
    readPlaygroundPanelState();
    updatePlaygroundValueLabels();
    bumpPlaygroundPulse();
  });

  document.getElementById("embedBtn")?.addEventListener("click", () => {
    const out = document.getElementById("embedOut");
    const line = document.getElementById("chunkSample")?.textContent?.trim() || "chunk";
    if (out) {
      out.hidden = false;
      out.textContent = `embedding_dim=8\n${fakeVec8(line.slice(0, 120))}`;
    }
    state.embedComputeDone = true;
    document.getElementById("embedVectorExplain")?.removeAttribute("hidden");
    state.embedPulseUntil = Date.now() + 1200;
    if (typeof drawViz === "function" && gRoot) drawViz();
    [200, 550, 1150].forEach((ms) => {
      window.setTimeout(() => {
        if (typeof drawViz === "function" && gRoot) drawViz();
      }, ms);
    });
  });

  document.getElementById("indexBtn")?.addEventListener("click", () => {
    const st = document.getElementById("indexStatus");
    const fill = document.getElementById("indexBarFill");
    if (fill) fill.style.width = "0%";
    if (st) st.textContent = "Indexing…";
    window.setTimeout(() => {
      if (fill) fill.style.width = "100%";
      syncVizChunksFromSlider();
      if (st) st.textContent = `Indexed ${vizChunks.length} vectors (demo ANN / flat scan).`;
      if (typeof drawViz === "function" && gRoot) drawViz();
      runIndexAbsorbAnimation();
    }, 280);
  });

  document.getElementById("strictPrompt")?.addEventListener("change", updatePromptPreview);
  updatePromptPreview();

  document.getElementById("genStubBtn")?.addEventListener("click", () => {
    const out = document.getElementById("genStubOut");
    if (out) {
      out.classList.remove("gen-stub-out--placeholder");
      out.classList.add("gen-stub-out--filled");
      out.textContent =
        "Stub: “If passages are on-topic, the completion should stay tied to them instead of inventing unrelated facts.”";
    }
  });

  const corpusSel = document.getElementById("corpusVariantSelect");
  if (corpusSel && !corpusSel.dataset.bound) {
    corpusSel.dataset.bound = "1";
    corpusSel.addEventListener("change", () => {
      setRagCorpus(corpusSel.value);
      readPlaygroundPanelState();
      updatePlaygroundValueLabels();
      bumpPlaygroundPulse();
    });
  }

  initPlaygroundHelpPopovers();
}

querySlider.addEventListener("input", syncStateFromSliders);
bwSlider.addEventListener("input", syncStateFromSliders);
kSlider.addEventListener("input", syncStateFromSliders);

if (applyQuestion) {
  applyQuestion.addEventListener("click", applyQuestionToAxis);
}

if (queryInput) {
  queryInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      applyQuestionToAxis();
    }
  });
}

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const q = Number(btn.getAttribute("data-q"));
    const text = btn.getAttribute("data-text");
    if (queryInput && text) queryInput.value = text;
    if (!Number.isNaN(q)) {
      state.q = Math.min(0.99, Math.max(0.01, q));
      syncSlidersFromState();
      readPlaygroundPanelState();
      updatePlaygroundValueLabels();
      bumpPlaygroundPulse();
      drawViz();
    }
  });
});

window.addEventListener("resize", () => {
  resize();
  setupDragSurface();
});

initStepWidgets();
initIdeaPipelineHud();
initSvg();
initChartInteraction();
resize();

syncVizChunksFromSlider();
state.q = 0.19;
syncSlidersFromState();
readPlaygroundPanelState();
updatePlaygroundValueLabels();
drawViz();
setupDragSurface();
observeSteps();
applyStep("hero");
loadRagOsDataset();

function setQueryFromClientX(clientX) {
  const innerW = width - margin.left - margin.right;
  const rect = mainSvg.node().getBoundingClientRect();
  const mx = clientX - rect.left;
  const t = (mx - margin.left) / innerW;
  if (t >= 0 && t <= 1) {
    state.q = Math.min(0.99, Math.max(0.01, t));
    querySlider.value = String(Math.round(state.q * 1000));
    if (qValue) qValue.textContent = state.q.toFixed(3);
    drawViz();
  }
}

function initChartInteraction() {
  if (!gRoot?.node()) return;
  const surf = gRoot.select(".drag-surface");
  surf.on("pointermove.chartQ", function (event) {
    if (!queryBellChartActive()) return;
    if (state.queryBellLocked) return;
    if (event.buttons !== 0) return;
    setQueryFromClientX(event.clientX);
  });
  surf.on("click.chartQ", function (event) {
    if (!queryBellChartActive()) return;
    event.stopPropagation();
    state.queryBellLocked = !state.queryBellLocked;
    syncSlidersFromState();
    readPlaygroundPanelState();
    updatePlaygroundValueLabels();
    bumpPlaygroundPulse();
    drawViz();
  });
}
