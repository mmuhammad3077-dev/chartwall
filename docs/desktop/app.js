/* Algo Ali Walls desktop app: the web studio, the Chrome new-tab page and live-wallpaper mode
   all run this same page. */
(() => {
"use strict";
const AW = window.AlgoWalls;
const $ = id => document.getElementById(id);

const LIVE_URL = "https://mmuhammad3077-dev.github.io/chartwall/desktop/";
const KEY = "algoali.desktop.v1";
const params = new URLSearchParams(location.search);
const LIVE = params.has("live");
const EXT = !!(window.chrome && chrome.runtime && chrome.runtime.id);
const HAS_SEARCH = !!(EXT && chrome.search && chrome.search.query);

const RESOLUTIONS = [
  ["auto", "This screen"],
  ["1920x1080", "Full HD · 1920 × 1080"],
  ["2560x1440", "2K / QHD · 2560 × 1440"],
  ["3840x2160", "4K · 3840 × 2160"],
  ["5120x2880", "5K · iMac / Studio Display · 5120 × 2880"],
  ["3440x1440", "Ultrawide · 3440 × 1440"],
  ["5120x1440", "Super ultrawide · 5120 × 1440"],
  ["2560x1664", "MacBook Air 13 · 2560 × 1664"],
  ["2880x1864", "MacBook Air 15 · 2880 × 1864"],
  ["3024x1964", "MacBook Pro 14 · 3024 × 1964"],
  ["3456x2234", "MacBook Pro 16 · 3456 × 2234"],
  ["1366x768", "Laptop · 1366 × 768"],
];

/* ---------- settings storage: chrome.storage in the extension, localStorage on the web ---------- */
const UI_DEFAULTS = { showClock: EXT, showSearch: true, res: "auto", logo: "" };
let st = { ...AW.DEFAULTS, ...UI_DEFAULTS };

const PHOTO_KEY = "algoali.desktop.photo";
const store = {
  async get(key = KEY) {
    try {
      if (EXT && chrome.storage) { const r = await chrome.storage.local.get(key); return r[key] || null; }
      const v = localStorage.getItem(key);
      return key === KEY ? JSON.parse(v || "null") : v;
    } catch (e) { return null; }
  },
  save() {
    try {
      if (EXT && chrome.storage) chrome.storage.local.set({ [KEY]: st });
      else localStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) {}
  },
  // The photo is big, so it is kept apart from the settings.
  savePhoto(dataUrl) {
    try {
      if (EXT && chrome.storage) { if (dataUrl) chrome.storage.local.set({ [PHOTO_KEY]: dataUrl }); else chrome.storage.local.remove(PHOTO_KEY); return true; }
      if (dataUrl) localStorage.setItem(PHOTO_KEY, dataUrl); else localStorage.removeItem(PHOTO_KEY);
      return true;
    } catch (e) { return false; }
  },
};

// Live mode reads its settings from the link, so Lively / Plash show exactly what was designed.
const LINK_KEYS = { style: "s", pal: "p", market: "m", symbol: "y", customSymbol: "cy", trend: "t", speed: "v", quoteIdx: "qi", customQuote: "q", showQuote: "sq", name: "n", company: "c", seed: "r", showClock: "ck", cUp: "cu", cDown: "cd", cAcc: "ca", glow: "g", showGrid: "gr" };
function fromLink() {
  const out = {};
  for (const [k, short] of Object.entries(LINK_KEYS)) {
    if (!params.has(short)) continue;
    const v = params.get(short), def = st[k];
    out[k] = typeof def === "number" ? Number(v) : typeof def === "boolean" ? v === "1" : v;
  }
  return out;
}
function liveLink() {
  const u = new URL(EXT ? LIVE_URL : location.origin + location.pathname);
  u.searchParams.set("live", "1");
  for (const [k, short] of Object.entries(LINK_KEYS)) {
    const v = st[k], def = k === "showClock" ? false : AW.DEFAULTS[k];
    if (v === def || v === "") continue;
    u.searchParams.set(short, typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  }
  return u.toString();
}

/* ---------- drawing loop ---------- */
const cv = $("wall");
const ctx = cv.getContext("2d");
let sim = null, t0 = performance.now(), raf = 0, lastDraw = 0;
const reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

function applySettings() { AW.setSettings(st); }
function resetSim() { applySettings(); sim = AW.makeSim(); t0 = performance.now(); }

function screenSize() {
  // Cap the on-screen canvas near 4K so big monitors stay smooth.
  let dpr = window.devicePixelRatio || 1;
  const w = innerWidth, h = innerHeight;
  if (w * h * dpr * dpr > 3840 * 2160) dpr = Math.sqrt(3840 * 2160 / (w * h));
  return [Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr))];
}
function animating() { return AW.moving() && !reduceMotion; }

function frame(now) {
  raf = 0;
  if (document.hidden) return;
  // About 30 frames a second is plenty for slow candles and saves battery.
  if (animating() && now - lastDraw < 32) { raf = requestAnimationFrame(frame); return; }
  lastDraw = now;
  const [W, H] = screenSize();
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const t = now - t0;
  AW.stepSim(sim, t);
  AW.drawFrame(ctx, W, H, sim, t);
  if (animating()) raf = requestAnimationFrame(frame);
}
function kick() { if (!raf) raf = requestAnimationFrame(frame); }

/* ---------- clock and search ---------- */
function tickClock() {
  const d = new Date();
  $("time").textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  $("date").textContent = d.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
}
function syncOverlays() {
  $("clock").hidden = !st.showClock;
  $("search").hidden = !(HAS_SEARCH && st.showSearch) || LIVE;
}

/* ---------- logo ---------- */
function loadLogo() {
  const prev = $("logoPrev");
  if (!st.logo) { AW.setLogo(null); prev.textContent = "Logo"; $("logoRemove").hidden = true; thumbs(); kick(); return; }
  const im = new Image();
  im.onload = () => { AW.setLogo(im); prev.textContent = ""; prev.appendChild(im.cloneNode()); $("logoRemove").hidden = false; thumbs(); kick(); };
  im.src = st.logo;
}
function readLogo(file) {
  const fr = new FileReader();
  fr.onload = () => {
    const im = new Image();
    im.onload = () => {
      const N = 320, c = document.createElement("canvas"); c.width = N; c.height = N; const g = c.getContext("2d");
      const sc = Math.max(N / im.width, N / im.height);
      g.drawImage(im, (N - im.width * sc) / 2, (N - im.height * sc) / 2, im.width * sc, im.height * sc);
      st.logo = c.toDataURL("image/png"); store.save(); loadLogo();
    };
    im.src = fr.result;
  };
  fr.readAsDataURL(file);
}

/* ---------- photo ---------- */
let photoUrl = "";
function loadPhoto(url) {
  photoUrl = url || "";
  const prev = $("photoPrev");
  if (!photoUrl) {
    AW.setPhoto(null);
    if (prev) { prev.style.backgroundImage = ""; prev.classList.remove("has"); prev.textContent = "No photo yet"; $("photoRemove").hidden = true; }
    thumbsSoon(); kick(); return;
  }
  const im = new Image();
  im.onload = () => {
    AW.setPhoto(im);
    if (prev) { prev.style.backgroundImage = `url("${photoUrl}")`; prev.classList.add("has"); prev.textContent = ""; $("photoRemove").hidden = false; }
    thumbsSoon(); kick();
  };
  im.src = photoUrl;
}
function readPhoto(file) {
  const fr = new FileReader();
  fr.onload = () => {
    const im = new Image();
    im.onload = () => {
      // Keep it at most 4K on the long side so storage stays small.
      const k = Math.min(1, 3840 / Math.max(im.width, im.height));
      const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      let url = c.toDataURL("image/jpeg", 0.9);
      if (!store.savePhoto(url)) { url = c.toDataURL("image/jpeg", 0.7); if (!store.savePhoto(url)) status("Photo is too big to remember. It shows now but not after reload."); }
      set({ usePhoto: true });
      loadPhoto(url);
    };
    im.onerror = () => status("This file could not be opened. Try a JPG or PNG.");
    im.src = fr.result;
  };
  fr.readAsDataURL(file);
}

/* ---------- panel ---------- */
function thumbs() {
  const saved = st;
  document.querySelectorAll(".style-btn canvas").forEach(c => {
    AW.setSettings({ ...saved, style: c.dataset.style, speed: 0 });
    const s2 = AW.makeSim(); AW.stepSim(s2, 0);
    const big = document.createElement("canvas"); big.width = 960; big.height = 540;
    AW.drawFrame(big.getContext("2d"), 960, 540, s2, 0);
    c.width = 240; c.height = 135; c.getContext("2d").drawImage(big, 0, 0, 240, 135);
  });
  applySettings();
}
function buildPanel() {
  const sw = $("styles");
  AW.STYLES.forEach(([id, label]) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "style-btn"; b.dataset.style = id;
    const c = document.createElement("canvas"); c.dataset.style = id; b.append(c, label);
    b.addEventListener("click", () => set({ style: id }));
    sw.appendChild(b);
  });
  const pw = $("swatches");
  [...Object.entries(AW.PALETTES), ["custom", { name: "Your colors" }]].forEach(([id, P]) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "swatch"; b.dataset.pal = id; b.title = P.name; b.setAttribute("aria-label", P.name);
    const i = document.createElement("i"); if (id === "custom") b.classList.add("custom"); else i.style.background = `linear-gradient(135deg, ${P.up} 0 50%, ${P.down} 50% 100%)`; b.appendChild(i);
    b.addEventListener("click", () => set({ pal: id }));
    pw.appendChild(b);
  });
  AW.QUOTES.forEach((q, i) => $("quoteIdx").add(new Option(q, String(i))));
  RESOLUTIONS.forEach(([v, l]) => $("res").add(new Option(l, v)));
  fillSymbols();
}
function fillSymbols() {
  const sel = $("symbol"); sel.innerHTML = "";
  AW.MARKETS[st.market].list.forEach(([s]) => sel.add(new Option(s, s)));
  if (!AW.MARKETS[st.market].list.some(t => t[0] === st.symbol)) st.symbol = AW.MARKETS[st.market].list[0][0];
}
function syncPanel() {
  document.querySelectorAll(".style-btn").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.style === st.style)));
  document.querySelectorAll(".swatch").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pal === st.pal)));
  $("market").value = st.market; fillSymbols(); $("symbol").value = st.symbol;
  for (const id of ["customSymbol", "trend", "customQuote", "name", "company", "res"]) $(id).value = st[id];
  $("speed").value = String(st.speed); $("quoteIdx").value = String(st.quoteIdx);
  $("showQuote").checked = st.showQuote; $("showClock").checked = st.showClock; $("showSearch").checked = st.showSearch;
  for (const id of ["cUp", "cDown", "cAcc"]) $(id).value = st[id];
  $("customBox").hidden = st.pal !== "custom";
  $("glow").checked = st.glow; $("showGrid").checked = st.showGrid; $("usePhoto").checked = st.usePhoto;
  $("photoDim").value = st.photoDim; $("photoDimVal").textContent = st.photoDim + "%";
  $("photoBlur").value = st.photoBlur; $("photoBlurVal").textContent = st.photoBlur ? st.photoBlur + "px" : "off";
}

