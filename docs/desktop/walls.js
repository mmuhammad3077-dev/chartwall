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
};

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
];
const SPEED_MS = { 1: 2600, 2: 1400, 3: 700 };

const DEFAULTS = { style: "candles", pal: "neon", market: "crypto", symbol: "BTC/USDT", customSymbol: "", trend: "bull", speed: 2, quoteIdx: 0, customQuote: "", showQuote: true, name: "", company: "", seed: 20261130 };

let st = { ...DEFAULTS };
let logoImg = null;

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
  const key = [W, H, st.pal, st.seed].join("|");
  if (bgCache.key !== key) {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g0 = c.getContext("2d");
    const rng = mulberry32(st.seed ^ 0x5bd1e995), M = Math.max(W, H);
    g0.fillStyle = P.bg; g0.fillRect(0, 0, W, H);
    const g = g0.createRadialGradient(W * 0.72, H * 0.6, 0, W * 0.72, H * 0.6, M * 0.75);
    g.addColorStop(0, rgba(P.bg2, 1)); g.addColorStop(1, rgba(P.bg2, 0)); g0.fillStyle = g; g0.fillRect(0, 0, W, H);
    const g2 = g0.createRadialGradient(W * 0.08, H * 0.1, 0, W * 0.08, H * 0.1, M * 0.5);
    g2.addColorStop(0, rgba(P.bg2, 0.5)); g2.addColorStop(1, rgba(P.bg2, 0)); g0.fillStyle = g2; g0.fillRect(0, 0, W, H);
    g0.strokeStyle = rgba(P.hl, 0.045); g0.lineWidth = Math.max(1, s);
    const step = 80 * s; g0.beginPath();
    for (let x = step / 2; x < W; x += step) { g0.moveTo(x, 0); g0.lineTo(x, H); }
    for (let y = step / 2; y < H; y += step) { g0.moveTo(0, y); g0.lineTo(W, y); }
    g0.stroke();
    const n = Math.round(W * H / 1400);
    for (let i = 0; i < n; i++) { g0.fillStyle = rgba(P.ink, rng() * 0.035); g0.fillRect(rng() * W, rng() * H, s * 1.5, s * 1.5); }
    const v = g0.createRadialGradient(W / 2, H / 2, M * 0.2, W / 2, H / 2, M * 0.62);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.55)"); g0.fillStyle = v; g0.fillRect(0, 0, W, H);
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

const RENDER = { candles: renderCandles, terminal: renderTerminal, depth: renderDepth, heatmap: renderHeatmap, fib: renderFib, quote: renderQuote };

function drawFrame(ctx, W, H, sim, t) {
  const P = PALETTES[st.pal] || PALETTES.neon, s = Math.min(W / 1920, H / 1080);
  drawBg(ctx, W, H, P, s);
  ctx.save(); (RENDER[st.style] || renderCandles)(ctx, W, H, P, s, mulberry32(st.seed), sim.info, sim, t); ctx.restore();
  ctx.save(); drawMark(ctx, W, H, P, s); ctx.restore();
}

root.AlgoWalls = {
  PALETTES, MARKETS, QUOTES, STYLES, DEFAULTS, SPEED_MS,
  get settings() { return st; },
  setSettings(next) { st = { ...DEFAULTS, ...next }; },
  setLogo(img) { logoImg = img || null; },
  makeSim, stepSim, drawFrame, moving,
};
})(typeof window !== "undefined" ? window : this);
