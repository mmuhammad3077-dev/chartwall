/* Algo Ali Walls: desktop wallpaper engine.
   Landscape versions of the phone app's six styles (candles, terminal, order book, heatmap,
   Fibonacci, quote). Used by the web studio, the Chrome new-tab extension and live-wallpaper mode.
   Prices are generated for design only. They are not live market data. */
(function (root) {
"use strict";

const PALETTES = {
  neon:   { name: "Neon",   bg: "#04070a", bg2: "#06231a", up: "#16f29a", down: "#ff3b5c", ink: "#e9f6f0", dim: "#5f7d73", hl: "#16f29a" },
  gold:   { name: "Gold",   bg: "#0a0806", bg2: "#241906", up: "#f2c14e", down: "#d9483b", ink: "#f6ecd6", dim: "#857457", hl: "#f2c14e" },
  ice:    { name: "Ice",    bg: "#050912", bg2: "#0b2142", up: "#45d4ff", down: "#ff6f91", ink: "#e4f3ff", dim: "#5d7598", hl: "#45d4ff" },
  violet: { name: "Violet", bg: "#08060f", bg2: "#22123f", up: "#a98bff", down: "#ff5fa2", ink: "#f0eaff", dim: "#706594", hl: "#a98bff" },
  mono:   { name: "Mono",   bg: "#000000", bg2: "#1a1a1a", up: "#f4f4f4", down: "#707070", ink: "#ffffff", dim: "#6c6c6c", hl: "#ffffff" },
  crimson:{ name: "Crimson",bg: "#0b0405", bg2: "#2a070d", up: "#ff4d5e", down: "#8a95a5", ink: "#fbeaec", dim: "#8a6167", hl: "#ff4d5e" },
  ocean:  { name: "Ocean",  bg: "#02090b", bg2: "#053238", up: "#2ee6c5", down: "#ff8a5c", ink: "#e2fbf7", dim: "#5b8580", hl: "#2ee6c5" },
  sunset: { name: "Sunset", bg: "#0c0507", bg2: "#3a1410", up: "#ffb347", down: "#ff4f81", ink: "#fff0e6", dim: "#8f6a63", hl: "#ff7a45" },
  matrix: { name: "Matrix", bg: "#000400", bg2: "#012a06", up: "#3cff5a", down: "#c8ff3c", ink: "#d8ffd8", dim: "#3f7a45", hl: "#3cff5a" },
  rose:   { name: "Rose",   bg: "#0d070a", bg2: "#331522", up: "#ff9ec4", down: "#9e9bff", ink: "#ffeef5", dim: "#8a6777", hl: "#ff9ec4" },
  cosmic: { name: "Cosmic", bg: "#05030f", bg2: "#1a0f3d", up: "#5cf2ff", down: "#ff5fd2", ink: "#eef0ff", dim: "#6f6a99", hl: "#8f7bff" },
  miami:  { name: "Miami",  bg: "#0a0214", bg2: "#2a0a3f", up: "#2ef2ff", down: "#ff3d8b", ink: "#fff0fb", dim: "#9a6b9e", hl: "#ff3fd2" },
  paper:  { name: "Paper",  bg: "#f3f0e8", bg2: "#ffffff", up: "#0f9d6b", down: "#d6334c", ink: "#16191d", dim: "#7b7f84", hl: "#0f9d6b" },
};

// "Custom": the user picks up, down and accent colors; the rest is derived from the accent.
function darken(h, k) { return "#" + hexRgb(h).map(v => Math.round(v * k).toString(16).padStart(2, "0")).join(""); }
function customPalette() {
  const acc = st.cAcc || "#16f29a";
  return { name: "Custom", bg: darken(acc, 0.035), bg2: darken(acc, 0.16), up: st.cUp || "#16f29a", down: st.cDown || "#ff3b5c", ink: "#eef4f2", dim: mix(acc, "#6b7471", 0.75).replace(/rgb\((\d+),(\d+),(\d+)\)/, (m, r, g, b) => "#" + [r, g, b].map(v => (+v).toString(16).padStart(2, "0")).join("")), hl: acc };
}
function palette() { return st.pal === "custom" ? customPalette() : (PALETTES[st.pal] || PALETTES.neon); }

const MARKETS = {
  crypto: { vol: 0.011, list: [["BTC/USDT",67240],["ETH/USDT",3420],["SOL/USDT",162.4],["BNB/USDT",592.1],["XRP/USDT",0.5862],["DOGE/USDT",0.1534],["ADA/USDT",0.4521],["AVAX/USDT",35.62],["LINK/USDT",15.48],["TON/USDT",6.214],["DOT/USDT",7.105],["LTC/USDT",84.3]] },
  forex:  { vol: 0.0028, list: [["EUR/USD",1.08423],["GBP/USD",1.27154],["USD/JPY",151.284],["XAU/USD",2348.6],["AUD/USD",0.66118],["USD/CAD",1.36042],["USD/CHF",0.90514],["NZD/USD",0.60247],["EUR/JPY",164.022],["GBP/JPY",192.371],["USD/PKR",278.45],["EUR/GBP",0.85267]] },
  stocks: { vol: 0.008, list: [["AAPL",189.84],["NVDA",121.36],["TSLA",241.2],["MSFT",421.9],["AMZN",184.7],["META",503.1],["GOOGL",171.3],["AMD",158.6],["NFLX",682.4],["SPY",541.2],["QQQ",468.9],["JPM",198.5]] },
};

const QUOTES = [
  "Patience is a position.",
  "No setup, no trade.",
  "Risk first. Profit later.",
  "Protect the capital. The rest follows.",
  "Cut losers fast. Let winners breathe.",
  "The chart doesn't care how you feel.",
  "One clean trade beats ten forced ones.",
  "Stop loss is not optional.",
  "Discipline compounds.",
  "Sabr karo, setup aayega.",
  "Loss chhota rakho, game lamba khelo.",
];

const STYLES = [
  ["candles", "Candles"], ["terminal", "Terminal"], ["depth", "Order book"],
  ["heatmap", "Heatmap"], ["fib", "Fibonacci"], ["quote", "Quote"],
  ["line", "Big line"], ["cards", "Watchlist"],
  ["hud", "Quant HUD"], ["vortex", "Vortex"], ["flow", "Light flow"],
  ["galaxy", "Galaxy"], ["city", "Neon City"],
];
const SPEED_MS = { 1: 2600, 2: 1400, 3: 700 };

const DEFAULTS = { style: "candles", pal: "neon", market: "crypto", symbol: "BTC/USDT", customSymbol: "", trend: "bull", speed: 2, quoteIdx: 0, customQuote: "", showQuote: true, name: "", company: "", seed: 20261130,
  cUp: "#16f29a", cDown: "#ff3b5c", cAcc: "#16f29a", usePhoto: true, photoDim: 55, photoBlur: 0, showGrid: true, glow: true };

let st = { ...DEFAULTS };
let logoImg = null;
let photoImg = null, photoId = 0;

/* ---------- helpers ---------- */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgba(h, a) { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; }
function mix(h1, h2, t) { const a = hexRgb(h1), b = hexRgb(h2); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function decimals(p, market) { if (market === "forex") return p > 50 ? 3 : 5; if (p >= 1) return 2; return 4; }
function fmt(p, market) { const d = decimals(p, market); return p.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); }
function pct(v) { return (v >= 0 ? "+" : "") + (v * 100).toFixed(2) + "%"; }
function rr(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function font(w, size, fam) { return `${w} ${Math.round(size)}px ${fam}`; }
function spaced(text) { return text.split("").join(String.fromCharCode(8202)); }
const F_DISP = '"Chakra Petch", "Rajdhani", sans-serif';
const F_MONO = '"IBM Plex Mono", ui-monospace, monospace';

function series(rng, n, base, vol, trend) {
  const drift = trend === "bull" ? 0.16 : trend === "bear" ? -0.16 : 0;
  let p = base * (trend === "bull" ? 0.96 : trend === "bear" ? 1.04 : 1);
  const start = p, out = [];
  for (let i = 0; i < n; i++) {
    const o = p;
    let r = (rng() - 0.5) * 2 * vol + drift * vol;
    if (trend === "range") r += (start - p) / start * 0.25;
    const c = o * (1 + r);
    const h = Math.max(o, c) * (1 + rng() * vol * 0.7);
    const l = Math.min(o, c) * (1 - rng() * vol * 0.7);
    out.push({ o, h, l, c, v: 0.25 + rng() * (Math.abs(r) / vol + 0.3) });
    p = c;
  }
  return out;
}

function wrapLines(ctx, text, maxW) {
  const words = text.split(/\s+/); const lines = []; let cur = "";
  for (const w of words) { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

function ctxInfo() {
  const m = MARKETS[st.market] || MARKETS.crypto;
  const sym = (st.customSymbol || "").trim().toUpperCase() || st.symbol;
  const found = m.list.find(t => t[0] === sym);
  const base = found ? found[1] : m.list[0][1];
  const quote = (st.customQuote || "").trim() || QUOTES[st.quoteIdx] || QUOTES[0];
  return { m, sym, base, quote };
}

/* ---------- market simulation (same model as the phone app) ---------- */
const VISIBLE = 64;
function makeSim() {
  const info = ctxInfo(), seed = st.seed;
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const hist = series(mulberry32(seed), VISIBLE + 14, info.base, info.m.vol, st.trend);
  const sim = { rng, info, done: hist.slice(-VISIBLE), idx: 0, cur: null, lo: 0, hi: 0, f: 0 };
  newCandle(sim);
  const r = rangeOf(sim); sim.lo = r[0]; sim.hi = r[1];
  return sim;
}
function newCandle(sim) {
  const { rng, info } = sim, vol = info.m.vol;
  const o = sim.cur ? sim.cur.c : sim.done[sim.done.length - 1].c;
  const drift = st.trend === "bull" ? 0.16 : st.trend === "bear" ? -0.16 : 0;
  const r = (rng() - 0.5) * 2 * vol + drift * vol + (info.base - o) / info.base * 0.12;
  sim.cur = { o, h: o, l: o, c: o, v: 0.2, target: r, w1: rng() * 6.28, w2: rng() * 6.28, amp: vol * (0.25 + rng() * 0.4), vmax: 0.3 + rng() * (Math.abs(r) / vol + 0.4) };
}
function stepSim(sim, tMs) {
  const spd = SPEED_MS[st.speed];
  if (!spd) {
    const c = sim.cur; c.c = c.o * (1 + c.target);
    c.h = Math.max(c.o, c.c) * (1 + c.amp * 0.5); c.l = Math.min(c.o, c.c) * (1 - c.amp * 0.5); c.v = c.vmax;
    sim.f = 1; return;
  }
  const n = Math.floor(tMs / spd);
  while (sim.idx < n) {
    const c = sim.cur; c.c = c.o * (1 + c.target); c.h = Math.max(c.h, c.c); c.l = Math.min(c.l, c.c); c.v = c.vmax;
    sim.done.push(c); sim.done.shift(); sim.idx++; newCandle(sim);
  }
  const f = (tMs - n * spd) / spd; sim.f = f;
  const c = sim.cur;
  const wig = Math.sin(f * 9 + c.w1) * Math.sin(f * 3.3 + c.w2) * c.amp * (1 - f * 0.6);
  const price = c.o * (1 + c.target * (f * f * (3 - 2 * f)) + wig);
  c.c = price; c.h = Math.max(c.h, price); c.l = Math.min(c.l, price); c.v = c.vmax * f;
  const r = rangeOf(sim);
  const k = sim.first ? 0.12 : 1; sim.first = true;
  sim.lo += (r[0] - sim.lo) * k; sim.hi += (r[1] - sim.hi) * k;
}
function rangeOf(sim) {
  const all = sim.done.concat(sim.cur ? [sim.cur] : []);
  let lo = Infinity, hi = -Infinity; for (const d of all) { if (d.l < lo) lo = d.l; if (d.h > hi) hi = d.h; }
  const pad = (hi - lo) * 0.08; return [lo - pad, hi + pad];
}
function simCandles(sim) { return sim.done.concat([sim.cur]); }
function moving() { return !!SPEED_MS[st.speed]; }

/* ---------- shared drawing ---------- */
const bgCache = { key: "", canvas: null };
function drawBg(ctx, W, H, P, s) {
  const photo = photoImg && st.usePhoto;
  const key = [W, H, st.pal, st.cUp, st.cDown, st.cAcc, st.seed, photo ? photoId : 0, st.photoDim, st.photoBlur, st.showGrid].join("|");
  if (bgCache.key !== key) {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g0 = c.getContext("2d");
    const rng = mulberry32(st.seed ^ 0x5bd1e995), M = Math.max(W, H);
    g0.fillStyle = P.bg; g0.fillRect(0, 0, W, H);
    if (photo) {
      // The user's own photo, cover-fitted, then darkened with the palette color so the chart stays readable.
      const iw = photoImg.naturalWidth || photoImg.width, ih = photoImg.naturalHeight || photoImg.height;
      const sc = Math.max(W / iw, H / ih), b = st.photoBlur * s;
      g0.save();
      if (b > 0) g0.filter = `blur(${b}px)`;
      const pad = b * 2;
      g0.drawImage(photoImg, (W - iw * sc) / 2 - pad, (H - ih * sc) / 2 - pad, iw * sc + pad * 2, ih * sc + pad * 2);
      g0.restore();
      g0.fillStyle = rgba(P.bg, clamp(st.photoDim, 0, 95) / 100); g0.fillRect(0, 0, W, H);
    } else {
      const g = g0.createRadialGradient(W * 0.72, H * 0.6, 0, W * 0.72, H * 0.6, M * 0.75);
      g.addColorStop(0, rgba(P.bg2, 1)); g.addColorStop(1, rgba(P.bg2, 0)); g0.fillStyle = g; g0.fillRect(0, 0, W, H);
      const g2 = g0.createRadialGradient(W * 0.08, H * 0.1, 0, W * 0.08, H * 0.1, M * 0.5);
      g2.addColorStop(0, rgba(P.bg2, 0.5)); g2.addColorStop(1, rgba(P.bg2, 0)); g0.fillStyle = g2; g0.fillRect(0, 0, W, H);
    }
    if (st.showGrid) {
      g0.strokeStyle = rgba(P.hl, photo ? 0.06 : 0.045); g0.lineWidth = Math.max(1, s);
      const step = 80 * s; g0.beginPath();
      for (let x = step / 2; x < W; x += step) { g0.moveTo(x, 0); g0.lineTo(x, H); }
      for (let y = step / 2; y < H; y += step) { g0.moveTo(0, y); g0.lineTo(W, y); }
      g0.stroke();
    }
    if (!photo) {
      const n = Math.round(W * H / 1400);
      for (let i = 0; i < n; i++) { g0.fillStyle = rgba(P.ink, rng() * 0.035); g0.fillRect(rng() * W, rng() * H, s * 1.5, s * 1.5); }
    }
    const light = hexRgb(P.bg).reduce((a, b) => a + b, 0) > 600;
    const v = g0.createRadialGradient(W / 2, H / 2, M * 0.2, W / 2, H / 2, M * 0.62);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, light ? "rgba(0,0,0,0.12)" : "rgba(0,0,0,0.55)"); g0.fillStyle = v; g0.fillRect(0, 0, W, H);
    bgCache.key = key; bgCache.canvas = c;
  }
  ctx.drawImage(bgCache.canvas, 0, 0);
}

function drawHeader(ctx, P, s, info, x, y, change, tf) {
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  ctx.fillStyle = P.ink; ctx.font = font(700, 92 * s, F_DISP);
  ctx.fillText(info.sym, x, y);
  ctx.font = font(500, 28 * s, F_MONO);
  const c = change >= 0 ? P.up : P.down;
  const t = (change >= 0 ? "▲ " : "▼ ") + pct(change);
  const tw = ctx.measureText("▲ +00.00%").width;
  rr(ctx, x, y + 24 * s, tw + 34 * s, 46 * s, 9 * s); ctx.fillStyle = rgba(c, 0.14); ctx.fill();
  ctx.fillStyle = c; ctx.fillText(t, x + 17 * s, y + 57 * s);
  ctx.fillStyle = P.dim; ctx.fillText(tf, x + tw + 56 * s, y + 57 * s);
}

function hasBrand() { return !!(st.name || st.company || logoImg); }
function initials() {
  const src = (st.company || st.name || "").trim(); if (!src) return "";
  const parts = src.split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : src.slice(0, 2)).toUpperCase();
}
// Logo + name + company, right-aligned so it sits in the top-right corner.
function drawBrand(ctx, P, s, xRight, y) {
  if (!hasBrand()) return;
  const d = 92 * s, top = st.name || st.company, bottom = st.name ? st.company : "";
  ctx.font = font(700, 40 * s, F_DISP); const w1 = top ? ctx.measureText(top).width : 0;
  ctx.font = font(500, 22 * s, F_MONO); const w2 = bottom ? ctx.measureText(spaced(bottom.toUpperCase())).width : 0;
  const tw = Math.max(w1, w2), x = xRight - tw - (tw ? 24 * s : 0) - d;
  const cx = x + d / 2, cy = y + d / 2;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.closePath();
  if (logoImg) {
    ctx.fillStyle = "#ffffff"; ctx.fill(); ctx.clip();
    const iw = logoImg.width, ih = logoImg.height, sc = Math.max(d / iw, d / ih);
    ctx.drawImage(logoImg, cx - iw * sc / 2, cy - ih * sc / 2, iw * sc, ih * sc);
  } else {
    ctx.fillStyle = rgba(P.hl, 0.14); ctx.fill();
    ctx.strokeStyle = P.hl; ctx.lineWidth = 3 * s; ctx.stroke();
    ctx.fillStyle = P.hl; ctx.font = font(700, 38 * s, F_DISP); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(initials(), cx, cy + 2 * s);
  }
  ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.strokeStyle = rgba(P.hl, 0.5); ctx.lineWidth = 2 * s; ctx.stroke(); ctx.restore();
  const tx = x + d + 24 * s; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  if (top) { ctx.font = font(700, 40 * s, F_DISP); ctx.fillStyle = P.ink; ctx.fillText(top, tx, bottom ? cy - 2 * s : cy + 14 * s); }
  if (bottom) { ctx.font = font(500, 22 * s, F_MONO); ctx.fillStyle = P.hl; ctx.fillText(spaced(bottom.toUpperCase()), tx, cy + 32 * s); }
}

// Quote in the bottom-left corner; yBottom is the baseline of its last line.
function drawQuoteLine(ctx, P, s, info, x, yBottom, maxW) {
  if (!st.showQuote) return;
  ctx.font = font(600, 40 * s, F_DISP); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  const lines = wrapLines(ctx, info.quote.toUpperCase(), maxW), lh = 50 * s;
  const y = yBottom - (lines.length - 1) * lh;
  ctx.fillStyle = P.hl; ctx.fillRect(x, y - 34 * s, 5 * s, lines.length * lh - 8 * s);
  ctx.fillStyle = rgba(P.ink, 0.9);
  lines.forEach((ln, i) => ctx.fillText(ln, x + 24 * s, y + i * lh));
}

function drawMark(ctx, W, H, P, s) {
  ctx.font = font(500, 18 * s, F_MONO); ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = rgba(P.ink, 0.38);
  ctx.fillText(spaced("ALGO ALI"), W * 0.955, H * 0.965);
}

function corners(ctx, W, H, P, s, info, withQuote) {
  drawBrand(ctx, P, s, W * 0.94, H * 0.06);
  if (withQuote) drawQuoteLine(ctx, P, s, info, W * 0.08, H * 0.905, W * 0.55);
}

/* ---------- styles ---------- */
function renderCandles(ctx, W, H, P, s, rng, info, sim, t) {
  const x0 = W * 0.08, x1 = W * 0.85, y0 = H * 0.32, y1 = H * 0.71, vy1 = H * 0.8, xe = W * 0.865;
  const data = simCandles(sim), n = VISIBLE;
  const lo = sim.lo, hi = sim.hi;
  const Y = p => y1 - (p - lo) / (hi - lo) * (y1 - y0);
  ctx.font = font(400, 21 * s, F_MONO); ctx.textAlign = "left"; ctx.textBaseline = "middle";
  for (let k = 0; k <= 5; k++) {
    const y = y0 + (y1 - y0) * k / 5, p = hi - (hi - lo) * k / 5;
    ctx.strokeStyle = rgba(P.ink, 0.07); ctx.lineWidth = s; ctx.setLineDash([4 * s, 8 * s]);
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(xe, y); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = P.dim; ctx.fillText(fmt(p, st.market), W * 0.876, y);
  }
  const step = (x1 - x0) / n, bw = step * 0.6, maxV = Math.max(...data.map(d => d.vmax || d.v));
  const shift = moving() ? sim.f * step : step;
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - bw, 0, x1 - x0 + bw * 1.5, H); ctx.clip();
  data.forEach((d, i) => {
    const x = x0 + step * (i + 0.5) - shift, up = d.c >= d.o, col = up ? P.up : P.down;
    ctx.globalAlpha = clamp((x - x0 + bw) / (step * 2), 0, 1);
    ctx.fillStyle = rgba(col, 0.22);
    const vh = d.v / maxV * (vy1 - y1 - 24 * s); ctx.fillRect(x - bw / 2, vy1 - vh, bw, vh);
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.beginPath(); ctx.moveTo(x, Y(d.h)); ctx.lineTo(x, Y(d.l)); ctx.stroke();
    const top = Y(Math.max(d.o, d.c)), bh = Math.max(2 * s, Math.abs(Y(d.o) - Y(d.c)));
    if (i === data.length - 1) { ctx.shadowColor = col; ctx.shadowBlur = 28 * s; }
    ctx.fillStyle = col; ctx.fillRect(x - bw / 2, top, bw, bh); ctx.shadowBlur = 0;
  });
  ctx.globalAlpha = 1;
  const k = 2 / (9 + 1); let e = data[0].c; ctx.beginPath();
  data.forEach((d, i) => { e = d.c * k + e * (1 - k); const x = x0 + step * (i + 0.5) - shift; i ? ctx.lineTo(x, Y(e)) : ctx.moveTo(x, Y(e)); });
  ctx.strokeStyle = rgba(P.ink, 0.55); ctx.lineWidth = 2.4 * s; ctx.stroke();
  ctx.restore();
  const last = data[data.length - 1], ly = Y(last.c), lc = last.c >= last.o ? P.up : P.down;
  ctx.strokeStyle = rgba(lc, 0.7); ctx.setLineDash([10 * s, 8 * s]); ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(xe, ly); ctx.stroke(); ctx.setLineDash([]);
  ctx.font = font(600, 23 * s, F_MONO); const lt = fmt(last.c, st.market), lw = ctx.measureText(lt).width;
  rr(ctx, W * 0.869, ly - 21 * s, lw + 24 * s, 42 * s, 6 * s); ctx.fillStyle = lc; ctx.fill();
  ctx.fillStyle = P.bg; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText(lt, W * 0.869 + 12 * s, ly + 1);
  drawHeader(ctx, P, s, info, x0, H * 0.2, last.c / data[0].o - 1, "1H · EMA 9");
  corners(ctx, W, H, P, s, info, true);
}

function wob(t, i, a) { return Math.sin(t / 900 + i * 2.1) * Math.sin(t / 2300 + i * 0.7) * a; }

function renderTerminal(ctx, W, H, P, s, rng, info, sim, t) {
  const x0 = W * 0.08, x1 = W * 0.6, tw = x1 - x0;
  const cLast = x0 + tw * 0.5, cChg = x0 + tw * 0.7, sx0 = x0 + tw * 0.76;
  let y = H * 0.2;
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  ctx.font = font(600, 26 * s, F_MONO); ctx.fillStyle = P.hl;
  ctx.fillText("▌MARKET WATCH", x0, y);
  ctx.fillStyle = P.dim; ctx.textAlign = "right"; ctx.fillText(st.market.toUpperCase() + " · 24H", x1, y);
  y += 50 * s;
  ctx.font = font(500, 20 * s, F_MONO); ctx.fillStyle = P.dim;
  ctx.textAlign = "left"; ctx.fillText("SYMBOL", x0, y);
  ctx.textAlign = "right"; ctx.fillText("LAST", cLast, y); ctx.fillText("CHG", cChg, y);
  ctx.textAlign = "left"; ctx.fillText("TREND", sx0, y);
  y += 16 * s; ctx.fillStyle = rgba(P.ink, 0.12); ctx.fillRect(x0, y, tw, s * 2);
  const list = [...info.m.list]; const iSel = list.findIndex(q => q[0] === info.sym);
  if (iSel > 0) list.unshift(list.splice(iSel, 1)[0]);
  else if (iSel < 0) list.unshift([info.sym, info.base]);
  const rowH = H * 0.046, mv = moving();
  let selLast = 0, selCh = 0;
  list.slice(0, 12).forEach((q, i) => {
    let cl;
    if (i === 0) cl = simCandles(sim).slice(-24).map(d => d.c);
    else {
      const r2 = mulberry32(st.seed + i * 977);
      const d = series(r2, 24, q[1], info.m.vol, r2() < 0.5 ? "bull" : "bear");
      cl = d.map(z => z.c);
      if (mv) cl[cl.length - 1] *= 1 + wob(t, i, info.m.vol * 0.8);
    }
    const last = cl[cl.length - 1], ch = last / cl[0] - 1, col = ch >= 0 ? P.up : P.down;
    if (i === 0) { selLast = last; selCh = ch; }
    const ry = y + rowH * (i + 0.5) + 8 * s;
    if (i === 0) { ctx.fillStyle = rgba(P.hl, 0.1); ctx.fillRect(x0 - 12 * s, ry - rowH / 2, tw + 24 * s, rowH); ctx.fillStyle = P.hl; ctx.fillRect(x0 - 12 * s, ry - rowH / 2, 5 * s, rowH); }
    ctx.textBaseline = "middle";
    ctx.font = font(i === 0 ? 600 : 500, 26 * s, F_MONO);
    ctx.fillStyle = P.ink; ctx.textAlign = "left"; ctx.fillText(q[0].replace("/USDT", ""), x0 + 8 * s, ry);
    ctx.textAlign = "right"; ctx.fillText(fmt(last, st.market), cLast, ry);
    ctx.fillStyle = col; ctx.fillText(pct(ch), cChg, ry);
    const sh = rowH * 0.5, mn = Math.min(...cl), mx = Math.max(...cl);
    ctx.beginPath(); cl.forEach((v, j) => { const px = sx0 + (x1 - sx0) * j / (cl.length - 1), py = ry + sh / 2 - (v - mn) / (mx - mn || 1) * sh; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.strokeStyle = col; ctx.lineWidth = 2 * s; ctx.stroke();
    ctx.fillStyle = rgba(P.ink, 0.05); ctx.fillRect(x0, ry + rowH / 2, tw, s);
  });
  // Right panel: the selected symbol, big, and the quote typed at a prompt.
  const rx = W * 0.67, rw = W * 0.27;
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.font = font(600, 24 * s, F_MONO); ctx.fillStyle = P.dim; ctx.fillText("> " + info.sym, rx, H * 0.34);
  ctx.font = font(700, 84 * s, F_DISP); ctx.fillStyle = P.ink; ctx.fillText(fmt(selLast, st.market), rx, H * 0.34 + 92 * s);
  ctx.font = font(600, 28 * s, F_MONO); ctx.fillStyle = selCh >= 0 ? P.up : P.down;
  ctx.fillText((selCh >= 0 ? "▲ " : "▼ ") + pct(selCh), rx, H * 0.34 + 140 * s);
  if (st.showQuote) {
    let py = H * 0.34 + 230 * s;
    ctx.font = font(500, 30 * s, F_MONO);
    const lines = wrapLines(ctx, info.quote, rw - 40 * s);
    lines.forEach((ln, i) => { ctx.fillStyle = P.hl; if (i === 0) ctx.fillText(">", rx, py); ctx.fillStyle = P.ink; ctx.fillText(ln, rx + 38 * s, py + i * 44 * s); });
    const lw = ctx.measureText(lines[lines.length - 1]).width;
    if (!mv || Math.floor(t / 530) % 2 === 0) { ctx.fillStyle = P.hl; ctx.fillRect(rx + 50 * s + lw, py + (lines.length - 1) * 44 * s - 28 * s, 16 * s, 34 * s); }
  }
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  for (let yy = 0; yy < H; yy += 5 * s) ctx.fillRect(0, yy, W, 1.6 * s);
  corners(ctx, W, H, P, s, info, false);
}

function renderDepth(ctx, W, H, P, s, rng, info, sim, t) {
  const x0 = W * 0.08, x1 = W * 0.92, yb = H * 0.8, yt = H * 0.44, mid = (x0 + x1) / 2;
  const levels = 60, gap = W * 0.008, mv = moving();
  const side = (o) => { let c = 0; const out = []; for (let i = 0; i < levels; i++) { c += (0.4 + rng() * (i < 8 ? 0.6 : 2.2) + (rng() < 0.08 ? 4 : 0)) * (mv ? 1 + 0.35 * Math.sin(t / 700 + i * 0.9 + o) * Math.sin(t / 1700 + i * 0.4) : 1); out.push(c); } return out; };
  const bids = side(0), asks = side(3);
  const skew = st.trend === "bull" ? 1.25 : st.trend === "bear" ? 0.8 : 1;
  const bidsS = bids.map(v => v * skew);
  const maxC = Math.max(bidsS[levels - 1], asks[levels - 1]) * 1.05;
  const Yv = v => yb - v / maxC * (yb - yt);
  function area(vals, dir, col) {
    const w = (mid - gap - x0) / levels; ctx.beginPath(); ctx.moveTo(mid + dir * gap, yb);
    vals.forEach((v, i) => { const xa = mid + dir * (gap + w * i), xb = mid + dir * (gap + w * (i + 1)); ctx.lineTo(xa, Yv(v)); ctx.lineTo(xb, Yv(v)); });
    ctx.lineTo(mid + dir * (gap + w * levels), yb); ctx.closePath();
    const g = ctx.createLinearGradient(0, yt, 0, yb); g.addColorStop(0, rgba(col, 0.45)); g.addColorStop(1, rgba(col, 0.02));
    ctx.fillStyle = g; ctx.fill();
    ctx.beginPath(); vals.forEach((v, i) => { const xa = mid + dir * (gap + w * i), xb = mid + dir * (gap + w * (i + 1)); i ? ctx.lineTo(xa, Yv(v)) : ctx.moveTo(xa, Yv(v)); ctx.lineTo(xb, Yv(v)); });
    ctx.strokeStyle = col; ctx.lineWidth = 3.2 * s; ctx.shadowColor = col; ctx.shadowBlur = 22 * s; ctx.stroke(); ctx.shadowBlur = 0;
  }
  area(bidsS, -1, P.up); area(asks, 1, P.down);
  ctx.strokeStyle = rgba(P.ink, 0.35); ctx.setLineDash([8 * s, 10 * s]); ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(mid, yt - 30 * s); ctx.lineTo(mid, yb); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = rgba(P.ink, 0.15); ctx.fillRect(x0, yb, x1 - x0, 2 * s);
  const cs = simCandles(sim), price = cs[cs.length - 1].c;
  const tick = info.base * info.m.vol * 0.6;
  ctx.font = font(400, 20 * s, F_MONO); ctx.fillStyle = P.dim; ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let k = -3; k <= 3; k++) { if (!k) continue; const x = mid + k * (mid - x0) / 3.4; ctx.fillText(fmt(price + k * tick * 8, st.market), x, yb + 14 * s); }
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.font = font(600, 26 * s, F_MONO); ctx.fillStyle = P.dim; ctx.fillText(info.sym + "  ·  ORDER BOOK", W / 2, H * 0.2);
  const pc = price >= cs[cs.length - 1].o ? P.ink : P.down;
  ctx.font = font(700, 112 * s, F_DISP); ctx.fillStyle = pc; ctx.fillText(fmt(price, st.market), W / 2, H * 0.2 + 120 * s);
  ctx.font = font(500, 26 * s, F_MONO);
  ctx.fillStyle = P.up; ctx.textAlign = "left"; ctx.fillText("BIDS " + (bidsS[levels - 1] * 12).toFixed(1) + "K", x0, yt - 40 * s);
  ctx.fillStyle = P.down; ctx.textAlign = "right"; ctx.fillText((asks[levels - 1] * 12).toFixed(1) + "K ASKS", x1, yt - 40 * s);
  corners(ctx, W, H, P, s, info, true);
}

function renderHeatmap(ctx, W, H, P, s, rng, info, sim, t) {
  const R = { x: W * 0.08, y: H * 0.235, w: W * 0.84, h: H * 0.58 };
  let list = info.m.list.map(q => q[0]);
  if (!list.includes(info.sym)) list = [info.sym, ...list.slice(0, 11)];
  const bias = st.trend === "bull" ? 0.012 : st.trend === "bear" ? -0.012 : 0;
  const mv = moving();
  const items = list.map((sym, i) => ({ sym, w: sym === info.sym ? 6 : 0.6 + rng() * 3, ch: (rng() - 0.5) * 0.08 + bias + (mv ? wob(t, i, 0.012) : 0) })).sort((a, b) => b.w - a.w);
  const out = [];
  (function split(arr, r) {
    if (arr.length === 1) { out.push({ ...arr[0], r }); return; }
    const total = arr.reduce((a, b) => a + b.w, 0); let acc = 0, k = 0;
    while (k < arr.length - 1 && acc + arr[k].w <= total / 2) { acc += arr[k].w; k++; }
    if (k === 0) { acc = arr[0].w; k = 1; }
    const f = acc / total, a = arr.slice(0, k), b = arr.slice(k);
    if (r.w >= r.h) { split(a, { x: r.x, y: r.y, w: r.w * f, h: r.h }); split(b, { x: r.x + r.w * f, y: r.y, w: r.w * (1 - f), h: r.h }); }
    else { split(a, { x: r.x, y: r.y, w: r.w, h: r.h * f }); split(b, { x: r.x, y: r.y + r.h * f, w: r.w, h: r.h * (1 - f) }); }
  })(items, R);
  const g = 6 * s;
  out.forEach(q => {
    const { x, y, w, h } = q.r, col = q.ch >= 0 ? P.up : P.down, k = clamp(Math.abs(q.ch) / 0.045, 0.15, 1);
    rr(ctx, x + g / 2, y + g / 2, w - g, h - g, 10 * s);
    ctx.fillStyle = mix(P.bg, col, 0.18 + k * 0.5); ctx.fill();
    if (q.sym === info.sym) { ctx.strokeStyle = rgba(P.ink, 0.8); ctx.lineWidth = 3 * s; ctx.stroke(); }
    const m = Math.min(w, h), fs = clamp(m * 0.22, 20 * s, 96 * s);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = font(700, fs, F_DISP); ctx.fillStyle = P.ink;
    const label = q.sym.replace("/USDT", "");
    if (ctx.measureText(label).width < w - 16 * s) {
      ctx.fillText(label, x + w / 2, y + h / 2 - fs * 0.35);
      ctx.font = font(500, fs * 0.55, F_MONO); ctx.fillStyle = rgba(P.ink, 0.85); ctx.fillText(pct(q.ch), x + w / 2, y + h / 2 + fs * 0.5);
    }
  });
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.font = font(600, 26 * s, F_MONO);
  ctx.fillStyle = P.dim; ctx.fillText("HEATMAP · " + st.market.toUpperCase() + " · 24H", R.x, R.y - 24 * s);
  corners(ctx, W, H, P, s, info, true);
}

function renderFib(ctx, W, H, P, s, rng, info, sim, t) {
  const x0 = W * 0.08, x1 = W * 0.76, y0 = H * 0.32, y1 = H * 0.78, xe = W * 0.86;
  const cs = simCandles(sim);
  const d = []; cs.forEach(c => { d.push((c.o + c.c) / 2 + (c.h - c.l) * 0.15); d.push(c.c); });
  const lo = sim.lo, hi = sim.hi;
  const Y = p => y1 - (p - lo) / (hi - lo) * (y1 - y0);
  const step = (x1 - x0) / (d.length - 2), shift = moving() ? sim.f * step * 2 : step * 2;
  const X = i => x0 + step * i - shift + step * 2;
  const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const up = st.trend !== "bear";
  const lp = r => up ? hi - (hi - lo) * r : lo + (hi - lo) * r;
  ctx.fillStyle = rgba(P.hl, 0.09);
  const zA = Y(lp(0.5)), zB = Y(lp(0.618)); ctx.fillRect(x0, Math.min(zA, zB), xe - x0, Math.abs(zB - zA));
  ctx.font = font(500, 21 * s, F_MONO); ctx.textBaseline = "middle"; ctx.textAlign = "left";
  levels.forEach(r => {
    const y = Y(lp(r)), gold = r === 0.618 || r === 0.5;
    ctx.strokeStyle = rgba(gold ? P.hl : P.ink, gold ? 0.6 : 0.18); ctx.lineWidth = (gold ? 2.4 : 1.4) * s;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(xe, y); ctx.stroke();
    ctx.fillStyle = gold ? P.hl : P.dim; ctx.fillText(r.toFixed(3), W * 0.872, y - 13 * s);
    ctx.fillStyle = rgba(P.ink, 0.6); ctx.fillText(fmt(lp(r), st.market), W * 0.872, y + 13 * s);
  });
  ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, x1 - x0 + 30 * s, H); ctx.clip();
  ctx.beginPath(); d.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)));
  ctx.lineTo(X(d.length - 1), y1); ctx.lineTo(X(0), y1); ctx.closePath();
  const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, rgba(P.up, 0.25)); g.addColorStop(1, rgba(P.up, 0));
  ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); d.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)));
  ctx.strokeStyle = P.up; ctx.lineWidth = 3.6 * s; ctx.shadowColor = P.up; ctx.shadowBlur = 20 * s; ctx.stroke(); ctx.shadowBlur = 0;
  ctx.restore();
  const lx = X(d.length - 1), ly = Y(d[d.length - 1]);
  const pulse = moving() ? 1 + 0.35 * Math.sin(t / 260) : 1;
  ctx.fillStyle = P.ink; ctx.beginPath(); ctx.arc(lx, ly, 8 * s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(P.up, 0.4); ctx.lineWidth = 5 * s; ctx.beginPath(); ctx.arc(lx, ly, 20 * s * pulse, 0, Math.PI * 2); ctx.stroke();
  drawHeader(ctx, P, s, info, x0, H * 0.2, d[d.length - 1] / d[0] - 1, "4H · FIB");
  corners(ctx, W, H, P, s, info, true);
}