const RESEED = ["market", "symbol", "customSymbol", "trend", "seed"];
function set(patch, opts = {}) {
  const reseed = Object.keys(patch).some(k => RESEED.includes(k));
  st = { ...st, ...patch };
  if (patch.market) fillSymbols();
  store.save();
  if (reseed) resetSim(); else applySettings();
  if (!opts.typing) syncPanel();
  else if ("pal" in patch) { $("customBox").hidden = st.pal !== "custom"; document.querySelectorAll(".swatch").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pal === st.pal))); }
  syncOverlays();
  if (!opts.typing || "name" in patch || "company" in patch) thumbsSoon();
  kick();
}
let thumbTimer = 0;
function thumbsSoon() { clearTimeout(thumbTimer); thumbTimer = setTimeout(thumbs, 250); }

function bind() {
  $("gear").addEventListener("click", () => { $("panel").hidden = !$("panel").hidden; });
  $("close").addEventListener("click", () => { $("panel").hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape") $("panel").hidden = true; });
  $("market").addEventListener("change", e => set({ market: e.target.value, customSymbol: "" }));
  $("symbol").addEventListener("change", e => set({ symbol: e.target.value, customSymbol: "" }));
  $("trend").addEventListener("change", e => set({ trend: e.target.value }));
  $("speed").addEventListener("change", e => set({ speed: Number(e.target.value) }));
  $("quoteIdx").addEventListener("change", e => set({ quoteIdx: Number(e.target.value), customQuote: "" }));
  $("res").addEventListener("change", e => set({ res: e.target.value }));
  $("showQuote").addEventListener("change", e => set({ showQuote: e.target.checked }));
  $("showClock").addEventListener("change", e => set({ showClock: e.target.checked }));
  $("showSearch").addEventListener("change", e => set({ showSearch: e.target.checked }));
  let symTimer = 0;
  $("customSymbol").addEventListener("input", e => { clearTimeout(symTimer); const v = e.target.value; symTimer = setTimeout(() => set({ customSymbol: v }, { typing: true }), 300); });
  for (const id of ["customQuote", "name", "company"]) $(id).addEventListener("input", e => set({ [id]: e.target.value }, { typing: true }));
  $("reseed").addEventListener("click", () => set({ seed: (Math.random() * 1e9) | 0 }));
  $("logoFile").addEventListener("change", e => { const f = e.target.files && e.target.files[0]; if (f) readLogo(f); e.target.value = ""; });
  $("logoRemove").addEventListener("click", () => { st.logo = ""; store.save(); loadLogo(); });
  $("download").addEventListener("click", download);
  document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
  for (const id of ["cUp", "cDown", "cAcc"]) $(id).addEventListener("input", e => set({ [id]: e.target.value, pal: "custom" }, { typing: true }));
  for (const id of ["glow", "showGrid", "usePhoto"]) $(id).addEventListener("change", e => set({ [id]: e.target.checked }));
  $("photoDim").addEventListener("input", e => { $("photoDimVal").textContent = e.target.value + "%"; set({ photoDim: Number(e.target.value) }, { typing: true }); });
  $("photoBlur").addEventListener("input", e => { $("photoBlurVal").textContent = e.target.value + "px"; set({ photoBlur: Number(e.target.value) }, { typing: true }); });
  $("photoFile").addEventListener("change", e => { const f = e.target.files && e.target.files[0]; if (f) readPhoto(f); e.target.value = ""; });
  $("photoRemove").addEventListener("click", () => { store.savePhoto(""); loadPhoto(""); });
  $("copyLive").addEventListener("click", copyLive);
  $("search").addEventListener("submit", e => {
    e.preventDefault(); const text = $("q").value.trim();
    if (text && HAS_SEARCH) chrome.search.query({ text, disposition: "CURRENT_TAB" });
  });
}

function showTab(name) {
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === name)));
  document.querySelectorAll(".page").forEach(p => { p.hidden = p.dataset.page !== name; });
  try { localStorage.setItem("algoali.tab", name); } catch (e) {}
}