function renderQuote(ctx, W, H, P, s, rng, info, sim, t) {
  const x = W * 0.08, maxW = W * 0.66;
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  let fs = 128 * s; ctx.font = font(700, fs, F_DISP);
  let lines = wrapLines(ctx, info.quote.toUpperCase(), maxW);
  while (lines.length > 3 && fs > 64 * s) { fs -= 8 * s; ctx.font = font(700, fs, F_DISP); lines = wrapLines(ctx, info.quote.toUpperCase(), maxW); }
  const lh = fs * 1.02; const y = H * 0.3 + fs * 0.4;
  lines.forEach((ln, i) => { ctx.fillStyle = i === lines.length - 1 ? P.hl : P.ink; ctx.fillText(ln, x, y + i * lh); });
  ctx.fillStyle = P.hl; ctx.fillRect(x, y + (lines.length - 1) * lh + 50 * s, 90 * s, 6 * s);
  const cs = simCandles(sim), d = cs.map(c => c.c);
  const mn = sim.lo, mx = sim.hi, sy0 = H * 0.66, sy1 = H * 0.8, sx1 = W * 0.92;
  const stp = (sx1 - x) / (d.length - 1), shift = moving() ? sim.f * stp : stp;
  const X = i => x + stp * (i + 1) - shift, Yv = v => sy1 - (v - mn) / (mx - mn || 1) * (sy1 - sy0);
  const col = d[d.length - 1] >= d[0] ? P.up : P.down;
  ctx.save(); ctx.beginPath(); ctx.rect(x, 0, sx1 - x + 20 * s, H); ctx.clip();
  ctx.beginPath(); d.forEach((v, i) => i ? ctx.lineTo(X(i), Yv(v)) : ctx.moveTo(X(i), Yv(v)));
  ctx.strokeStyle = col; ctx.lineWidth = 3 * s; ctx.shadowColor = col; ctx.shadowBlur = 18 * s; ctx.stroke(); ctx.shadowBlur = 0;
  ctx.restore();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(d.length - 1), Yv(d[d.length - 1]), 7 * s, 0, Math.PI * 2); ctx.fill();
  ctx.font = font(500, 26 * s, F_MONO); ctx.fillStyle = P.dim;
  const lbl = info.sym + "   " + fmt(d[d.length - 1], st.market) + "   ";
  ctx.fillText(lbl, x, sy1 + 60 * s);
  ctx.fillStyle = col; ctx.fillText(pct(d[d.length - 1] / d[0] - 1), x + ctx.measureText(lbl).width, sy1 + 60 * s);
  corners(ctx, W, H, P, s, info, false);
}

// A big, calm area chart across the whole screen with the price in large type.
function renderLine(ctx, W, H, P, s, rng, info, sim, t) {
  const x0 = 0, x1 = W, y0 = H * 0.42, y1 = H * 0.86;
  const cs = simCandles(sim), d = cs.map(c => c.c);
  const lo = sim.lo, hi = sim.hi, Y = v => y1 - (v - lo) / (hi - lo || 1) * (y1 - y0);
  const stp = (x1 - x0) / (d.length - 2), shift = moving() ? sim.f * stp : stp;
  const X = i => x0 + stp * i - shift + stp;
  const col = d[d.length - 1] >= d[0] ? P.up : P.down;
  ctx.beginPath(); d.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)));
  ctx.lineTo(X(d.length - 1), H); ctx.lineTo(X(0), H); ctx.closePath();
  const g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, rgba(col, 0.32)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); d.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)));
  ctx.strokeStyle = col; ctx.lineWidth = 4 * s; if (st.glow) { ctx.shadowColor = col; ctx.shadowBlur = 26 * s; } ctx.stroke(); ctx.shadowBlur = 0;
  const lx = X(d.length - 1), ly = Y(d[d.length - 1]);
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lx, ly, 9 * s, 0, Math.PI * 2); ctx.fill();
  const x = W * 0.08, ch = d[d.length - 1] / d[0] - 1;
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.font = font(600, 28 * s, F_MONO); ctx.fillStyle = P.dim; ctx.fillText(info.sym + "  ·  1D", x, H * 0.18);
  ctx.font = font(700, 150 * s, F_DISP); ctx.fillStyle = P.ink; ctx.fillText(fmt(d[d.length - 1], st.market), x, H * 0.18 + 150 * s);
  ctx.font = font(600, 34 * s, F_MONO); ctx.fillStyle = col; ctx.fillText((ch >= 0 ? "▲ " : "▼ ") + pct(ch), x, H * 0.18 + 210 * s);
  drawBrand(ctx, P, s, W * 0.94, H * 0.06);
  if (st.showQuote) { ctx.font = font(600, 30 * s, F_DISP); ctx.textAlign = "right"; ctx.fillStyle = rgba(P.ink, 0.85); ctx.fillText(info.quote.toUpperCase(), W * 0.94, H * 0.18 + 210 * s); }
}