/* ---------- saving ---------- */
function exportSize() {
  if (st.res !== "auto") return st.res.split("x").map(Number);
  const dpr = window.devicePixelRatio || 1;
  let w = Math.round(screen.width * dpr), h = Math.round(screen.height * dpr);
  if (!w || !h) return [1920, 1080];
  if (h > w) [w, h] = [h, w];
  return [w, h];
}
function status(msg) { const s = $("status"); s.textContent = msg; clearTimeout(status.t); status.t = setTimeout(() => { s.textContent = ""; }, 5000); }
async function download() {
  const [W, H] = exportSize();
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const t = performance.now() - t0;
  AW.drawFrame(c.getContext("2d"), W, H, sim, t);
  const blob = await new Promise(r => c.toBlob(r, "image/png"));
  if (!blob) { status("Could not make the image. Try a smaller size."); return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `algoali-${st.style}-${st.pal}-${W}x${H}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  status(`Saved ${W} × ${H}.`);
}
async function copyLive() {
  const link = liveLink();
  try { await navigator.clipboard.writeText(link); status(st.logo ? "Link copied. The logo stays on this device, so the live wallpaper shows your initials." : "Link copied."); }
  catch (e) { prompt("Copy this link:", link); }
}

/* ---------- start ---------- */
async function init() {
  if (LIVE) document.body.classList.add("live");
  const saved = LIVE ? null : await store.get();
  if (saved) st = { ...st, ...saved };
  if (LIVE) st = { ...st, showClock: false, ...fromLink() };
  try {
    await Promise.all([
      document.fonts.load('700 40px "Chakra Petch"'), document.fonts.load('600 40px "Chakra Petch"'),
      document.fonts.load('500 20px "IBM Plex Mono"'),
    ]);
  } catch (e) {}
  resetSim();
  if (!LIVE) {
    buildPanel(); syncPanel(); bind(); loadLogo();
    loadPhoto(await store.get(PHOTO_KEY));
    let tab = "design"; try { tab = localStorage.getItem("algoali.tab") || "design"; } catch (e) {}
    showTab(tab);
    $("searchRow").hidden = !HAS_SEARCH;
    // On the website the panel is the point, so start with it open on wide screens.
    if (!EXT && innerWidth > 900 && !saved) $("panel").hidden = false;
  }
  syncOverlays(); tickClock(); setInterval(tickClock, 5000);
  addEventListener("resize", kick);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { lastDraw = 0; kick(); } });
  kick();
}
init();
})();