// Six watchlist cards with a mini chart each.
function renderCards(ctx, W, H, P, s, rng, info, sim, t) {
  const list = [...info.m.list]; const iSel = list.findIndex(q => q[0] === info.sym);
  if (iSel > 0) list.unshift(list.splice(iSel, 1)[0]); else if (iSel < 0) list.unshift([info.sym, info.base]);
  const cols = 3, rows = 2, gx = 28 * s, X0 = W * 0.08, Y0 = H * 0.25, CW = (W * 0.84 - gx * (cols - 1)) / cols, CH = (H * 0.56 - gx) / rows;
  const mv = moving();
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  ctx.font = font(600, 26 * s, F_MONO); ctx.fillStyle = P.hl; ctx.fillText("▌WATCHLIST", X0, Y0 - 34 * s);
  ctx.fillStyle = P.dim; ctx.textAlign = "right"; ctx.fillText(st.market.toUpperCase() + " · 24H", X0 + W * 0.84, Y0 - 34 * s);
  list.slice(0, 6).forEach((q, i) => {
    const x = X0 + (i % cols) * (CW + gx), y = Y0 + Math.floor(i / cols) * (CH + gx);
    let cl;
    if (i === 0) cl = simCandles(sim).slice(-40).map(d => d.c);
    else { const r2 = mulberry32(st.seed + i * 977); cl = series(r2, 40, q[1], info.m.vol, r2() < 0.5 ? "bull" : "bear").map(z => z.c); if (mv) cl[cl.length - 1] *= 1 + wob(t, i, info.m.vol * 0.8); }
    const last = cl[cl.length - 1], ch = last / cl[0] - 1, col = ch >= 0 ? P.up : P.down;
    rr(ctx, x, y, CW, CH, 18 * s); ctx.fillStyle = rgba(P.bg, 0.55); ctx.fill();
    ctx.strokeStyle = i === 0 ? rgba(P.hl, 0.7) : rgba(P.ink, 0.1); ctx.lineWidth = (i === 0 ? 2.5 : 1.5) * s; ctx.stroke();
    const px = x + 30 * s;
    ctx.textAlign = "left"; ctx.font = font(700, 44 * s, F_DISP); ctx.fillStyle = P.ink; ctx.fillText(q[0].replace("/USDT", ""), px, y + 66 * s);
    ctx.font = font(500, 26 * s, F_MONO); ctx.fillStyle = rgba(P.ink, 0.8); ctx.fillText(fmt(last, st.market), px, y + 106 * s);
    ctx.textAlign = "right"; ctx.font = font(600, 26 * s, F_MONO); ctx.fillStyle = col; ctx.fillText(pct(ch), x + CW - 30 * s, y + 66 * s);
    const sx0 = px, sx1 = x + CW - 30 * s, sy0 = y + CH * 0.48, sy1 = y + CH - 26 * s, mn = Math.min(...cl), mx = Math.max(...cl);
    const PX = j => sx0 + (sx1 - sx0) * j / (cl.length - 1), PY = v => sy1 - (v - mn) / (mx - mn || 1) * (sy1 - sy0);
    ctx.beginPath(); cl.forEach((v, j) => j ? ctx.lineTo(PX(j), PY(v)) : ctx.moveTo(PX(j), PY(v)));
    ctx.lineTo(sx1, sy1); ctx.lineTo(sx0, sy1); ctx.closePath();
    const g = ctx.createLinearGradient(0, sy0, 0, sy1); g.addColorStop(0, rgba(col, 0.25)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fill();
    ctx.beginPath(); cl.forEach((v, j) => j ? ctx.lineTo(PX(j), PY(v)) : ctx.moveTo(PX(j), PY(v)));
    ctx.strokeStyle = col; ctx.lineWidth = 3 * s; ctx.stroke();
  });
  corners(ctx, W, H, P, s, info, true);
}

/* ---------- "quant terminal" styles: globe HUD, vortex, light flow ---------- */
function panel(ctx, P, s, x, y, w, h, title) {
  rr(ctx, x, y, w, h, 10 * s); ctx.fillStyle = rgba(P.bg, 0.55); ctx.fill();
  ctx.strokeStyle = rgba(P.ink, 0.12); ctx.lineWidth = 1.2 * s; ctx.stroke();
  if (title) {
    ctx.font = font(500, 15 * s, F_MONO); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = P.hl; ctx.fillText(title.toUpperCase(), x + 14 * s, y + 24 * s);
    ctx.fillStyle = rgba(P.ink, 0.08); ctx.fillRect(x + 14 * s, y + 34 * s, w - 28 * s, s);
  }
}
function gauge(ctx, P, s, cx, cy, r, v, label) {
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  ctx.lineCap = "round";
  ctx.strokeStyle = rgba(P.ink, 0.1); ctx.lineWidth = 7 * s; ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
  ctx.strokeStyle = v >= 0.5 ? P.up : P.down; ctx.beginPath(); ctx.arc(cx, cy, r, a0, a0 + (a1 - a0) * clamp(v, 0, 1)); ctx.stroke();
  ctx.lineCap = "butt";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = font(600, r * 0.5, F_MONO); ctx.fillStyle = P.ink; ctx.fillText((v * 100).toFixed(0), cx, cy);
  ctx.font = font(500, 13 * s, F_MONO); ctx.fillStyle = P.dim; ctx.fillText(label, cx, cy + r + 14 * s);
}
function sparkPath(ctx, vals, x0, y0, x1, y1) {
  const mn = Math.min(...vals), mx = Math.max(...vals);
  ctx.beginPath(); vals.forEach((v, i) => { const x = x0 + (x1 - x0) * i / (vals.length - 1), y = y1 - (v - mn) / (mx - mn || 1) * (y1 - y0); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
}

function renderHud(ctx, W, H, P, s, rng, info, sim, t) {
  const mv = moving(), tt = mv ? t : 0, cs = simCandles(sim), last = cs[cs.length - 1].c, ch = last / cs[0].o - 1;
  const m = 26 * s, top = 92 * s, gx = 16 * s;
  // top bar
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
  ctx.font = font(700, 30 * s, F_DISP); ctx.fillStyle = P.ink;
  const title = ((st.company || st.name || "ALGO ALI").toUpperCase()) + " // QUANT ENGINE";
  ctx.fillText(title, m, 52 * s);
  ctx.font = font(500, 16 * s, F_MONO); ctx.fillStyle = P.dim; ctx.fillText(info.sym + "  ·  " + st.market.toUpperCase() + "  ·  LIVE SIM", m, 76 * s);
  ctx.textAlign = "right"; ctx.font = font(700, 40 * s, F_MONO); ctx.fillStyle = P.hl;
  const bal = 4183903.63 * (1 + ch * 0.6) + (mv ? Math.sin(tt / 700) * 820 : 0);
  ctx.fillText("$" + bal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), W - m, 56 * s);
  ctx.font = font(500, 16 * s, F_MONO); ctx.fillStyle = ch >= 0 ? P.up : P.down; ctx.fillText((ch >= 0 ? "▲ " : "▼ ") + pct(ch) + "  PNL", W - m, 80 * s);
  const colW = W * 0.24, cx0 = m + colW + gx, cw = W - 2 * (m + colW + gx), rx = W - m - colW, bot = H - m;
  // left: watchlist table + volume bars
  const lh = (bot - top - gx) * 0.58;
  panel(ctx, P, s, m, top, colW, lh, "Order flow · watchlist");
  const list = info.m.list.slice(0, 10), rowH = (lh - 50 * s) / list.length;
  list.forEach((q, i) => {
    const r2 = mulberry32(st.seed + i * 131), chg = (r2() - 0.48) * 0.08 + (mv ? wob(tt, i, 0.01) : 0), y = top + 50 * s + rowH * (i + 0.6);
    ctx.font = font(500, 16 * s, F_MONO); ctx.textAlign = "left"; ctx.fillStyle = P.ink; ctx.fillText(q[0].replace("/USDT", ""), m + 14 * s, y);
    ctx.textAlign = "right"; ctx.fillStyle = rgba(P.ink, 0.75); ctx.fillText(fmt(q[1] * (1 + chg), st.market), m + colW * 0.66, y);
    ctx.fillStyle = chg >= 0 ? P.up : P.down; ctx.fillText(pct(chg), m + colW - 14 * s, y);
  });
  const by = top + lh + gx, bh = bot - by;
  panel(ctx, P, s, m, by, colW, bh, "Volume profile");
  const nb = 28, bw = (colW - 28 * s) / nb;
  for (let i = 0; i < nb; i++) {
    const v = 0.2 + 0.8 * Math.abs(Math.sin(i * 1.7 + st.seed) * Math.sin(i * 0.37 + (mv ? tt / 900 : 0)));
    const hh = v * (bh - 60 * s); ctx.fillStyle = rgba(i % 3 ? P.up : P.down, 0.75);
    ctx.fillRect(m + 14 * s + i * bw, by + bh - 14 * s - hh, bw * 0.7, hh);
  }
  // centre: rotating wireframe globe with orbits
  panel(ctx, P, s, cx0, top, cw, bot - top, "Correlation sphere · " + info.sym);
  const gcx = cx0 + cw / 2, gcy = top + (bot - top) * 0.47, R = Math.min(cw, bot - top) * 0.3, rot = tt / 5200, tilt = 0.42;
  const proj = (lat, lon) => { const x = Math.cos(lat) * Math.sin(lon + rot), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon + rot); const y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt); return [gcx + x * R, gcy - y2 * R, z2]; };
  ctx.lineWidth = 1.2 * s;
  for (let k = -5; k <= 5; k++) { const lat = k * Math.PI / 12; ctx.beginPath(); for (let j = 0; j <= 64; j++) { const [x, y, z] = proj(lat, j / 64 * Math.PI * 2); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = rgba(P.hl, 0.4); ctx.stroke(); }
  for (let k = 0; k < 12; k++) { const lon = k * Math.PI / 6; ctx.beginPath(); for (let j = 0; j <= 48; j++) { const [x, y] = proj(-Math.PI / 2 + j / 48 * Math.PI, lon); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = rgba(P.hl, 0.32); ctx.stroke(); }
  // glowing data arcs flying around the sphere
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let a = 0; a < 9; a++) {
    const r3 = mulberry32(st.seed + a * 71), lat0 = (r3() - 0.5) * 2.4, lon0 = r3() * 6.28, lat1 = (r3() - 0.5) * 2.4, lon1 = lon0 + 1 + r3() * 2;
    ctx.beginPath();
    for (let j = 0; j <= 40; j++) { const f = j / 40, lift = 1 + Math.sin(f * Math.PI) * 0.35; const [x, y] = proj(lat0 + (lat1 - lat0) * f, lon0 + (lon1 - lon0) * f); const px = gcx + (x - gcx) * lift, py = gcy + (y - gcy) * lift; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.strokeStyle = rgba(a % 3 ? P.up : P.down, 0.55); ctx.lineWidth = 2.2 * s; if (st.glow) { ctx.shadowColor = a % 3 ? P.up : P.down; ctx.shadowBlur = 14 * s; } ctx.stroke(); ctx.shadowBlur = 0;
  }
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(gcx, gcy, R * (1.25 + k * 0.16), R * (0.32 + k * 0.05), -0.25 + k * 0.2, 0, Math.PI * 2); ctx.strokeStyle = rgba(P.ink, 0.14); ctx.lineWidth = s; ctx.stroke();
    const a = tt / (1400 + k * 600) + k * 2; ctx.fillStyle = P.hl; ctx.beginPath(); ctx.arc(gcx + Math.cos(a) * R * (1.25 + k * 0.16) * Math.cos(-0.25 + k * 0.2) - Math.sin(a) * R * (0.32 + k * 0.05) * Math.sin(-0.25 + k * 0.2), gcy + Math.cos(a) * R * (1.25 + k * 0.16) * Math.sin(-0.25 + k * 0.2) + Math.sin(a) * R * (0.32 + k * 0.05) * Math.cos(-0.25 + k * 0.2), 4 * s, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.textAlign = "center"; ctx.font = font(700, 64 * s, F_DISP); ctx.fillStyle = P.ink; ctx.fillText(fmt(last, st.market), gcx, bot - 70 * s);
  ctx.font = font(500, 18 * s, F_MONO); ctx.fillStyle = ch >= 0 ? P.up : P.down; ctx.fillText((ch >= 0 ? "▲ " : "▼ ") + pct(ch) + "   ·   SHARPE 2.41   ·   DD -3.2%", gcx, bot - 36 * s);
  // right: gauges, equity curve, stats
  const gh = (bot - top - gx * 2) * 0.3;
  panel(ctx, P, s, rx, top, colW, gh, "Risk engine");
  const gr = Math.min(colW / 8, gh * 0.26);
  ["EXPO", "EDGE", "VOL"].forEach((l, i) => gauge(ctx, P, s, rx + colW * (i + 0.5) / 3, top + gh * 0.55, gr, clamp(0.35 + 0.5 * Math.abs(Math.sin(i * 2.3 + st.seed + (mv ? tt / 2600 : 0))), 0, 1), l));
  const ey = top + gh + gx, eh = (bot - top - gx * 2) * 0.38;
  panel(ctx, P, s, rx, ey, colW, eh, "Equity curve");
  const eq = cs.map((c, i) => c.c * (1 + Math.sin(i / 5) * 0.004));
  sparkPath(ctx, eq, rx + 14 * s, ey + 50 * s, rx + colW - 14 * s, ey + eh - 16 * s);
  ctx.strokeStyle = P.up; ctx.lineWidth = 2.4 * s; if (st.glow) { ctx.shadowColor = P.up; ctx.shadowBlur = 12 * s; } ctx.stroke(); ctx.shadowBlur = 0;
  const sy = ey + eh + gx, sh = bot - sy;
  panel(ctx, P, s, rx, sy, colW, sh, "Strategy stats");
  const stats = [["WIN RATE", (58 + Math.sin(st.seed) * 6).toFixed(1) + "%"], ["PROFIT F.", "1.87"], ["TRADES", String(1240 + (mv ? Math.floor(tt / 1400) : 0))], ["AVG R", "+0.64R"], ["LATENCY", (3 + Math.abs(Math.sin(tt / 500)) * 4).toFixed(1) + "ms"]];
  const srh = (sh - 50 * s) / stats.length;
  stats.forEach(([k, v], i) => { const y = sy + 50 * s + srh * (i + 0.6); ctx.font = font(500, 15 * s, F_MONO); ctx.textAlign = "left"; ctx.fillStyle = P.dim; ctx.fillText(k, rx + 14 * s, y); ctx.textAlign = "right"; ctx.fillStyle = P.ink; ctx.fillText(v, rx + colW - 14 * s, y); });
}

const vortexCache = { key: "", pts: null };
function renderVortex(ctx, W, H, P, s, rng, info, sim, t) {
  const mv = moving(), tt = mv ? t : 0, cs = simCandles(sim), last = cs[cs.length - 1].c, ch = last / cs[0].o - 1;
  const cx = W * 0.6, cy = H * 0.5, R = H * 0.38;
  if (vortexCache.key !== String(st.seed)) {
    const r = mulberry32(st.seed ^ 0x2545f491), pts = [];
    for (let i = 0; i < 3600; i++) { const arm = i % 4, f = Math.pow(r(), 0.85); pts.push({ arm, f, j: (r() - 0.5) * (0.35 + f * 0.5), z: r() }); }
    vortexCache.key = String(st.seed); vortexCache.pts = pts;
  }
  const rot = tt / 6000;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (const p of vortexCache.pts) {
    const rr2 = R * (0.04 + p.f * 0.96), a = p.arm * Math.PI / 2 + p.f * 6.2 + p.j - rot * (1.6 - p.f);
    const x = cx + Math.cos(a) * rr2, y = cy + Math.sin(a) * rr2 * 0.92;
    ctx.fillStyle = rgba(p.z > 0.75 ? P.ink : p.arm % 2 ? P.hl : P.up, (1 - p.f) * 0.6 + 0.25);
    const d = (1.6 + (1 - p.f) * 3) * s; ctx.fillRect(x - d / 2, y - d / 2, d, d);
  }
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.32); core.addColorStop(0, rgba(P.ink, 0.6)); core.addColorStop(0.25, rgba(P.hl, 0.45)); core.addColorStop(1, rgba(P.hl, 0));
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, R * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // rotating rings with ticks
  [1.12, 1.24, 1.36].forEach((k, i) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((i % 2 ? -1 : 1) * tt / (4000 + i * 1500));
    ctx.strokeStyle = rgba(P.hl, 0.35 - i * 0.08); ctx.lineWidth = (i === 1 ? 3 : 1.4) * s; ctx.setLineDash(i === 1 ? [40 * s, 14 * s] : [4 * s, 10 * s]);
    ctx.beginPath(); ctx.arc(0, 0, R * k, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    if (i === 2) for (let j = 0; j < 72; j++) { const a = j / 72 * Math.PI * 2, l = j % 6 ? 6 * s : 16 * s; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * k, Math.sin(a) * R * k); ctx.lineTo(Math.cos(a) * (R * k + l), Math.sin(a) * (R * k + l)); ctx.strokeStyle = rgba(P.ink, 0.25); ctx.lineWidth = s; ctx.stroke(); }
    ctx.restore();
  });
  // left column: header and live-looking stats
  drawHeader(ctx, P, s, info, W * 0.08, H * 0.2, ch, "VORTEX · LIQUIDITY");
  const stats = [["PRICE", fmt(last, st.market)], ["FUNDING", (0.0081 + Math.sin(tt / 2000) * 0.002).toFixed(4) + "%"], ["OPEN INT.", "$" + (1.31 + Math.sin(st.seed) * 0.2).toFixed(2) + "B"], ["LIQ. 24H", "$" + (42.6 + Math.sin(tt / 3000) * 3).toFixed(1) + "M"], ["SPREAD", (0.01 + Math.abs(Math.sin(tt / 900)) * 0.02).toFixed(3)]];
  stats.forEach(([k, v], i) => { const y = H * 0.38 + i * 56 * s; ctx.textAlign = "left"; ctx.font = font(500, 18 * s, F_MONO); ctx.fillStyle = P.dim; ctx.fillText(k, W * 0.08, y); ctx.font = font(600, 28 * s, F_MONO); ctx.fillStyle = i === 0 ? P.hl : P.ink; ctx.fillText(v, W * 0.08 + 150 * s, y); });
  // spectrum along the bottom
  const n = 90, bw = (W * 0.84) / n;
  for (let i = 0; i < n; i++) { const v = Math.abs(Math.sin(i * 0.31 + tt / 600) * Math.sin(i * 0.07 + st.seed + tt / 1700)); ctx.fillStyle = rgba(i / n > 0.5 ? P.up : P.hl, 0.5); ctx.fillRect(W * 0.08 + i * bw, H * 0.84 - v * 60 * s, bw * 0.6, v * 60 * s); }
  drawBrand(ctx, P, s, W * 0.94, H * 0.06);
  drawQuoteLine(ctx, P, s, info, W * 0.08, H * 0.92, W * 0.5);
}

function renderFlow(ctx, W, H, P, s, rng, info, sim, t) {
  const mv = moving(), tt = mv ? t : 0, cs = simCandles(sim), d = cs.map(c => c.c), last = d[d.length - 1], ch = last / d[0] - 1;
  const lo = sim.lo, hi = sim.hi, y0 = H * 0.34, y1 = H * 0.78, n = d.length;
  const mid = x => { const f = clamp(x / W, 0, 1) * (n - 1), i = Math.floor(f), k = f - i, a = d[i], b = d[Math.min(n - 1, i + 1)]; return y1 - ((a + (b - a) * k) - lo) / (hi - lo || 1) * (y1 - y0); };
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const strands = 46;
  for (let k = 0; k < strands; k++) {
    const r2 = mulberry32(st.seed + k * 313), ph = r2() * 6.28, amp = (0.3 + r2()) * 70 * s, fq = 0.8 + r2() * 2.2, off = (k / (strands - 1) - 0.5);
    const col = k % 7 === 0 ? P.ink : k % 3 === 0 ? P.down : P.hl;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 8 * s) {
      const u = x / W, spread = 0.25 + 0.75 * Math.abs(Math.sin(u * Math.PI * 1.3 + tt / 4000 + 0.6));
      const y = mid(x) + off * 260 * s * spread + Math.sin(u * fq * 6.28 + ph + tt / (1100 + k * 13)) * amp * spread;
      x === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(col, k % 7 === 0 ? 0.5 : 0.22); ctx.lineWidth = (k % 7 === 0 ? 1.8 : 1.2) * s; ctx.stroke();
  }
  ctx.beginPath(); for (let x = 0; x <= W; x += 6 * s) { const y = mid(x); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.strokeStyle = rgba(P.ink, 0.85); ctx.lineWidth = 2.6 * s; if (st.glow) { ctx.shadowColor = P.hl; ctx.shadowBlur = 24 * s; } ctx.stroke(); ctx.shadowBlur = 0;
  ctx.restore();
  // a scanning cursor that sweeps across
  const sx = mv ? (tt / 9 % (W * 1.2)) - W * 0.1 : W * 0.7;
  const g = ctx.createLinearGradient(sx - 120 * s, 0, sx, 0); g.addColorStop(0, rgba(P.hl, 0)); g.addColorStop(1, rgba(P.hl, 0.12));
  ctx.fillStyle = g; ctx.fillRect(sx - 120 * s, H * 0.28, 120 * s, H * 0.56);
  ctx.fillStyle = rgba(P.hl, 0.6); ctx.fillRect(sx, H * 0.28, 1.5 * s, H * 0.56);
  drawHeader(ctx, P, s, info, W * 0.08, H * 0.2, ch, "ORDER FLOW · STREAMS");
  ctx.textAlign = "right"; ctx.font = font(700, 64 * s, F_DISP); ctx.fillStyle = P.ink; ctx.fillText(fmt(last, st.market), W * 0.92, H * 0.9);
  drawBrand(ctx, P, s, W * 0.94, H * 0.06);
  drawQuoteLine(ctx, P, s, info, W * 0.08, H * 0.905, W * 0.5);
}

/* ---------- space + retro city styles: Galaxy and Neon City ---------- */
// Seeded hash in [0,1) for things that must stay put while the chart scrolls (windows, stars).
function hash01(n) { let x = Math.imul((n | 0) ^ 0x27d4eb2d, 0x165667b1); x ^= x >>> 15; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; return ((x >>> 0) % 100000) / 100000; }

// Deep-space backdrop: coloured nebula clouds along a diagonal band, dust lanes and a still star field.
const nebulaCache = { key: "", canvas: null };
function nebulaLayer(W, H, P, s, portrait) {
  const key = [W, H, st.pal, st.cUp, st.cDown, st.cAcc, st.seed, portrait].join("|");
  if (nebulaCache.key === key) return nebulaCache.canvas;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const r = mulberry32(st.seed ^ 0x6a09e667), M = Math.max(W, H);
  g.fillStyle = mix(P.bg, "#000000", 0.35); g.fillRect(0, 0, W, H);
  const cols = [P.hl, P.down, P.up, "#5b3cff", P.hl, "#ff7ad9"];
  // the band runs from top-left to bottom-right on desktop, from top-right to bottom-left on a phone
  const band = f => portrait ? [W * (0.95 - f * 0.9), H * (0.1 + f * 0.85)] : [W * (0.02 + f * 0.96), H * (0.15 + f * 0.7)];
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i++) {
    const f = r(), [bx, by] = band(f), rad = M * (0.08 + r() * 0.22);
    const x = bx + (r() - 0.5) * M * 0.22, y = by + (r() - 0.5) * M * 0.16;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad), col = cols[i % cols.length];
    gr.addColorStop(0, rgba(col, 0.16 + r() * 0.12)); gr.addColorStop(0.45, rgba(col, 0.06)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.globalCompositeOperation = "source-over";
  for (let i = 0; i < 14; i++) { // dark dust lanes
    const [bx, by] = band(r()), rad = M * (0.04 + r() * 0.1);
    const gr = g.createRadialGradient(bx, by, 0, bx, by, rad); gr.addColorStop(0, "rgba(0,0,0,0.45)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(bx - rad, by - rad, rad * 2, rad * 2);
  }
  const n = Math.round(W * H / 700);
  for (let i = 0; i < n; i++) {
    const inBand = r() < 0.55; let x, y;
    if (inBand) { const [bx, by] = band(r()); x = bx + (r() - 0.5) * M * 0.3; y = by + (r() - 0.5) * M * 0.2; } else { x = r() * W; y = r() * H; }
    const b = Math.pow(r(), 3);
    g.fillStyle = rgba(r() < 0.2 ? P.hl : "#ffffff", 0.15 + b * 0.75);
    const d = (0.8 + b * 2.2) * Math.max(s, 0.6); g.fillRect(x, y, d, d);
  }
  const v = g.createRadialGradient(W / 2, H / 2, M * 0.25, W / 2, H / 2, M * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.6)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
  nebulaCache.key = key; nebulaCache.canvas = c;
  return c;
}

function starFlare(ctx, x, y, r, col, a) {
  ctx.fillStyle = rgba(col, a); ctx.fillRect(x - r * 3, y - r * 0.12, r * 6, r * 0.24); ctx.fillRect(x - r * 0.12, y - r * 3, r * 0.24, r * 6);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba("#ffffff", a)); g.addColorStop(0.3, rgba(col, a * 0.6)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

function twinkles(ctx, W, H, P, s, tt, count, top, bottom) {
  for (let i = 0; i < count; i++) {
    const x = hash01(st.seed + i * 7) * W, y = top + hash01(st.seed + i * 13 + 1) * (bottom - top);
    const a = 0.25 + 0.75 * Math.pow(Math.abs(Math.sin(tt / (700 + hash01(i) * 1600) + i)), 3);
    const d = (1.2 + hash01(i * 3) * 1.8) * s;
    ctx.fillStyle = rgba(i % 5 ? "#ffffff" : P.hl, a); ctx.fillRect(x - d / 2, y - d / 2, d, d);
  }
}

// A planet with an atmosphere and a ring; the back half of the ring goes behind the planet.
function planet(ctx, P, s, cx, cy, R, tt) {
  const ring = (front) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.32); ctx.scale(1, 0.3);
    ctx.beginPath(); if (front) ctx.rect(-R * 3, 0, R * 6, R * 3); else ctx.rect(-R * 3, -R * 3, R * 6, R * 3); ctx.clip();
    [[1.35, 0.1, 0.5], [1.55, 0.05, 0.28], [1.72, 0.07, 0.45], [1.95, 0.025, 0.2]].forEach(([k, w, a]) => {
      ctx.strokeStyle = k > 1.6 ? rgba(P.ink, a) : rgba(mix(P.hl, "#ffffff", 0.45).replace(/rgb\((\d+),(\d+),(\d+)\)/, (m, r, g, b) => "#" + [r, g, b].map(v => (+v).toString(16).padStart(2, "0")).join("")), a + 0.2); ctx.lineWidth = R * w; ctx.beginPath(); ctx.arc(0, 0, R * k, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.restore();
  };
  ring(false);
  const glow = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.35);
  glow.addColorStop(0, rgba(P.hl, 0.35)); glow.addColorStop(1, rgba(P.hl, 0)); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * 1.35, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.5, R * 0.05, cx, cy, R);
  body.addColorStop(0, mix(P.hl, "#ffffff", 0.35)); body.addColorStop(0.35, mix(P.hl, P.bg, 0.45)); body.addColorStop(1, mix(P.bg, "#000000", 0.4));
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  for (let i = 0; i < 7; i++) { // drifting cloud bands
    const y = cy - R + (i + 0.5) * R * 2 / 7 + Math.sin(tt / 3000 + i) * R * 0.02;
    ctx.fillStyle = rgba(i % 2 ? P.down : P.ink, 0.05); ctx.fillRect(cx - R, y, R * 2, R * (0.06 + hash01(i + st.seed) * 0.12));
  }
  const shade = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.7, cy + R * 0.9);
  shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(0.55, "rgba(0,0,0,0.25)"); shade.addColorStop(1, "rgba(0,0,0,0.85)");
  ctx.fillStyle = shade; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();
  ring(true);
}

function shootingStar(ctx, W, H, P, s, tt) {
  const period = 7000, k = Math.floor(tt / period), ph = (tt % period) / 900;
  if (ph > 1) return;
  const x0 = W * (0.35 + hash01(k + st.seed) * 0.6), y0 = H * hash01(k * 3 + 5) * 0.35, len = Math.max(W, H) * 0.35;
  const x = x0 - ph * len, y = y0 + ph * len * 0.45, a = Math.sin(ph * Math.PI);
  const g = ctx.createLinearGradient(x, y, x + 160 * s, y - 72 * s); g.addColorStop(0, rgba("#ffffff", a)); g.addColorStop(1, rgba(P.hl, 0));
  ctx.strokeStyle = g; ctx.lineWidth = 2.5 * s; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 160 * s, y - 72 * s); ctx.stroke(); ctx.lineCap = "butt";
}

// Glowing candles floating in space, with a constellation drawn through every few closes.
function cosmicCandles(ctx, P, s, sim, x0, x1, y0, y1, n) {
  const data = simCandles(sim), lo = sim.lo, hi = sim.hi, Y = p => y1 - (p - lo) / (hi - lo) * (y1 - y0);
  const step = (x1 - x0) / n, bw = step * 0.42, shift = moving() ? sim.f * step : step;
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - step, 0, x1 - x0 + step * 1.5, 1e5); ctx.clip();
  ctx.globalCompositeOperation = "lighter";
  data.forEach((d, i) => {
    const x = x0 + step * (i + 0.5) - shift, col = d.c >= d.o ? P.up : P.down;
    const fade = clamp((x - x0 + bw) / (step * 3), 0, 1) * clamp((x1 + step - x) / (step * 2), 0.6, 1);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = rgba(col, 0.7); ctx.lineWidth = Math.max(1, 1.6 * s);
    ctx.beginPath(); ctx.moveTo(x, Y(d.h)); ctx.lineTo(x, Y(d.l)); ctx.stroke();
    const top = Y(Math.max(d.o, d.c)), bh = Math.max(2 * s, Math.abs(Y(d.o) - Y(d.c)));
    if (st.glow) { ctx.shadowColor = col; ctx.shadowBlur = (i === data.length - 1 ? 34 : 14) * s; }
    ctx.fillStyle = rgba(col, 0.85); ctx.fillRect(x - bw / 2, top, bw, bh); ctx.shadowBlur = 0;
  });
  ctx.globalAlpha = 1;
  // constellation: a star on every 4th close, joined by thin lines
  const pts = [];
  data.forEach((d, i) => { if ((i + Math.round(sim.idx || 0)) % 4 === 0) pts.push([x0 + step * (i + 0.5) - shift, Y(d.c) - 46 * s]); });
  ctx.strokeStyle = rgba(P.ink, 0.35); ctx.lineWidth = 1.2 * s; ctx.setLineDash([2 * s, 6 * s]);
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.setLineDash([]);
  pts.forEach(([x, y], i) => starFlare(ctx, x, y, (i % 3 ? 7 : 11) * s, P.hl, 0.9));
  ctx.restore();
  return { last: data[data.length - 1], first: data[0], Y };
}

function renderGalaxy(ctx, W, H, P, s, rng, info, sim, t) {
  const mv = moving(), tt = mv ? t : 0, photo = photoImg && st.usePhoto;
  const neb = nebulaLayer(W, H, P, s, false);
  ctx.save(); ctx.globalAlpha = photo ? 0.55 : 1;
  const z = 1.04 + Math.sin(tt / 9000) * 0.03; // the nebula slowly breathes
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.rotate(Math.sin(tt / 15000) * 0.02); ctx.drawImage(neb, -W / 2, -H / 2); ctx.restore();
  twinkles(ctx, W, H, P, s, tt, 160, 0, H);
  if (mv) shootingStar(ctx, W, H, P, s, tt);
  planet(ctx, P, s, W * 0.86, H * 0.8, H * 0.17, tt);
  const r = cosmicCandles(ctx, P, s, sim, W * 0.08, W * 0.8, H * 0.34, H * 0.72, VISIBLE);
  const ly = r.Y(r.last.c), lc = r.last.c >= r.last.o ? P.up : P.down;
  ctx.font = font(600, 23 * s, F_MONO); const lt = fmt(r.last.c, st.market), lw = ctx.measureText(lt).width;
  rr(ctx, W * 0.81, ly - 21 * s, lw + 24 * s, 42 * s, 21 * s); ctx.fillStyle = rgba(lc, 0.2); ctx.fill(); ctx.strokeStyle = lc; ctx.lineWidth = 2 * s; ctx.stroke();
  ctx.fillStyle = P.ink; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText(lt, W * 0.81 + 12 * s, ly + 1);
  drawHeader(ctx, P, s, info, W * 0.08, H * 0.2, r.last.c / r.first.o - 1, "GALAXY · 1H");
  corners(ctx, W, H, P, s, info, true);
}

// Synthwave night: gradient sky, striped sun, a skyline whose rooftops are the price, palms and a moving neon grid.
const SKY = ["#05010f", "#1c0738", "#4a0f55", "#a3245f", "#ff6a4d"];
function citySky(ctx, W, hz, photo) {
  const g = ctx.createLinearGradient(0, 0, 0, hz);
  [0, 0.4, 0.72, 0.9, 1].forEach((k, i) => g.addColorStop(k, rgba(SKY[i], photo ? 0.6 : 1)));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz);
}
function retroSun(ctx, s, cx, hz, R, tt) {
  const glow = ctx.createRadialGradient(cx, hz - R * 0.4, R * 0.5, cx, hz - R * 0.4, R * 2);
  glow.addColorStop(0, "rgba(255,80,140,0.35)"); glow.addColorStop(1, "rgba(255,80,140,0)"); ctx.fillStyle = glow; ctx.fillRect(cx - R * 2, hz - R * 2.4, R * 4, R * 2.4);
  ctx.save(); ctx.beginPath();
  const top = hz - R, split = hz - R * 0.55; ctx.rect(cx - R, top, R * 2, split - top);
  // stripes get thicker towards the horizon and slowly slide down
  const off = (tt / 2500) % 1;
  for (let k = 0; k < 9; k++) {
    const f = (k + off) / 9, y = split + f * (hz - split), gap = (1 + f * 9) * R * 0.012, band = (hz - split) / 9 - gap;
    if (band > 0) ctx.rect(cx - R, y, R * 2, band);
  }
  ctx.clip();
  const g = ctx.createLinearGradient(0, top, 0, hz); g.addColorStop(0, "#ffe66d"); g.addColorStop(0.5, "#ff9b4a"); g.addColorStop(1, "#ff2e88");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, hz, R, Math.PI, 0); ctx.fill();
  ctx.restore();
}
function neonGrid(ctx, P, s, W, H, hz, tt) {
  const g = ctx.createLinearGradient(0, hz, 0, H); g.addColorStop(0, "#1a0530"); g.addColorStop(1, "#040009");
  ctx.fillStyle = g; ctx.fillRect(0, hz, W, H - hz);
  ctx.save(); ctx.beginPath(); ctx.rect(0, hz, W, H - hz); ctx.clip();
  ctx.strokeStyle = rgba(P.hl, 0.55); ctx.lineWidth = 1.6 * s; if (st.glow) { ctx.shadowColor = P.hl; ctx.shadowBlur = 10 * s; }
  ctx.beginPath();
  const vx = W / 2, depth = H - hz, off = (tt / 700) % 1;
  for (let i = -24; i <= 24; i++) { ctx.moveTo(vx + i * W * 0.012, hz); ctx.lineTo(vx + i * W * 0.16, H + depth); }
  for (let k = 0; k < 18; k++) { const z = k + 1 - off; if (z <= 0) continue; const y = hz + depth * 0.9 / z; ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke(); ctx.restore();
  const hg = ctx.createLinearGradient(0, hz - 3 * s, 0, hz + 18 * s); hg.addColorStop(0, rgba(P.hl, 0)); hg.addColorStop(0.2, rgba("#ffffff", 0.9)); hg.addColorStop(1, rgba(P.hl, 0));
  ctx.fillStyle = hg; ctx.fillRect(0, hz - 3 * s, W, 21 * s);
}
function backSkyline(ctx, W, hz, s, hMax) {
  ctx.fillStyle = "#2b0b45"; let x = -10;
  for (let i = 0; x < W; i++) { const w = (30 + hash01(st.seed + i * 5) * 60) * s, h = hMax * (0.25 + hash01(i * 11 + 3) * 0.75); ctx.fillRect(x, hz - h, w - 4 * s, h); x += w; }
}
function skyline(ctx, P, s, sim, x0, x1, hz, hMin, hMax, n, tt) {
  const data = simCandles(sim), lo = sim.lo, hi = sim.hi, step = (x1 - x0) / n, shift = moving() ? sim.f * step : step;
  const Hh = p => hMin + (p - lo) / (hi - lo) * (hMax - hMin);
  const tops = [];
  data.forEach((d, i) => {
    const x = x0 + step * i - shift, h = Hh(Math.max(d.o, d.c)), id = Math.floor(d.o * 1e4), w = step * (0.55 + hash01(id) * 0.3);
    const col = d.c >= d.o ? P.up : P.down;
    ctx.fillStyle = "#0b0216"; ctx.fillRect(x, hz - h, w, h);
    // windows: a few lit ones, steady per building; one in a while flickers
    const cols = Math.max(1, Math.floor(w / (9 * s))), rows = Math.floor(h / (14 * s));
    for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
      const hsh = hash01(id + r * 31 + c * 7);
      if (hsh > 0.28) continue;
      const on = hsh < 0.02 ? Math.sin(tt / 300 + id) > 0 : true; if (!on) continue;
      ctx.fillStyle = hsh < 0.1 ? "rgba(120,240,255,0.7)" : "rgba(255,206,120,0.65)";
      ctx.fillRect(x + 3 * s + c * 9 * s, hz - h + r * 14 * s, 4 * s, 6 * s);
    }
    // neon rooftop in the candle's colour; a wick antenna up to the high
    if (st.glow) { ctx.shadowColor = col; ctx.shadowBlur = 14 * s; }
    ctx.fillStyle = col; ctx.fillRect(x, hz - h - 3 * s, w, 3 * s);
    ctx.fillRect(x + w / 2 - 0.8 * s, hz - Hh(d.h), 1.6 * s, Hh(d.h) - h);
    ctx.shadowBlur = 0;
    tops.push([x + w / 2, hz - Hh(d.c), d]);
  });
  return tops;
}
function palm(ctx, s, x, y, h, lean, tt, side) {
  ctx.fillStyle = "#030008"; ctx.strokeStyle = "#030008";
  const tx = x + lean * h, ty = y - h;
  ctx.lineWidth = h * 0.045; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * h * 0.15, y - h * 0.6, tx, ty); ctx.stroke();
  ctx.lineWidth = h * 0.03; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * h * 0.15, y - h * 0.6, tx, ty); ctx.stroke();
  const sway = Math.sin(tt / 1500 + side) * 0.05;
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI / 2 + (k - 4) * 0.42 + sway + (k % 2) * 0.1, L = h * (0.42 + (k % 3) * 0.06);
    const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.6 + L * 0.35 * Math.abs(Math.cos(a));
    const mx = tx + Math.cos(a) * L * 0.5, my = ty + Math.sin(a) * L * 0.5 - L * 0.12;
    const nx = -Math.sin(a) * h * 0.035, ny = Math.cos(a) * h * 0.035;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx + nx, my + ny, ex, ey); ctx.quadraticCurveTo(mx - nx, my - ny, tx, ty); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(tx, ty, h * 0.03, 0, Math.PI * 2); ctx.fill(); ctx.lineCap = "butt";
}
function billboard(ctx, P, s, x, y, info, last, change) {
  const t1 = info.sym, t2 = fmt(last, st.market), col = change >= 0 ? P.up : P.down;
  ctx.font = font(700, 30 * s, F_DISP); const w1 = ctx.measureText(t1).width; ctx.font = font(600, 26 * s, F_MONO); const w2 = ctx.measureText(t2 + " ▲").width;
  const w = Math.max(w1, w2) + 36 * s, h = 92 * s, bx = Math.min(x - w / 2, ctx.canvas.width - w - 10 * s), by = y - h - 26 * s;
  ctx.strokeStyle = "#0b0216"; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, by + h); ctx.stroke();
  rr(ctx, bx, by, w, h, 8 * s); ctx.fillStyle = "rgba(10,2,22,0.85)"; ctx.fill();
  if (st.glow) { ctx.shadowColor = P.hl; ctx.shadowBlur = 18 * s; } ctx.strokeStyle = P.hl; ctx.lineWidth = 2.5 * s; ctx.stroke(); ctx.shadowBlur = 0;
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.font = font(700, 30 * s, F_DISP); ctx.fillStyle = P.ink; ctx.fillText(t1, bx + 18 * s, by + 38 * s);
  ctx.font = font(600, 26 * s, F_MONO); ctx.fillStyle = col; ctx.fillText(t2 + (change >= 0 ? " ▲" : " ▼"), bx + 18 * s, by + 74 * s);
}
function renderCity(ctx, W, H, P, s, rng, info, sim, t) {
  const mv = moving(), tt = mv ? t : 0, photo = photoImg && st.usePhoto, hz = H * 0.66;
  citySky(ctx, W, hz, photo);
  twinkles(ctx, W, H, P, s, tt, 110, 0, hz * 0.6);
  retroSun(ctx, s, W * 0.5, hz, H * 0.3, tt);
  backSkyline(ctx, W, hz, s, H * 0.14);
  const tops = skyline(ctx, P, s, sim, -W * 0.02, W * 1.02, hz, H * 0.03, H * 0.19, VISIBLE + 2, tt);
  // price "tube" across the rooftops
  ctx.save(); ctx.strokeStyle = rgba("#ffffff", 0.85); ctx.lineWidth = 2.2 * s; ctx.lineJoin = "round"; if (st.glow) { ctx.shadowColor = P.hl; ctx.shadowBlur = 18 * s; }
  ctx.beginPath(); tops.forEach(([x, y], i) => i ? ctx.lineTo(x, y - 40 * s) : ctx.moveTo(x, y - 40 * s)); ctx.stroke(); ctx.restore();
  neonGrid(ctx, P, s, W, H, hz, tt);
  const bbX = W * 0.8, bb = tops.reduce((a, b) => Math.abs(b[0] - bbX) < Math.abs(a[0] - bbX) ? b : a), cs = simCandles(sim), last = cs[cs.length - 1].c, ch = last / cs[0].o - 1;
  billboard(ctx, P, s, bb[0], bb[1] - 44 * s, info, last, ch);
  palm(ctx, s, W * 0.04, H * 1.02, H * 0.56, 0.12, tt, 0);
  palm(ctx, s, W * 0.1, H * 1.02, H * 0.42, -0.08, tt, 1);
  palm(ctx, s, W * 0.975, H * 1.02, H * 0.5, -0.1, tt, 2);
  const fade = ctx.createLinearGradient(0, H * 0.78, 0, H); fade.addColorStop(0, "rgba(4,0,9,0)"); fade.addColorStop(1, "rgba(4,0,9,0.8)"); ctx.fillStyle = fade; ctx.fillRect(0, H * 0.78, W, H * 0.22);
  drawHeader(ctx, P, s, info, W * 0.08, H * 0.16, ch, "NIGHT SESSION · 1H");
  corners(ctx, W, H, P, s, info, true);
}

const RENDER = { candles: renderCandles, terminal: renderTerminal, depth: renderDepth, heatmap: renderHeatmap, fib: renderFib, quote: renderQuote, line: renderLine, cards: renderCards, hud: renderHud, vortex: renderVortex, flow: renderFlow, galaxy: renderGalaxy, city: renderCity };

function drawFrame(ctx, W, H, sim, t) {
  const P = palette(), s = Math.min(W / 1920, H / 1080);
  drawBg(ctx, W, H, P, s);
  ctx.save(); (RENDER[st.style] || renderCandles)(ctx, W, H, P, s, mulberry32(st.seed), sim.info, sim, t); ctx.restore();
  if (st.style !== "hud") { ctx.save(); drawMark(ctx, W, H, P, s); ctx.restore(); }
}

root.AlgoWalls = {
  PALETTES, MARKETS, QUOTES, STYLES, DEFAULTS, SPEED_MS,
  get settings() { return st; },
  setSettings(next) { st = { ...DEFAULTS, ...next }; },
  setLogo(img) { logoImg = img || null; },
  setPhoto(img) { photoImg = img || null; photoId++; },
  hasPhoto() { return !!photoImg; },
  palette,
  makeSim, stepSim, drawFrame, moving,
};
})(typeof window !== "undefined" ? window : this);
