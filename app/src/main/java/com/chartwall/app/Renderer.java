package com.chartwall.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/** Draws one wallpaper frame. All sizes are designed on a 1080px-wide phone and scaled by s. */
public final class Renderer {
    private final Typeface disp, dispSemi, mono;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final RectF rect = new RectF();
    private Bitmap bg;
    private String bgKey = "";

    public Renderer(Context ctx) {
        disp = load(ctx, "fonts/ChakraPetch-Bold.ttf", Typeface.DEFAULT_BOLD);
        dispSemi = load(ctx, "fonts/ChakraPetch-SemiBold.ttf", Typeface.DEFAULT_BOLD);
        mono = load(ctx, "fonts/IBMPlexMono-Medium.ttf", Typeface.MONOSPACE);
    }

    private static Typeface load(Context ctx, String asset, Typeface fallback) {
        try { return Typeface.createFromAsset(ctx.getAssets(), asset); } catch (Throwable t) { return fallback; }
    }

    // Per-frame state
    private Canvas c; private int W, H; private float s; private Palette P; private Config cfg; private Sim sim; private long t; private Market mk;

    /* "Big clock" layout: everything designed between 30% and 100% of the height is pushed into the lower part,
       so phones with a huge lock-screen clock (Xiaomi, Realme...) keep the chart readable. */
    private static final float START = 0.545f, K = 0.52f;
    private boolean low;
    /** True while the lock screen is showing. The big-clock layout is only used there, so the home screen gets the full chart. */
    public boolean onLockScreen = true;
    /* "Full screen" layout: the design between 30% and 100% of the height is stretched up to start at 16%,
       so the chart fills the whole phone and the phone's own clock simply sits on top of it. */
    private static final float FULL_START = 0.16f, FULL_K = 0.84f / 0.7f;
    private boolean full;
    private float fy(float f) {
        if (f < 0.3f) return H * f;
        if (low) return H * (START + (f - 0.3f) * K);
        if (full) return H * (FULL_START + (f - 0.3f) * FULL_K);
        return H * f;
    }

    public void draw(Canvas canvas, int width, int height, Config config, Sim simulation, long tMs) {
        c = canvas; W = width; H = height; s = W / 1080f; cfg = config; sim = simulation; t = tMs;
        P = Palette.forConfig(cfg); mk = cfg.marketData(); low = cfg.fit == 1 && onLockScreen; full = cfg.fit == 0;
        drawBg();
        Random rng = new Random(cfg.seed);
        switch (cfg.style) {
            case "terminal": terminal(); break;
            case "depth": depth(rng); break;
            case "heatmap": heatmap(rng); break;
            case "fib": fib(); break;
            case "quote": quote(); break;
            case "line": bigLine(); break;
            case "cards": cards(); break;
            case "hud": hud(); break;
            case "vortex": vortex(); break;
            case "flow": flow(); break;
            case "galaxy": galaxy(); break;
            case "city": city(); break;
            default: candles();
        }
        if (!cfg.pro) watermark();
        p.setShader(null); p.clearShadowLayer(); p.setPathEffect(null); p.setAlpha(255);
    }

    /** Small mark on free wallpapers; Pro removes it. */
    private void watermark() {
        font(mono, 22 * s, Palette.alpha(P.ink, 0.45f), Paint.Align.RIGHT);
        p.setLetterSpacing(0.1f);
        c.drawText("MADE WITH ALGO ALI", W * 0.93f, H * 0.985f - 24 * s, p);
        p.setLetterSpacing(0);
    }

    /* ---------- helpers ---------- */
    private void fill(int color) { p.reset(); p.setAntiAlias(true); p.setStyle(Paint.Style.FILL); p.setColor(color); }
    private void stroke(int color, float w) { p.reset(); p.setAntiAlias(true); p.setStyle(Paint.Style.STROKE); p.setColor(color); p.setStrokeWidth(w); p.setStrokeCap(Paint.Cap.BUTT); }
    private void font(Typeface tf, float size, int color, Paint.Align align) {
        p.reset(); p.setAntiAlias(true); p.setStyle(Paint.Style.FILL); p.setTypeface(tf); p.setTextSize(size); p.setColor(color); p.setTextAlign(align);
    }
    /** y is the vertical centre of the text. */
    private void textMid(String str, float x, float y) {
        Paint.FontMetrics fm = p.getFontMetrics();
        c.drawText(str, x, y - (fm.ascent + fm.descent) / 2f, p);
    }
    private void line(float x0, float y0, float x1, float y1) { c.drawLine(x0, y0, x1, y1, p); }
    private void dashed(float on, float off) { p.setPathEffect(new DashPathEffect(new float[]{on, off}, 0)); }
    private void glow(int color, float r) { p.setShadowLayer(r, 0, 0, color); }
    private static float clamp(float v, float a, float b) { return Math.max(a, Math.min(b, v)); }

    private List<String> wrap(String text, float maxW) {
        String[] words = text.split("\\s+");
        ArrayList<String> lines = new ArrayList<>();
        String cur = "";
        for (String w : words) {
            String tt = cur.isEmpty() ? w : cur + " " + w;
            if (p.measureText(tt) > maxW && !cur.isEmpty()) { lines.add(cur); cur = w; } else cur = tt;
        }
        if (!cur.isEmpty()) lines.add(cur);
        return lines;
    }

    private static float wob(long t, int i, float a) {
        return (float) (Math.sin(t / 900.0 + i * 2.1) * Math.sin(t / 2300.0 + i * 0.7) * a);
    }

    /* ---------- background (cached) ---------- */
    private void drawBg() {
        boolean photo = cfg.photo != null && cfg.usePhoto;
        String key = W + "|" + H + "|" + cfg.pal + "|" + cfg.seed + "|" + cfg.cUp + "|" + cfg.cDown + "|" + cfg.cAcc
                + "|" + (photo ? System.identityHashCode(cfg.photo) + ":" + cfg.photoDim : "-");
        if (bg == null || !key.equals(bgKey)) {
            if (bg != null) bg.recycle();
            bg = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
            Canvas g = new Canvas(bg);
            Paint q = new Paint(Paint.ANTI_ALIAS_FLAG);
            g.drawColor(P.bg);
            if (photo) {
                // The user's photo fills the screen (cover fit), darkened with the palette color so the chart stays readable.
                Bitmap ph = cfg.photo;
                float sc = Math.max(W / (float) ph.getWidth(), H / (float) ph.getHeight());
                Matrix m = new Matrix(); m.setScale(sc, sc);
                m.postTranslate((W - ph.getWidth() * sc) / 2f, (H - ph.getHeight() * sc) / 2f);
                g.drawBitmap(ph, m, new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG));
                q.setColor(Palette.alpha(P.bg, Math.max(0, Math.min(95, cfg.photoDim)) / 100f));
                g.drawRect(0, 0, W, H, q);
            } else {
                q.setShader(new RadialGradient(W * 0.78f, H * 0.58f, W * 1.1f, P.bg2, Palette.alpha(P.bg2, 0), Shader.TileMode.CLAMP));
                g.drawRect(0, 0, W, H, q);
                q.setShader(new RadialGradient(W * 0.1f, H * 0.1f, W * 0.9f, Palette.alpha(P.bg2, 0.5f), Palette.alpha(P.bg2, 0), Shader.TileMode.CLAMP));
                g.drawRect(0, 0, W, H, q);
            }
            q.setShader(null);
            q.setStyle(Paint.Style.STROKE); q.setStrokeWidth(Math.max(1, s)); q.setColor(Palette.alpha(P.hl, 0.045f));
            float step = 90 * s;
            for (float x = step / 2; x < W; x += step) g.drawLine(x, 0, x, H, q);
            for (float y = step / 2; y < H; y += step) g.drawLine(0, y, W, y, q);
            q.setStyle(Paint.Style.FILL);
            Random rng = new Random(cfg.seed ^ 0x5bd1e995L);
            int n = photo ? 0 : Math.round(W * (float) H / 900f);
            for (int i = 0; i < n; i++) {
                q.setColor(Palette.alpha(P.ink, rng.nextFloat() * 0.035f));
                float x = rng.nextFloat() * W, y = rng.nextFloat() * H;
                g.drawRect(x, y, x + s * 1.5f, y + s * 1.5f, q);
            }
            boolean light = Color.red(P.bg) + Color.green(P.bg) + Color.blue(P.bg) > 600;
            q.setShader(new RadialGradient(W / 2f, H / 2f, H * 0.75f, new int[]{0, 0, light ? 0x1F000000 : 0x8C000000}, new float[]{0, 0.33f, 1}, Shader.TileMode.CLAMP));
            g.drawRect(0, 0, W, H, q);
            bgKey = key;
        }
        c.drawBitmap(bg, 0, 0, null);
    }

    /* ---------- shared blocks ---------- */
    private void header(float y, double change, String tf) {
        float x = W * 0.07f;
        font(disp, 96 * s, P.ink, Paint.Align.LEFT);
        c.drawText(cfg.displaySymbol(), x, y, p);
        font(mono, 30 * s, 0, Paint.Align.LEFT);
        int col = change >= 0 ? P.up : P.down;
        String txt = (change >= 0 ? "▲ " : "▼ ") + Market.pct(change);
        float tw = p.measureText("▲ +00.00%");
        p.setColor(Palette.alpha(col, 0.14f));
        rect.set(x, y + 26 * s, x + tw + 36 * s, y + 76 * s);
        c.drawRoundRect(rect, 10 * s, 10 * s, p);
        p.setColor(col); c.drawText(txt, x + 18 * s, y + 62 * s, p);
        p.setColor(P.dim); c.drawText(tf, x + tw + 60 * s, y + 62 * s, p);
    }

    private boolean hasBrand() { return !cfg.name.isEmpty() || !cfg.company.isEmpty() || cfg.logo != null; }

    private String initials() {
        String src = (!cfg.company.isEmpty() ? cfg.company : cfg.name).trim();
        if (src.isEmpty()) return "";
        String[] parts = src.split("\\s+");
        String r = parts.length > 1 ? "" + parts[0].charAt(0) + parts[1].charAt(0) : src.substring(0, Math.min(2, src.length()));
        return r.toUpperCase();
    }

    private void brand(float x, float y) {
        if (!hasBrand()) return;
        float d = 104 * s, cx = x + d / 2, cy = y + d / 2;
        if (cfg.logo != null) {
            Bitmap lg = cfg.logo;
            fill(0xFFFFFFFF); c.drawCircle(cx, cy, d / 2, p);
            BitmapShader sh = new BitmapShader(lg, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            float sc = Math.max(d / lg.getWidth(), d / lg.getHeight());
            Matrix m = new Matrix(); m.setScale(sc, sc);
            m.postTranslate(cx - lg.getWidth() * sc / 2, cy - lg.getHeight() * sc / 2);
            sh.setLocalMatrix(m);
            p.setShader(sh); c.drawCircle(cx, cy, d / 2, p); p.setShader(null);
            stroke(Palette.alpha(P.hl, 0.5f), 2 * s); c.drawCircle(cx, cy, d / 2, p);
        } else {
            fill(Palette.alpha(P.hl, 0.14f)); c.drawCircle(cx, cy, d / 2, p);
            stroke(P.hl, 3 * s); c.drawCircle(cx, cy, d / 2 - 1.5f * s, p);
            font(disp, 44 * s, P.hl, Paint.Align.CENTER); textMid(initials(), cx, cy + 2 * s);
        }
        float tx = x + d + 28 * s;
        String top = !cfg.name.isEmpty() ? cfg.name : cfg.company;
        String bottom = !cfg.name.isEmpty() ? cfg.company : "";
        if (!top.isEmpty()) {
            font(disp, 44 * s, P.ink, Paint.Align.LEFT);
            c.drawText(top, tx, bottom.isEmpty() ? cy + 15 * s : cy - 4 * s, p);
        }
        if (!bottom.isEmpty()) {
            font(mono, 25 * s, P.hl, Paint.Align.LEFT); p.setLetterSpacing(0.12f);
            c.drawText(bottom.toUpperCase(), tx, cy + 36 * s, p);
            p.setLetterSpacing(0);
        }
    }

    private void quoteFooter(float y) {
        float x = W * 0.07f;
        if (hasBrand()) y -= 40 * s;
        if (low) y += 40 * s; // the chart above is squeezed, so give the quote its own room
        if (cfg.showQuote) {
            font(dispSemi, 46 * s, Palette.alpha(P.ink, 0.9f), Paint.Align.LEFT);
            List<String> lines = wrap(cfg.quoteText().toUpperCase(), W * 0.8f);
            for (int i = 0; i < lines.size(); i++) c.drawText(lines.get(i), x + 28 * s, y + i * 58 * s, p);
            fill(P.hl); c.drawRect(x, y - 40 * s, x + 6 * s, y - 40 * s + lines.size() * 58 * s - 10 * s, p);
            y += lines.size() * 58 * s + 10 * s;
        }
        brand(x, y + 6 * s);
    }

    /* ---------- styles ---------- */
    private void candles() {
        float x0 = W * 0.07f, x1 = W * 0.79f, y0 = fy(0.43f), y1 = fy(0.71f), vy1 = fy(0.775f);
        List<Sim.Candle> data = sim.candles();
        double lo = sim.lo, hi = sim.hi;
        font(mono, 24 * s, P.dim, Paint.Align.LEFT);
        for (int k = 0; k <= 5; k++) {
            float y = y0 + (y1 - y0) * k / 5f;
            double pr = hi - (hi - lo) * k / 5.0;
            font(mono, 24 * s, P.dim, Paint.Align.LEFT); textMid(mk.fmt(pr), W * 0.825f, y);
            stroke(Palette.alpha(P.ink, 0.07f), s); dashed(4 * s, 8 * s); line(x0, y, W * 0.81f, y);
        }
        float step = (x1 - x0) / Sim.VISIBLE, bw = step * 0.6f;
        double maxV = 0; for (Sim.Candle d : data) maxV = Math.max(maxV, d.vmax);
        float shift = sim.moving() ? (float) sim.f * step : step;
        c.save(); c.clipRect(x0 - bw, 0, x1 + bw * 0.5f, H);
        for (int i = 0; i < data.size(); i++) {
            Sim.Candle d = data.get(i);
            float x = x0 + step * (i + 0.5f) - shift;
            int col = d.c >= d.o ? P.up : P.down;
            float fade = clamp((x - x0 + bw) / (step * 2), 0, 1);
            fill(Palette.alpha(col, 0.22f * fade));
            float vh = (float) (d.v / maxV) * (vy1 - y1 - 24 * s);
            c.drawRect(x - bw / 2, vy1 - vh, x + bw / 2, vy1, p);
            stroke(Palette.alpha(col, fade), Math.max(1.5f, 2.2f * s));
            line(x, Y(d.h, lo, hi, y0, y1), x, Y(d.l, lo, hi, y0, y1));
            float top = Y(Math.max(d.o, d.c), lo, hi, y0, y1);
            float bh = Math.max(2 * s, Math.abs(Y(d.o, lo, hi, y0, y1) - Y(d.c, lo, hi, y0, y1)));
            fill(Palette.alpha(col, fade));
            if (i == data.size() - 1) glow(col, 30 * s);
            c.drawRect(x - bw / 2, top, x + bw / 2, top + bh, p);
        }
        double k = 2.0 / 10, e = data.get(0).c;
        path.reset();
        for (int i = 0; i < data.size(); i++) {
            e = data.get(i).c * k + e * (1 - k);
            float x = x0 + step * (i + 0.5f) - shift, y = Y(e, lo, hi, y0, y1);
            if (i == 0) path.moveTo(x, y); else path.lineTo(x, y);
        }
        stroke(Palette.alpha(P.ink, 0.55f), 2.5f * s); p.setStrokeJoin(Paint.Join.ROUND); c.drawPath(path, p);
        c.restore();
        Sim.Candle last = data.get(data.size() - 1);
        float ly = Y(last.c, lo, hi, y0, y1);
        int lc = last.c >= last.o ? P.up : P.down;
        stroke(Palette.alpha(lc, 0.7f), 2 * s); dashed(10 * s, 8 * s); line(x0, ly, W * 0.81f, ly);
        font(mono, 26 * s, P.bg, Paint.Align.LEFT);
        String lt = mk.fmt(last.c);
        float lw = p.measureText(lt);
        fill(lc); rect.set(W * 0.815f, ly - 24 * s, W * 0.815f + Math.min(lw + 24 * s, W * 0.18f), ly + 24 * s);
        c.drawRoundRect(rect, 6 * s, 6 * s, p);
        font(mono, 26 * s, P.bg, Paint.Align.LEFT); textMid(lt, W * 0.815f + 12 * s, ly);
        header(fy(0.375f) - (low ? 36 * s : 0), last.c / data.get(0).o - 1, "1H · EMA 9");
        quoteFooter(fy(0.835f));
    }

    private static float Y(double pr, double lo, double hi, float y0, float y1) {
        return (float) (y1 - (pr - lo) / (hi - lo) * (y1 - y0));
    }

    private void terminal() {
        float x0 = W * 0.07f, x1 = W * 0.93f, y = fy(0.34f);
        font(mono, 28 * s, P.hl, Paint.Align.LEFT); c.drawText("▌MARKET WATCH", x0, y, p);
        font(mono, 28 * s, P.dim, Paint.Align.RIGHT); c.drawText(mk.id.toUpperCase() + " · 24H", x1, y, p);
        y += 56 * s;
        font(mono, 22 * s, P.dim, Paint.Align.LEFT); c.drawText("SYMBOL", x0, y, p);
        p.setTextAlign(Paint.Align.RIGHT); c.drawText("LAST", W * 0.58f, y, p); c.drawText("CHG", W * 0.76f, y, p);
        p.setTextAlign(Paint.Align.LEFT); c.drawText("TREND", W * 0.8f, y, p);
        y += 18 * s;
        fill(Palette.alpha(P.ink, 0.12f)); c.drawRect(x0, y, x1, y + 2 * s, p);

        String sym = cfg.displaySymbol();
        ArrayList<String> syms = new ArrayList<>(); ArrayList<Double> prices = new ArrayList<>();
        syms.add(sym); prices.add(cfg.basePrice());
        for (int i = 0; i < mk.symbols.length && syms.size() < 12; i++) {
            if (mk.symbols[i].equalsIgnoreCase(sym)) continue;
            syms.add(mk.symbols[i]); prices.add(mk.prices[i]);
        }
        float rowH = H * 0.037f * (low ? K : 1);
        for (int i = 0; i < syms.size(); i++) {
            double[] cl;
            if (i == 0) {
                List<Sim.Candle> cs = sim.candles();
                List<Sim.Candle> tail = cs.subList(Math.max(0, cs.size() - 24), cs.size());
                cl = new double[tail.size()];
                for (int j = 0; j < cl.length; j++) cl[j] = tail.get(j).c;
            } else {
                Random r2 = new Random(cfg.seed + i * 977L);
                String tr = r2.nextBoolean() ? "bull" : "bear";
                List<Sim.Candle> d = Sim.series(r2, 24, prices.get(i), mk.vol, tr);
                cl = new double[d.size()];
                for (int j = 0; j < cl.length; j++) cl[j] = d.get(j).c;
                if (sim.moving()) cl[cl.length - 1] *= 1 + wob(t, i, (float) mk.vol * 0.8f);
            }
            double last = cl[cl.length - 1], ch = last / cl[0] - 1;
            int col = ch >= 0 ? P.up : P.down;
            float ry = y + rowH * (i + 0.5f) + 8 * s;
            if (i == 0) {
                fill(Palette.alpha(P.hl, 0.1f)); c.drawRect(x0 - 12 * s, ry - rowH / 2, x1 + 12 * s, ry + rowH / 2, p);
                fill(P.hl); c.drawRect(x0 - 12 * s, ry - rowH / 2, x0 - 7 * s, ry + rowH / 2, p);
            }
            font(mono, 29 * s, P.ink, Paint.Align.LEFT); if (i == 0) p.setFakeBoldText(true);
            textMid(syms.get(i).replace("/USDT", ""), x0 + 8 * s, ry);
            p.setTextAlign(Paint.Align.RIGHT); textMid(mk.fmt(last), W * 0.58f, ry);
            p.setColor(col); textMid(Market.pct(ch), W * 0.76f, ry);
            float sx0 = W * 0.8f, sh = rowH * 0.5f;
            double mn = Double.MAX_VALUE, mx = -Double.MAX_VALUE;
            for (double v : cl) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
            path.reset();
            for (int j = 0; j < cl.length; j++) {
                float px = sx0 + (x1 - sx0) * j / (cl.length - 1f);
                float py = (float) (ry + sh / 2 - (cl[j] - mn) / ((mx - mn) == 0 ? 1 : (mx - mn)) * sh);
                if (j == 0) path.moveTo(px, py); else path.lineTo(px, py);
            }
            stroke(col, 2.2f * s); p.setStrokeJoin(Paint.Join.ROUND); c.drawPath(path, p);
            fill(Palette.alpha(P.ink, 0.05f)); c.drawRect(x0, ry + rowH / 2, x1, ry + rowH / 2 + s, p);
        }
        fill(0x29000000);
        for (float yy = 0; yy < H; yy += 5 * s) c.drawRect(0, yy, W, yy + 1.6f * s, p);
        float py = y + rowH * 12 + 90 * s;
        if (hasBrand()) py -= 30 * s;
        if (cfg.showQuote) {
            font(mono, 32 * s, P.ink, Paint.Align.LEFT);
            List<String> lines = wrap(cfg.quoteText(), W * 0.78f);
            for (int i = 0; i < lines.size(); i++) c.drawText(lines.get(i), x0 + 40 * s, py + i * 46 * s, p);
            float lw = p.measureText(lines.get(lines.size() - 1));
            p.setColor(P.hl); c.drawText(">", x0, py, p);
            if (!sim.moving() || (t / 530) % 2 == 0) {
                float cy = py + (lines.size() - 1) * 46 * s;
                fill(P.hl); c.drawRect(x0 + 52 * s + lw, cy - 30 * s, x0 + 70 * s + lw, cy + 6 * s, p);
            }
            py += lines.size() * 46 * s;
        }
        brand(x0, py + 4 * s);
    }

    private void depth(Random rng) {
        float x0 = W * 0.05f, x1 = W * 0.95f, yb = fy(0.76f), yt = fy(0.47f), mid = (x0 + x1) / 2;
        int levels = 42; float gap = W * 0.012f;
        float skew = "bull".equals(cfg.trend) ? 1.25f : "bear".equals(cfg.trend) ? 0.8f : 1f;
        float[] bids = side(rng, levels, 0), asks = side(rng, levels, 3);
        for (int i = 0; i < levels; i++) bids[i] *= skew;
        float maxC = Math.max(bids[levels - 1], asks[levels - 1]) * 1.05f;
        area(bids, -1, P.up, levels, gap, mid, x0, yb, yt, maxC);
        area(asks, 1, P.down, levels, gap, mid, x0, yb, yt, maxC);
        stroke(Palette.alpha(P.ink, 0.35f), 2 * s); dashed(8 * s, 10 * s); line(mid, yt - 30 * s, mid, yb);
        fill(Palette.alpha(P.ink, 0.15f)); c.drawRect(x0, yb, x1, yb + 2 * s, p);
        Sim.Candle last = sim.cur;
        double price = last.c, tick = cfg.basePrice() * mk.vol * 0.6;
        font(mono, 22 * s, P.dim, Paint.Align.CENTER);
        for (int k = -2; k <= 2; k++) {
            if (k == 0) continue;
            float x = mid + k * (mid - x0) / 2.4f;
            c.drawText(mk.fmt(price + k * tick * 10), x, yb + 40 * s, p);
        }
        font(mono, 30 * s, P.dim, Paint.Align.CENTER); c.drawText(cfg.displaySymbol() + "  ·  ORDER BOOK", W / 2f, fy(0.335f) - (low ? 24 * s : 0), p);
        font(disp, 120 * s, price >= last.o ? P.ink : P.down, Paint.Align.CENTER); c.drawText(mk.fmt(price), W / 2f, fy(0.40f) + (low ? 22 * s : 0), p);
        font(mono, 28 * s, P.up, Paint.Align.LEFT);
        c.drawText(String.format(java.util.Locale.US, "BIDS %.1fK", bids[levels - 1] * 12), x0, fy(0.445f), p);
        p.setColor(P.down); p.setTextAlign(Paint.Align.RIGHT);
        c.drawText(String.format(java.util.Locale.US, "%.1fK ASKS", asks[levels - 1] * 12), x1, fy(0.445f), p);
        quoteFooter(fy(0.845f));
    }

    private float[] side(Random rng, int levels, double off) {
        float[] out = new float[levels]; float cum = 0;
        for (int i = 0; i < levels; i++) {
            float v = 0.4f + rng.nextFloat() * (i < 6 ? 0.6f : 2.2f) + (rng.nextFloat() < 0.08f ? 4 : 0);
            if (sim.moving()) v *= 1 + 0.35f * (float) (Math.sin(t / 700.0 + i * 0.9 + off) * Math.sin(t / 1700.0 + i * 0.4));
            cum += v; out[i] = cum;
        }
        return out;
    }

    private void area(float[] vals, int dir, int col, int levels, float gap, float mid, float x0, float yb, float yt, float maxC) {
        float w = (mid - gap - x0) / levels;
        path.reset(); path.moveTo(mid + dir * gap, yb);
        for (int i = 0; i < levels; i++) {
            float xa = mid + dir * (gap + w * i), xb = mid + dir * (gap + w * (i + 1)), y = yb - vals[i] / maxC * (yb - yt);
            path.lineTo(xa, y); path.lineTo(xb, y);
        }
        path.lineTo(mid + dir * (gap + w * levels), yb); path.close();
        fill(0); p.setShader(new LinearGradient(0, yt, 0, yb, Palette.alpha(col, 0.45f), Palette.alpha(col, 0.02f), Shader.TileMode.CLAMP));
        c.drawPath(path, p); p.setShader(null);
        path.reset();
        for (int i = 0; i < levels; i++) {
            float xa = mid + dir * (gap + w * i), xb = mid + dir * (gap + w * (i + 1)), y = yb - vals[i] / maxC * (yb - yt);
            if (i == 0) path.moveTo(xa, y); else path.lineTo(xa, y);
            path.lineTo(xb, y);
        }
        stroke(col, 3.5f * s); glow(col, 24 * s); c.drawPath(path, p); p.clearShadowLayer();
    }

    private static final class Tile { String sym; float w; float ch; RectF r; }

    private void heatmap(Random rng) {
        RectF R = new RectF(W * 0.05f, fy(0.36f), W * 0.95f, fy(0.79f));
        String sym = cfg.displaySymbol();
        ArrayList<String> list = new ArrayList<>();
        list.add(sym);
        for (String m : mk.symbols) if (!m.equalsIgnoreCase(sym) && list.size() < 12) list.add(m);
        float bias = "bull".equals(cfg.trend) ? 0.012f : "bear".equals(cfg.trend) ? -0.012f : 0;
        ArrayList<Tile> items = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            Tile tl = new Tile(); tl.sym = list.get(i);
            tl.w = i == 0 ? 6 : 0.6f + rng.nextFloat() * 3;
            tl.ch = (rng.nextFloat() - 0.5f) * 0.08f + bias + (sim.moving() ? wob(t, i, 0.012f) : 0);
            items.add(tl);
        }
        Collections.sort(items, (a, b) -> Float.compare(b.w, a.w));
        ArrayList<Tile> out = new ArrayList<>();
        split(items, R, out);
        float g = 6 * s;
        for (Tile q : out) {
            int col = q.ch >= 0 ? P.up : P.down;
            float k = clamp(Math.abs(q.ch) / 0.045f, 0.15f, 1);
            rect.set(q.r.left + g / 2, q.r.top + g / 2, q.r.right - g / 2, q.r.bottom - g / 2);
            fill(Palette.mix(P.bg, col, 0.18f + k * 0.5f)); c.drawRoundRect(rect, 10 * s, 10 * s, p);
            if (q.sym.equalsIgnoreCase(sym)) { stroke(Palette.alpha(P.ink, 0.8f), 3 * s); c.drawRoundRect(rect, 10 * s, 10 * s, p); }
            float w = q.r.width(), h = q.r.height();
            float fs = clamp(Math.min(w, h) * 0.2f, 20 * s, 84 * s);
            String label = q.sym.replace("/USDT", "");
            font(disp, fs, P.ink, Paint.Align.CENTER);
            if (p.measureText(label) < w - 16 * s) {
                textMid(label, q.r.centerX(), q.r.centerY() - fs * 0.35f);
                font(mono, fs * 0.55f, Palette.alpha(P.ink, 0.85f), Paint.Align.CENTER);
                textMid(Market.pct(q.ch), q.r.centerX(), q.r.centerY() + fs * 0.5f);
            }
        }
        font(mono, 28 * s, P.dim, Paint.Align.LEFT);
        c.drawText("HEATMAP · " + mk.id.toUpperCase() + " · 24H", W * 0.05f, fy(0.34f), p);
        quoteFooter(fy(0.85f));
    }

    private static void split(List<Tile> arr, RectF r, List<Tile> out) {
        if (arr.size() == 1) { Tile tl = arr.get(0); tl.r = new RectF(r); out.add(tl); return; }
        float total = 0; for (Tile q : arr) total += q.w;
        float acc = 0; int k = 0;
        while (k < arr.size() - 1 && acc + arr.get(k).w <= total / 2) { acc += arr.get(k).w; k++; }
        if (k == 0) { acc = arr.get(0).w; k = 1; }
        float f = acc / total;
        List<Tile> a = arr.subList(0, k), b = arr.subList(k, arr.size());
        if (r.width() >= r.height()) {
            float xm = r.left + r.width() * f;
            split(a, new RectF(r.left, r.top, xm, r.bottom), out);
            split(b, new RectF(xm, r.top, r.right, r.bottom), out);
        } else {
            float ym = r.top + r.height() * f;
            split(a, new RectF(r.left, r.top, r.right, ym), out);
            split(b, new RectF(r.left, ym, r.right, r.bottom), out);
        }
    }

    private void fib() {
        float x0 = W * 0.07f, x1 = W * 0.74f, y0 = fy(0.44f), y1 = fy(0.75f);
        List<Sim.Candle> cs = sim.candles();
        double[] d = new double[cs.size() * 2];
        for (int i = 0; i < cs.size(); i++) {
            Sim.Candle k = cs.get(i);
            d[i * 2] = (k.o + k.c) / 2 + (k.h - k.l) * 0.15;
            d[i * 2 + 1] = k.c;
        }
        double lo = sim.lo, hi = sim.hi;
        float step = (x1 - x0) / (d.length - 2);
        float shift = sim.moving() ? (float) sim.f * step * 2 : step * 2;
        double[] levels = {0, 0.236, 0.382, 0.5, 0.618, 0.786, 1};
        boolean up = !"bear".equals(cfg.trend);
        float zA = Y(lp(0.5, up, lo, hi), lo, hi, y0, y1), zB = Y(lp(0.618, up, lo, hi), lo, hi, y0, y1);
        fill(Palette.alpha(P.hl, 0.09f)); c.drawRect(x0, Math.min(zA, zB), W * 0.93f, Math.max(zA, zB), p);
        for (double r : levels) {
            float y = Y(lp(r, up, lo, hi), lo, hi, y0, y1);
            boolean gold = r == 0.618 || r == 0.5;
            stroke(Palette.alpha(gold ? P.hl : P.ink, gold ? 0.6f : 0.18f), (gold ? 2.5f : 1.5f) * s); line(x0, y, W * 0.93f, y);
            font(mono, 23 * s, gold ? P.hl : P.dim, Paint.Align.LEFT);
            textMid(String.format(java.util.Locale.US, "%.3f", r), W * 0.765f, y - 16 * s);
            p.setColor(Palette.alpha(P.ink, 0.6f)); textMid(mk.fmt(lp(r, up, lo, hi)), W * 0.765f, y + 14 * s);
        }
        c.save(); c.clipRect(x0, 0, x1 + 30 * s, H);
        path.reset();
        for (int i = 0; i < d.length; i++) {
            float x = x0 + step * i - shift + step * 2, y = Y(d[i], lo, hi, y0, y1);
            if (i == 0) path.moveTo(x, y); else path.lineTo(x, y);
        }
        Path areaPath = new Path(path);
        float lastX = x0 + step * (d.length - 1) - shift + step * 2;
        areaPath.lineTo(lastX, y1); areaPath.lineTo(x0 - shift + step * 2, y1); areaPath.close();
        fill(0); p.setShader(new LinearGradient(0, y0, 0, y1, Palette.alpha(P.up, 0.25f), Palette.alpha(P.up, 0), Shader.TileMode.CLAMP));
        c.drawPath(areaPath, p); p.setShader(null);
        stroke(P.up, 4 * s); p.setStrokeJoin(Paint.Join.ROUND); glow(P.up, 22 * s); c.drawPath(path, p); p.clearShadowLayer();
        c.restore();
        float ly = Y(d[d.length - 1], lo, hi, y0, y1);
        float pulse = sim.moving() ? 1 + 0.35f * (float) Math.sin(t / 260.0) : 1;
        fill(P.ink); c.drawCircle(lastX, ly, 9 * s, p);
        stroke(Palette.alpha(P.up, 0.4f), 6 * s); c.drawCircle(lastX, ly, 22 * s * pulse, p);
        header(fy(0.375f) - (low ? 36 * s : 0), d[d.length - 1] / d[0] - 1, "4H · FIB");
        quoteFooter(fy(0.835f));
    }

    private static double lp(double r, boolean up, double lo, double hi) { return up ? hi - (hi - lo) * r : lo + (hi - lo) * r; }

    private void quote() {
        float x = W * 0.08f;
        float fs = 118 * s * (low ? 0.72f : 1);
        font(disp, fs, P.ink, Paint.Align.LEFT);
        List<String> lines = wrap(cfg.quoteText().toUpperCase(), W * 0.84f);
        while (lines.size() > (low ? 3 : 5) && fs > 50 * s) { fs -= 8 * s; p.setTextSize(fs); lines = wrap(cfg.quoteText().toUpperCase(), W * 0.84f); }
        float lh = fs * 1.02f, y = fy(0.42f);
        for (int i = 0; i < lines.size(); i++) { p.setColor(i == lines.size() - 1 ? P.hl : P.ink); c.drawText(lines.get(i), x, y + i * lh, p); }
        y += (lines.size() - 1) * lh + 70 * s;
        fill(P.hl); c.drawRect(x, y, x + 90 * s, y + 6 * s, p);
        List<Sim.Candle> cs = sim.candles();
        double mn = sim.lo, mx = sim.hi;
        float sy0 = fy(0.68f), sy1 = fy(0.76f), sx1 = W * 0.92f;
        float stp = (sx1 - x) / (cs.size() - 1), shift = sim.moving() ? (float) sim.f * stp : stp;
        double first = cs.get(0).c, lastP = cs.get(cs.size() - 1).c;
        int col = lastP >= first ? P.up : P.down;
        c.save(); c.clipRect(x, 0, sx1 + 20 * s, H);
        path.reset();
        for (int i = 0; i < cs.size(); i++) {
            float px = x + stp * (i + 1) - shift, py = Y(cs.get(i).c, mn, mx, sy0, sy1);
            if (i == 0) path.moveTo(px, py); else path.lineTo(px, py);
        }
        stroke(col, 3 * s); p.setStrokeJoin(Paint.Join.ROUND); glow(col, 18 * s); c.drawPath(path, p); p.clearShadowLayer();
        c.restore();
        fill(col); c.drawCircle(x + stp * cs.size() - shift, Y(lastP, mn, mx, sy0, sy1), 8 * s, p);
        font(mono, 28 * s, P.dim, Paint.Align.LEFT);
        String lbl = cfg.displaySymbol() + "   " + mk.fmt(lastP) + "   ";
        c.drawText(lbl, x, sy1 + 64 * s, p);
        p.setColor(col); c.drawText(Market.pct(lastP / first - 1), x + p.measureText(lbl), sy1 + 64 * s, p);
        brand(x, sy1 + 120 * s);
    }

    /** A big area chart across the whole width with the price in large type. */
    private void bigLine() {
        List<Sim.Candle> cs = sim.candles();
        int n = cs.size();
        double lo = sim.lo, hi = sim.hi, first = cs.get(0).c, lastP = cs.get(n - 1).c;
        int col = lastP >= first ? P.up : P.down;
        float y0 = fy(0.5f), y1 = fy(0.9f);
        float stp = W / (float) (n - 2), shift = sim.moving() ? (float) sim.f * stp : stp;
        path.reset();
        for (int i = 0; i < n; i++) {
            float x = stp * i - shift + stp, y = Y(cs.get(i).c, lo, hi, y0, y1);
            if (i == 0) path.moveTo(x, y); else path.lineTo(x, y);
        }
        float lastX = stp * (n - 1) - shift + stp, lastY = Y(lastP, lo, hi, y0, y1);
        Path area = new Path(path);
        area.lineTo(lastX, H); area.lineTo(stp - shift, H); area.close();
        fill(0); p.setShader(new LinearGradient(0, y0, 0, H, Palette.alpha(col, 0.32f), Palette.alpha(col, 0), Shader.TileMode.CLAMP));
        c.drawPath(area, p); p.setShader(null);
        stroke(col, 4 * s); p.setStrokeJoin(Paint.Join.ROUND); glow(col, 24 * s); c.drawPath(path, p); p.clearShadowLayer();
        fill(col); c.drawCircle(lastX, lastY, 10 * s, p);
        float x = W * 0.07f, y = fy(0.34f);
        font(mono, 28 * s, P.dim, Paint.Align.LEFT); c.drawText(cfg.displaySymbol() + "  ·  1D", x, y, p);
        float fs = 150 * s; font(disp, fs, P.ink, Paint.Align.LEFT);
        String price = mk.fmt(lastP);
        while (p.measureText(price) > W * 0.86f && fs > 60 * s) { fs -= 8 * s; p.setTextSize(fs); }
        c.drawText(price, x, y + fs * 1.02f, p);
        double ch = lastP / first - 1;
        font(mono, 34 * s, col, Paint.Align.LEFT); c.drawText((ch >= 0 ? "▲ " : "▼ ") + Market.pct(ch), x, y + fs * 1.02f + 64 * s, p);
        float qy = y + fs * 1.02f + 150 * s;
        if (cfg.showQuote) {
            font(dispSemi, 40 * s, Palette.alpha(P.ink, 0.88f), Paint.Align.LEFT);
            List<String> lines = wrap(cfg.quoteText().toUpperCase(), W * 0.84f);
            for (int i = 0; i < lines.size(); i++) c.drawText(lines.get(i), x, qy + i * 50 * s, p);
            qy += lines.size() * 50 * s;
        }
        brand(x, qy + 10 * s);
    }

    /** Watchlist: six cards, each with a price and a mini chart. */
    private void cards() {
        String[] syms = new String[6]; double[] bases = new double[6];
        String sel = cfg.displaySymbol();
        syms[0] = sel; bases[0] = cfg.basePrice();
        int k = 1;
        for (int i = 0; i < mk.symbols.length && k < 6; i++) if (!mk.symbols[i].equalsIgnoreCase(sel)) { syms[k] = mk.symbols[i]; bases[k] = mk.prices[i]; k++; }
        float x0 = W * 0.06f, gap = 26 * s, top = fy(0.36f), bottom = fy(0.8f);
        float cw = (W * 0.88f - gap) / 2f, chh = (bottom - top - gap * 2) / 3f;
        font(mono, 28 * s, P.hl, Paint.Align.LEFT); c.drawText("▌WATCHLIST", x0, top - 30 * s, p);
        font(mono, 28 * s, P.dim, Paint.Align.RIGHT); c.drawText(mk.id.toUpperCase() + " · 24H", W * 0.94f, top - 30 * s, p);
        for (int i = 0; i < 6; i++) {
            float x = x0 + (i % 2) * (cw + gap), y = top + (i / 2) * (chh + gap);
            double[] cl = new double[32];
            if (i == 0) {
                List<Sim.Candle> cs = sim.candles();
                for (int j = 0; j < 32; j++) cl[j] = cs.get(Math.max(0, cs.size() - 32 + j)).c;
            } else {
                Random r2 = new Random(cfg.seed + i * 977L);
                List<Sim.Candle> d = Sim.series(r2, 32, bases[i], mk.vol, r2.nextBoolean() ? "bull" : "bear");
                for (int j = 0; j < 32; j++) cl[j] = d.get(j).c;
                if (sim.moving()) cl[31] *= 1 + wob(t, i, (float) mk.vol * 0.8f);
            }
            double last = cl[31], ch = last / cl[0] - 1;
            int col = ch >= 0 ? P.up : P.down;
            fill(Palette.alpha(P.bg, 0.6f)); rect.set(x, y, x + cw, y + chh); c.drawRoundRect(rect, 22 * s, 22 * s, p);
            stroke(i == 0 ? Palette.alpha(P.hl, 0.7f) : Palette.alpha(P.ink, 0.1f), (i == 0 ? 3 : 1.5f) * s); c.drawRoundRect(rect, 22 * s, 22 * s, p);
            float px = x + 26 * s;
            font(disp, 46 * s, P.ink, Paint.Align.LEFT); c.drawText(syms[i].replace("/USDT", ""), px, y + 64 * s, p);
            font(mono, 26 * s, Palette.alpha(P.ink, 0.8f), Paint.Align.LEFT); c.drawText(mk.fmt(last), px, y + 104 * s, p);
            font(mono, 26 * s, col, Paint.Align.LEFT); c.drawText(Market.pct(ch), px, y + 142 * s, p);
            double mn = Double.MAX_VALUE, mx = -Double.MAX_VALUE;
            for (double v : cl) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
            float sx0 = px, sx1 = x + cw - 26 * s, sy0 = y + Math.max(160 * s, chh * 0.5f), sy1 = y + chh - 24 * s;
            if (sy1 - sy0 < 20 * s) continue;
            path.reset();
            for (int j = 0; j < 32; j++) {
                float xx = sx0 + (sx1 - sx0) * j / 31f, yy = Y(cl[j], mn, mx == mn ? mn + 1 : mx, sy0, sy1);
                if (j == 0) path.moveTo(xx, yy); else path.lineTo(xx, yy);
            }
            stroke(col, 3 * s); p.setStrokeJoin(Paint.Join.ROUND); c.drawPath(path, p);
        }
        quoteFooter(fy(0.88f));
    }

    /* ---------- "quant terminal" styles ---------- */
    private float tt() { return sim.moving() ? t : 0; }

    private void gauge(float cx, float cy, float r, float v, String label) {
        rect.set(cx - r, cy - r, cx + r, cy + r);
        stroke(Palette.alpha(P.ink, 0.1f), 9 * s); p.setStrokeCap(Paint.Cap.ROUND); c.drawArc(rect, 135, 270, false, p);
        stroke(v >= 0.5f ? P.up : P.down, 9 * s); p.setStrokeCap(Paint.Cap.ROUND); c.drawArc(rect, 135, 270 * clamp(v, 0, 1), false, p);
        font(mono, r * 0.55f, P.ink, Paint.Align.CENTER); textMid(String.valueOf(Math.round(v * 100)), cx, cy);
        font(mono, 20 * s, P.dim, Paint.Align.CENTER); c.drawText(label, cx, cy + r + 30 * s, p);
    }

    /** Rotating wireframe globe with glowing data arcs, gauges and a stats panel. */
    private void hud() {
        float T = tt();
        List<Sim.Candle> cs = sim.candles();
        double last = cs.get(cs.size() - 1).c, ch = last / cs.get(0).o - 1;
        float x = W * 0.07f;
        String title = (!cfg.company.isEmpty() ? cfg.company : !cfg.name.isEmpty() ? cfg.name : "ALGO ALI").toUpperCase() + " // QUANT";
        font(disp, 46 * s, P.ink, Paint.Align.LEFT); c.drawText(title, x, fy(0.33f), p);
        font(mono, 24 * s, P.dim, Paint.Align.LEFT); c.drawText(cfg.displaySymbol() + "  ·  " + mk.id.toUpperCase() + "  ·  LIVE SIM", x, fy(0.33f) + 40 * s, p);
        float gcx = W / 2f, gcy = fy(0.52f), R = W * 0.3f, rot = T / 5200f, tilt = 0.42f;
        float cosT = (float) Math.cos(tilt), sinT = (float) Math.sin(tilt);
        stroke(Palette.alpha(P.hl, 0.38f), 1.6f * s);
        for (int k = -5; k <= 5; k++) {
            double lat = k * Math.PI / 12; path.reset();
            for (int j = 0; j <= 48; j++) { float[] q = proj(lat, j / 48.0 * Math.PI * 2, rot, cosT, sinT, gcx, gcy, R); if (j == 0) path.moveTo(q[0], q[1]); else path.lineTo(q[0], q[1]); }
            c.drawPath(path, p);
        }
        stroke(Palette.alpha(P.hl, 0.3f), 1.6f * s);
        for (int k = 0; k < 12; k++) {
            double lon = k * Math.PI / 6; path.reset();
            for (int j = 0; j <= 36; j++) { float[] q = proj(-Math.PI / 2 + j / 36.0 * Math.PI, lon, rot, cosT, sinT, gcx, gcy, R); if (j == 0) path.moveTo(q[0], q[1]); else path.lineTo(q[0], q[1]); }
            c.drawPath(path, p);
        }
        for (int a = 0; a < 8; a++) {
            Random r3 = new Random(cfg.seed + a * 71L);
            double lat0 = (r3.nextDouble() - 0.5) * 2.4, lon0 = r3.nextDouble() * 6.28, lat1 = (r3.nextDouble() - 0.5) * 2.4, lon1 = lon0 + 1 + r3.nextDouble() * 2;
            path.reset();
            for (int j = 0; j <= 30; j++) {
                double f = j / 30.0; float lift = 1 + (float) Math.sin(f * Math.PI) * 0.35f;
                float[] q = proj(lat0 + (lat1 - lat0) * f, lon0 + (lon1 - lon0) * f, rot, cosT, sinT, gcx, gcy, R);
                float px = gcx + (q[0] - gcx) * lift, py = gcy + (q[1] - gcy) * lift;
                if (j == 0) path.moveTo(px, py); else path.lineTo(px, py);
            }
            int col = a % 3 != 0 ? P.up : P.down;
            stroke(Palette.alpha(col, 0.7f), 3 * s); glow(col, 12 * s); c.drawPath(path, p); p.clearShadowLayer();
        }
        font(disp, 96 * s, P.ink, Paint.Align.CENTER); c.drawText(mk.fmt(last), W / 2f, gcy + R + 120 * s, p);
        font(mono, 28 * s, ch >= 0 ? P.up : P.down, Paint.Align.CENTER);
        c.drawText((ch >= 0 ? "▲ " : "▼ ") + Market.pct(ch) + "  ·  SHARPE 2.41", W / 2f, gcy + R + 170 * s, p);
        float gy = gcy + R + 290 * s, gr = 62 * s;
        String[] labels = {"EXPO", "EDGE", "VOL"};
        for (int i = 0; i < 3; i++) gauge(W * (0.2f + i * 0.3f), gy, gr, clamp(0.35f + 0.5f * (float) Math.abs(Math.sin(i * 2.3 + cfg.seed + T / 2600.0)), 0, 1), labels[i]);
        float sy = gy + gr + 90 * s;
        String[][] stats = {{"WIN RATE", "57.7%"}, {"PROFIT F.", "1.87"}, {"TRADES", String.valueOf(1240 + (int) (T / 1400))}, {"LATENCY", String.format(java.util.Locale.US, "%.1fms", 3 + Math.abs(Math.sin(T / 500.0)) * 4)}};
        for (int i = 0; i < 4; i++) {
            float cx = W * (i % 2 == 0 ? 0.07f : 0.53f), yy = sy + (i / 2) * 60 * s;
            font(mono, 24 * s, P.dim, Paint.Align.LEFT); c.drawText(stats[i][0], cx, yy, p);
            font(mono, 24 * s, P.ink, Paint.Align.RIGHT); c.drawText(stats[i][1], cx + W * 0.4f, yy, p);
        }
        brand(x, Math.min(H - 150 * s, sy + 130 * s));
    }

    private static float[] proj(double lat, double lon, float rot, float cosT, float sinT, float cx, float cy, float R) {
        double x = Math.cos(lat) * Math.sin(lon + rot), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon + rot);
        double y2 = y * cosT - z * sinT;
        return new float[]{(float) (cx + x * R), (float) (cy - y2 * R)};
    }

    private float[] vx, vf; private int[] varm; private boolean[] vbright; private long vSeed = Long.MIN_VALUE;

    /** A slowly turning galaxy of particles with rotating rings. */
    private void vortex() {
        float T = tt();
        if (vSeed != cfg.seed) {
            Random r = new Random(cfg.seed ^ 0x2545f491L);
            int n = 2600; vf = new float[n]; vx = new float[n]; varm = new int[n]; vbright = new boolean[n];
            for (int i = 0; i < n; i++) { varm[i] = i % 4; vf[i] = (float) Math.pow(r.nextFloat(), 0.85); vx[i] = (r.nextFloat() - 0.5f) * (0.35f + vf[i] * 0.5f); vbright[i] = r.nextFloat() > 0.75f; }
            vSeed = cfg.seed;
        }
        List<Sim.Candle> cs = sim.candles();
        double last = cs.get(cs.size() - 1).c, ch = last / cs.get(0).o - 1;
        float cx = W / 2f, cy = fy(0.6f), R = W * 0.4f, rot = T / 6000f;
        fill(0); p.setShader(new RadialGradient(cx, cy, R * 0.34f, new int[]{Palette.alpha(P.ink, 0.6f), Palette.alpha(P.hl, 0.4f), 0}, new float[]{0, 0.25f, 1}, Shader.TileMode.CLAMP));
        c.drawCircle(cx, cy, R * 0.34f, p); p.setShader(null);
        for (int i = 0; i < vf.length; i++) {
            float f = vf[i], rr = R * (0.04f + f * 0.96f);
            double a = varm[i] * Math.PI / 2 + f * 6.2 + vx[i] - rot * (1.6 - f);
            float px = cx + (float) Math.cos(a) * rr, py = cy + (float) Math.sin(a) * rr;
            fill(Palette.alpha(vbright[i] ? P.ink : varm[i] % 2 == 1 ? P.hl : P.up, (1 - f) * 0.6f + 0.25f));
            float d = (1.6f + (1 - f) * 3) * s;
            c.drawRect(px - d / 2, py - d / 2, px + d / 2, py + d / 2, p);
        }
        float[] ks = {1.12f, 1.22f};
        for (int i = 0; i < 2; i++) {
            c.save(); c.rotate((i == 0 ? 1 : -1) * T / (40f + i * 15f) * 0.36f, cx, cy);
            stroke(Palette.alpha(P.hl, 0.35f - i * 0.1f), (i == 0 ? 3 : 1.5f) * s); dashed(i == 0 ? 40 * s : 4 * s, i == 0 ? 14 * s : 10 * s);
            c.drawCircle(cx, cy, R * ks[i], p);
            c.restore();
        }
        p.setPathEffect(null);
        header(fy(0.375f) - (low ? 36 * s : 0), ch, "VORTEX · LIQUIDITY");
        quoteFooter(fy(0.88f));
    }

    /** Glowing strands of light that follow the price, like order flow. */
    private void flow() {
        float T = tt();
        List<Sim.Candle> cs = sim.candles();
        int n = cs.size();
        double lo = sim.lo, hi = sim.hi, last = cs.get(n - 1).c, ch = last / cs.get(0).c - 1;
        float y0 = fy(0.47f), y1 = fy(0.72f);
        float step = 10 * s;
        int pts = (int) (W / step) + 3;
        float[] mid = new float[pts];
        for (int i = 0; i < pts; i++) {
            float u = Math.min(1f, i * step / W) * (n - 1); int k = (int) u; float fr = u - k;
            double v = cs.get(k).c + (cs.get(Math.min(n - 1, k + 1)).c - cs.get(k).c) * fr;
            mid[i] = Y(v, lo, hi, y0, y1);
        }
        for (int k = 0; k < 34; k++) {
            Random r2 = new Random(cfg.seed + k * 313L);
            float ph = r2.nextFloat() * 6.28f, amp = (0.3f + r2.nextFloat()) * 60 * s, fq = 0.8f + r2.nextFloat() * 2.2f, off = k / 33f - 0.5f;
            int col = k % 7 == 0 ? P.ink : k % 3 == 0 ? P.down : P.hl;
            path.reset();
            for (int i = 0; i < pts; i++) {
                float x = i * step, u = x / W;
                float spread = 0.25f + 0.75f * (float) Math.abs(Math.sin(u * Math.PI * 1.3 + T / 4000.0 + 0.6));
                float y = mid[i] + off * 300 * s * spread + (float) Math.sin(u * fq * 6.28 + ph + T / (1100.0 + k * 13)) * amp * spread;
                if (i == 0) path.moveTo(x, y); else path.lineTo(x, y);
            }
            stroke(Palette.alpha(col, k % 7 == 0 ? 0.5f : 0.25f), (k % 7 == 0 ? 2.2f : 1.5f) * s); c.drawPath(path, p);
        }
        path.reset();
        for (int i = 0; i < pts; i++) { if (i == 0) path.moveTo(0, mid[0]); else path.lineTo(i * step, mid[i]); }
        stroke(Palette.alpha(P.ink, 0.85f), 3 * s); glow(P.hl, 22 * s); c.drawPath(path, p); p.clearShadowLayer();
        font(disp, 76 * s, P.ink, Paint.Align.RIGHT); c.drawText(mk.fmt(last), W * 0.93f, fy(0.8f), p);
        header(fy(0.375f) - (low ? 36 * s : 0), ch, "ORDER FLOW");
        quoteFooter(fy(0.87f));
    }

    /* ---------- space + retro city styles: Galaxy and Neon City ---------- */
    /** Seeded hash in [0,1) for things that must stay put while the chart scrolls (windows, stars). Same as hash01 in walls.js. */
    private static float hash01(int n) {
        int x = (n ^ 0x27d4eb2d) * 0x165667b1; x ^= x >>> 15; x *= 0x85ebca6b; x ^= x >>> 13;
        return (Integer.toUnsignedLong(x) % 100000) / 100000f;
    }

    private Bitmap neb;
    private String nebKey = "";

    /** Deep-space backdrop: coloured nebula clouds along a diagonal band, dust lanes and a still star field (cached). */
    private Bitmap nebula() {
        String key = W + "|" + H + "|" + P.bg + "|" + P.hl + "|" + P.up + "|" + P.down + "|" + cfg.seed;
        if (neb != null && key.equals(nebKey)) return neb;
        if (neb != null) neb.recycle();
        neb = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas g = new Canvas(neb);
        Paint q = new Paint(Paint.ANTI_ALIAS_FLAG);
        Random r = new Random(cfg.seed ^ 0x6a09e667L);
        float M = Math.max(W, H);
        g.drawColor(Palette.mix(P.bg, 0xFF000000, 0.35f));
        int[] cols = {P.hl, P.down, P.up, 0xFF5B3CFF, P.hl, 0xFFFF7AD9};
        q.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.ADD));
        for (int i = 0; i < 26; i++) {
            float f = r.nextFloat(), bx = W * (0.95f - f * 0.9f), by = H * (0.1f + f * 0.85f), rad = M * (0.08f + r.nextFloat() * 0.22f);
            float x = bx + (r.nextFloat() - 0.5f) * M * 0.22f, y = by + (r.nextFloat() - 0.5f) * M * 0.16f;
            int col = cols[i % cols.length];
            q.setShader(new RadialGradient(x, y, rad, new int[]{Palette.alpha(col, 0.16f + r.nextFloat() * 0.12f), Palette.alpha(col, 0.06f), Palette.alpha(col, 0)},
                    new float[]{0, 0.45f, 1}, Shader.TileMode.CLAMP));
            g.drawRect(x - rad, y - rad, x + rad, y + rad, q);
        }
        q.setXfermode(null);
        for (int i = 0; i < 14; i++) { // dark dust lanes
            float f = r.nextFloat(), bx = W * (0.95f - f * 0.9f), by = H * (0.1f + f * 0.85f), rad = M * (0.04f + r.nextFloat() * 0.1f);
            q.setShader(new RadialGradient(bx, by, rad, 0x73000000, 0x00000000, Shader.TileMode.CLAMP));
            g.drawRect(bx - rad, by - rad, bx + rad, by + rad, q);
        }
        q.setShader(null);
        int n = Math.round(W * (float) H / 700f);
        for (int i = 0; i < n; i++) {
            float x, y;
            if (r.nextFloat() < 0.55f) {
                float f = r.nextFloat();
                x = W * (0.95f - f * 0.9f) + (r.nextFloat() - 0.5f) * M * 0.3f; y = H * (0.1f + f * 0.85f) + (r.nextFloat() - 0.5f) * M * 0.2f;
            } else { x = r.nextFloat() * W; y = r.nextFloat() * H; }
            float b = (float) Math.pow(r.nextFloat(), 3);
            q.setColor(Palette.alpha(r.nextFloat() < 0.2f ? P.hl : 0xFFFFFFFF, 0.15f + b * 0.75f));
            float d = (0.8f + b * 2.2f) * Math.max(s, 0.6f);
            g.drawRect(x, y, x + d, y + d, q);
        }
        q.setShader(new RadialGradient(W / 2f, H / 2f, M * 0.75f, new int[]{0, 0, 0x99000000}, new float[]{0, 0.33f, 1}, Shader.TileMode.CLAMP));
        g.drawRect(0, 0, W, H, q);
        nebKey = key;
        return neb;
    }

    private void starFlare(float x, float y, float r, int col, float a) {
        fill(Palette.alpha(col, a));
        c.drawRect(x - r * 3, y - r * 0.12f, x + r * 3, y + r * 0.12f, p);
        c.drawRect(x - r * 0.12f, y - r * 3, x + r * 0.12f, y + r * 3, p);
        fill(0xFFFFFFFF);
        p.setShader(new RadialGradient(x, y, r, new int[]{Palette.alpha(0xFFFFFFFF, a), Palette.alpha(col, a * 0.6f), Palette.alpha(col, 0)}, new float[]{0, 0.3f, 1}, Shader.TileMode.CLAMP));
        c.drawCircle(x, y, r, p);
        p.setShader(null);
    }

    private void twinkles(float T, int count, float top, float bottom) {
        int sd = (int) cfg.seed;
        for (int i = 0; i < count; i++) {
            float x = hash01(sd + i * 7) * W, y = top + hash01(sd + i * 13 + 1) * (bottom - top);
            float a = 0.25f + 0.75f * (float) Math.pow(Math.abs(Math.sin(T / (700 + hash01(i) * 1600) + i)), 3);
            float d = (1.2f + hash01(i * 3) * 1.8f) * s;
            fill(Palette.alpha(i % 5 != 0 ? 0xFFFFFFFF : P.hl, a));
            c.drawRect(x - d / 2, y - d / 2, x + d / 2, y + d / 2, p);
        }
    }

    /** One half of a planet's ring; the back half is drawn before the planet, the front half after. */
    private void ring(float cx, float cy, float R, boolean front) {
        c.save(); c.translate(cx, cy); c.rotate(-18.3f); c.scale(1, 0.3f);
        if (front) c.clipRect(-R * 3, 0, R * 3, R * 3); else c.clipRect(-R * 3, -R * 3, R * 3, 0);
        float[][] bands = {{1.35f, 0.1f, 0.5f}, {1.55f, 0.05f, 0.28f}, {1.72f, 0.07f, 0.45f}, {1.95f, 0.025f, 0.2f}};
        int light = Palette.mix(P.hl, 0xFFFFFFFF, 0.45f);
        for (float[] b : bands) {
            stroke(b[0] > 1.6f ? Palette.alpha(P.ink, b[2]) : Palette.alpha(light, b[2] + 0.2f), R * b[1]);
            c.drawCircle(0, 0, R * b[0], p);
        }
        c.restore();
    }

    private void planet(float cx, float cy, float R, float T) {
        ring(cx, cy, R, false);
        fill(0xFFFFFFFF);
        p.setShader(new RadialGradient(cx, cy, R * 1.35f, new int[]{Palette.alpha(P.hl, 0.35f), Palette.alpha(P.hl, 0.35f), Palette.alpha(P.hl, 0)},
                new float[]{0, 0.66f, 1}, Shader.TileMode.CLAMP));
        c.drawCircle(cx, cy, R * 1.35f, p);
        p.setShader(new RadialGradient(cx - R * 0.4f, cy - R * 0.45f, R * 1.55f,
                new int[]{Palette.mix(P.hl, 0xFFFFFFFF, 0.35f), Palette.mix(P.hl, P.bg, 0.45f), Palette.mix(P.bg, 0xFF000000, 0.4f)},
                new float[]{0, 0.3f, 0.85f}, Shader.TileMode.CLAMP));
        c.drawCircle(cx, cy, R, p);
        p.setShader(null);
        c.save();
        path.reset(); path.addCircle(cx, cy, R, Path.Direction.CW); c.clipPath(path);
        for (int i = 0; i < 7; i++) { // drifting cloud bands
            float y = cy - R + (i + 0.5f) * R * 2 / 7 + (float) Math.sin(T / 3000.0 + i) * R * 0.02f;
            fill(Palette.alpha(i % 2 == 1 ? P.down : P.ink, 0.05f));
            c.drawRect(cx - R, y, cx + R, y + R * (0.06f + hash01(i + (int) cfg.seed) * 0.12f), p);
        }
        fill(0xFFFFFFFF);
        p.setShader(new LinearGradient(cx - R, cy - R, cx + R * 0.7f, cy + R * 0.9f, new int[]{0, 0x40000000, 0xD9000000}, new float[]{0, 0.55f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(cx - R, cy - R, cx + R, cy + R, p);
        p.setShader(null);
        c.restore();
        ring(cx, cy, R, true);
    }

    private void shootingStar(float T) {
        int k = (int) (T / 7000); float ph = (T % 7000) / 900f;
        if (ph > 1) return;
        int sd = (int) cfg.seed;
        float x0 = W * (0.35f + hash01(k + sd) * 0.6f), y0 = H * hash01(k * 3 + 5) * 0.35f, len = Math.max(W, H) * 0.35f;
        float x = x0 - ph * len, y = y0 + ph * len * 0.45f, a = (float) Math.sin(ph * Math.PI);
        stroke(0xFFFFFFFF, 2.5f * s); p.setStrokeCap(Paint.Cap.ROUND);
        p.setShader(new LinearGradient(x, y, x + 160 * s, y - 72 * s, Palette.alpha(0xFFFFFFFF, a), Palette.alpha(P.hl, 0), Shader.TileMode.CLAMP));
        line(x, y, x + 160 * s, y - 72 * s);
        p.setShader(null);
    }

    private static List<Sim.Candle> lastN(List<Sim.Candle> all, int n) { return all.subList(Math.max(0, all.size() - n - 1), all.size()); }

    /** Space: a nebula, twinkling stars, a ringed planet and glowing candles with a constellation through the closes. */
    private void galaxy() {
        float T = tt();
        boolean photo = cfg.photo != null && cfg.usePhoto;
        Bitmap nb = nebula();
        c.save();
        float z = 1.04f + (float) Math.sin(T / 9000.0) * 0.03f; // the nebula slowly breathes
        c.translate(W / 2f, H / 2f); c.scale(z, z); c.rotate((float) Math.toDegrees(Math.sin(T / 15000.0) * 0.02));
        p.reset(); p.setFilterBitmap(true); p.setAlpha(photo ? 140 : 255);
        c.drawBitmap(nb, -W / 2f, -H / 2f, p);
        c.restore();
        twinkles(T, 140, 0, H);
        if (sim.moving()) shootingStar(T);
        planet(W * 0.78f, fy(0.985f), W * 0.24f, T);

        int n = 34;
        List<Sim.Candle> data = lastN(sim.candles(), n);
        double lo = sim.lo, hi = sim.hi;
        float x0 = W * 0.07f, x1 = W * 0.79f, y0 = fy(0.44f), y1 = fy(0.73f);
        float step = (x1 - x0) / n, bw = step * 0.42f, shift = sim.moving() ? (float) sim.f * step : step;
        c.save(); c.clipRect(x0 - step, 0, x1 + step * 0.5f, H);
        for (int i = 0; i < data.size(); i++) {
            Sim.Candle d = data.get(i);
            float x = x0 + step * (i + 0.5f) - shift;
            int col = d.c >= d.o ? P.up : P.down;
            float fade = clamp((x - x0 + bw) / (step * 3), 0, 1) * clamp((x1 + step - x) / (step * 2), 0.6f, 1);
            stroke(Palette.alpha(col, 0.7f * fade), Math.max(1, 1.6f * s));
            line(x, Y(d.h, lo, hi, y0, y1), x, Y(d.l, lo, hi, y0, y1));
            float top = Y(Math.max(d.o, d.c), lo, hi, y0, y1);
            float bh = Math.max(2 * s, Math.abs(Y(d.o, lo, hi, y0, y1) - Y(d.c, lo, hi, y0, y1)));
            fill(Palette.alpha(col, 0.85f * fade)); glow(col, (i == data.size() - 1 ? 34 : 14) * s);
            c.drawRect(x - bw / 2, top, x + bw / 2, top + bh, p);
        }
        // constellation: a star on every 4th close (the same candles while the chart scrolls), joined by a thin line
        stroke(Palette.alpha(P.ink, 0.35f), 1.2f * s); dashed(2 * s, 6 * s);
        path.reset();
        ArrayList<float[]> pts = new ArrayList<>();
        for (int i = 0; i < data.size(); i++) {
            if ((i + sim.index()) % 4 != 0) continue;
            float x = x0 + step * (i + 0.5f) - shift, y = Y(data.get(i).c, lo, hi, y0, y1) - 46 * s;
            if (pts.isEmpty()) path.moveTo(x, y); else path.lineTo(x, y);
            pts.add(new float[]{x, y});
        }
        c.drawPath(path, p); p.setPathEffect(null);
        for (int i = 0; i < pts.size(); i++) starFlare(pts.get(i)[0], pts.get(i)[1], (i % 3 != 0 ? 7 : 11) * s, P.hl, 0.9f);
        c.restore();

        Sim.Candle last = data.get(data.size() - 1);
        float ly = Y(last.c, lo, hi, y0, y1);
        int lc = last.c >= last.o ? P.up : P.down;
        font(mono, 26 * s, P.ink, Paint.Align.LEFT);
        String lt = mk.fmt(last.c);
        float lw = p.measureText(lt), bx = Math.min(W * 0.805f, W - lw - 40 * s);
        rect.set(bx, ly - 24 * s, bx + lw + 24 * s, ly + 24 * s);
        fill(Palette.alpha(lc, 0.2f)); c.drawRoundRect(rect, 24 * s, 24 * s, p);
        stroke(lc, 2 * s); c.drawRoundRect(rect, 24 * s, 24 * s, p);
        font(mono, 26 * s, P.ink, Paint.Align.LEFT); textMid(lt, bx + 12 * s, ly);
        header(fy(0.375f) - (low ? 36 * s : 0), last.c / data.get(0).o - 1, "GALAXY · 1H");
        quoteFooter(fy(0.835f));
    }

    private static final int[] SKY = {0xFF05010F, 0xFF1C0738, 0xFF4A0F55, 0xFFA3245F, 0xFFFF6A4D};
    private static final float[] SKY_POS = {0, 0.4f, 0.72f, 0.9f, 1};

    /** Retro sun cut by stripes that get thicker towards the horizon and slowly slide down. */
    private void retroSun(float cx, float hz, float R, float T) {
        fill(0xFFFFFFFF);
        p.setShader(new RadialGradient(cx, hz - R * 0.4f, R * 2, new int[]{0x59FF508C, 0x59FF508C, 0x00FF508C}, new float[]{0, 0.25f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(cx - R * 2, hz - R * 2.4f, cx + R * 2, hz, p);
        p.setShader(null);
        float top = hz - R, split = hz - R * 0.55f, off = (T / 2500f) % 1;
        path.reset();
        path.addRect(cx - R, top, cx + R, split, Path.Direction.CW);
        for (int k = 0; k < 9; k++) {
            float f = (k + off) / 9f, y = split + f * (hz - split), gap = (1 + f * 9) * R * 0.012f, band = (hz - split) / 9f - gap;
            if (band > 0) path.addRect(cx - R, y, cx + R, y + band, Path.Direction.CW);
        }
        c.save(); c.clipPath(path);
        fill(0xFFFFFFFF);
        p.setShader(new LinearGradient(0, top, 0, hz, new int[]{0xFFFFE66D, 0xFFFF9B4A, 0xFFFF2E88}, new float[]{0, 0.5f, 1}, Shader.TileMode.CLAMP));
        rect.set(cx - R, hz - R, cx + R, hz + R);
        c.drawArc(rect, 180, 180, true, p);
        p.setShader(null);
        c.restore();
    }

    private void neonGrid(float hz, float T) {
        fill(0xFFFFFFFF);
        p.setShader(new LinearGradient(0, hz, 0, H, 0xFF1A0530, 0xFF040009, Shader.TileMode.CLAMP));
        c.drawRect(0, hz, W, H, p);
        p.setShader(null);
        c.save(); c.clipRect(0, hz, W, H);
        stroke(Palette.alpha(P.hl, 0.55f), 1.6f * s); glow(P.hl, 10 * s);
        path.reset();
        float vx = W / 2f, depth = H - hz, off = (T / 700f) % 1;
        for (int i = -24; i <= 24; i++) { path.moveTo(vx + i * W * 0.012f, hz); path.lineTo(vx + i * W * 0.16f, H + depth); }
        for (int k = 0; k < 18; k++) {
            float zz = k + 1 - off; if (zz <= 0) continue;
            float y = hz + depth * 0.9f / zz; path.moveTo(0, y); path.lineTo(W, y);
        }
        c.drawPath(path, p); p.clearShadowLayer();
        c.restore();
        fill(0xFFFFFFFF);
        p.setShader(new LinearGradient(0, hz - 3 * s, 0, hz + 18 * s, new int[]{Palette.alpha(P.hl, 0), 0xE6FFFFFF, Palette.alpha(P.hl, 0)}, new float[]{0, 0.2f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, hz - 3 * s, W, hz + 18 * s, p);
        p.setShader(null);
    }

    private void backSkyline(float hz, float hMax) {
        fill(0xFF2B0B45);
        int sd = (int) cfg.seed; float x = -10;
        for (int i = 0; x < W; i++) {
            float w = (30 + hash01(sd + i * 5) * 60) * s, h = hMax * (0.25f + hash01(i * 11 + 3) * 0.75f);
            c.drawRect(x, hz - h, x + w - 4 * s, hz, p);
            x += w;
        }
    }

    /** Buildings whose height is the candle and whose neon rooftop is its colour. Returns the rooftop centre points (x, y of the close). */
    private float[] skyline(List<Sim.Candle> data, int n, float x0, float x1, float hz, float hMin, float hMax, float T) {
        double lo = sim.lo, hi = sim.hi;
        float step = (x1 - x0) / n, shift = sim.moving() ? (float) sim.f * step : step;
        float[] tops = new float[data.size() * 2];
        for (int i = 0; i < data.size(); i++) {
            Sim.Candle d = data.get(i);
            float x = x0 + step * i - shift;
            float h = hMin + (float) ((Math.max(d.o, d.c) - lo) / (hi - lo)) * (hMax - hMin);
            float hh = hMin + (float) ((d.h - lo) / (hi - lo)) * (hMax - hMin);
            int id = (int) (long) Math.floor(d.o * 1e4);
            float w = step * (0.55f + hash01(id) * 0.3f);
            int col = d.c >= d.o ? P.up : P.down;
            fill(0xFF0B0216); c.drawRect(x, hz - h, x + w, hz, p);
            // windows: a few lit ones, steady per building; now and then one flickers
            int cols = Math.max(1, (int) (w / (9 * s))), rows = (int) (h / (14 * s));
            for (int r = 1; r < rows; r++) for (int cc = 0; cc < cols; cc++) {
                float hs = hash01(id + r * 31 + cc * 7);
                if (hs > 0.28f) continue;
                if (hs < 0.02f && Math.sin(T / 300.0 + id) <= 0) continue;
                fill(hs < 0.1f ? 0xB378F0FF : 0xA6FFCE78);
                float wx = x + 3 * s + cc * 9 * s, wy = hz - h + r * 14 * s;
                c.drawRect(wx, wy, wx + 4 * s, wy + 6 * s, p);
            }
            fill(col); glow(col, 14 * s);
            c.drawRect(x, hz - h - 3 * s, x + w, hz - h, p);
            c.drawRect(x + w / 2 - 0.8f * s, hz - hh, x + w / 2 + 0.8f * s, hz - h, p);
            p.clearShadowLayer();
            tops[i * 2] = x + w / 2;
            tops[i * 2 + 1] = hz - (hMin + (float) ((d.c - lo) / (hi - lo)) * (hMax - hMin));
        }
        return tops;
    }

    private void palm(float x, float y, float h, float lean, float T, int side) {
        float tx = x + lean * h, ty = y - h;
        stroke(0xFF030008, h * 0.04f); p.setStrokeCap(Paint.Cap.ROUND);
        path.reset(); path.moveTo(x, y); path.quadTo(x + lean * h * 0.15f, y - h * 0.6f, tx, ty);
        c.drawPath(path, p);
        fill(0xFF030008);
        float sway = (float) Math.sin(T / 1500.0 + side) * 0.05f;
        for (int k = 0; k < 9; k++) {
            double a = -Math.PI / 2 + (k - 4) * 0.42 + sway + (k % 2) * 0.1;
            float L = h * (0.42f + (k % 3) * 0.06f), ca = (float) Math.cos(a), sa = (float) Math.sin(a);
            float ex = tx + ca * L, ey = ty + sa * L * 0.6f + L * 0.35f * Math.abs(ca);
            float mx = tx + ca * L * 0.5f, my = ty + sa * L * 0.5f - L * 0.12f;
            float nx = -sa * h * 0.035f, ny = ca * h * 0.035f;
            path.reset(); path.moveTo(tx, ty); path.quadTo(mx + nx, my + ny, ex, ey); path.quadTo(mx - nx, my - ny, tx, ty);
            c.drawPath(path, p);
        }
        c.drawCircle(tx, ty, h * 0.03f, p);
    }

    private void billboard(float x, float y, double last, double change) {
        int col = change >= 0 ? P.up : P.down;
        String t1 = cfg.displaySymbol(), t2 = mk.fmt(last) + (change >= 0 ? " ▲" : " ▼");
        font(disp, 30 * s, P.ink, Paint.Align.LEFT); float w1 = p.measureText(t1);
        font(mono, 26 * s, col, Paint.Align.LEFT); float w2 = p.measureText(t2);
        float w = Math.max(w1, w2) + 36 * s, h = 92 * s;
        float bx = Math.max(10 * s, Math.min(x - w / 2, W - w - 10 * s)), by = y - h - 26 * s;
        stroke(0xFF0B0216, 4 * s); line(x, y, x, by + h);
        rect.set(bx, by, bx + w, by + h);
        fill(0xD90A0216); c.drawRoundRect(rect, 8 * s, 8 * s, p);
        stroke(P.hl, 2.5f * s); glow(P.hl, 18 * s); c.drawRoundRect(rect, 8 * s, 8 * s, p); p.clearShadowLayer();
        font(disp, 30 * s, P.ink, Paint.Align.LEFT); c.drawText(t1, bx + 18 * s, by + 38 * s, p);
        font(mono, 26 * s, col, Paint.Align.LEFT); c.drawText(t2, bx + 18 * s, by + 74 * s, p);
    }

    /** Synthwave night: gradient sky, striped sun, a skyline whose rooftops are the price, palms and a moving neon grid. */
    private void city() {
        float T = tt();
        boolean photo = cfg.photo != null && cfg.usePhoto;
        float hz = fy(0.75f);
        int[] sky = SKY.clone();
        if (photo) for (int k = 0; k < sky.length; k++) sky[k] = Palette.alpha(sky[k], 0.6f);
        fill(0xFFFFFFFF);
        p.setShader(new LinearGradient(0, 0, 0, hz, sky, SKY_POS, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, W, hz, p);
        p.setShader(null);
        twinkles(T, 90, 0, hz * 0.55f);
        retroSun(W * 0.5f, hz, W * 0.36f, T);
        backSkyline(hz, W * 0.24f);
        int n = 22;
        List<Sim.Candle> data = lastN(sim.candles(), n);
        float[] tops = skyline(data, n, -W * 0.03f, W * 1.03f, hz, W * 0.05f, W * 0.28f, T);
        // the price as a neon tube floating over the rooftops
        stroke(Palette.alpha(0xFFFFFFFF, 0.85f), 2.6f * s); p.setStrokeJoin(Paint.Join.ROUND); glow(P.hl, 18 * s);
        path.reset();
        for (int i = 0; i < tops.length / 2; i++) { if (i == 0) path.moveTo(tops[0], tops[1] - 50 * s); else path.lineTo(tops[i * 2], tops[i * 2 + 1] - 50 * s); }
        c.drawPath(path, p); p.clearShadowLayer();
        neonGrid(hz, T);
        int bi = 0;
        for (int i = 1; i < tops.length / 2; i++) if (Math.abs(tops[i * 2] - W * 0.7f) < Math.abs(tops[bi * 2] - W * 0.7f)) bi = i;
        double last = data.get(data.size() - 1).c, ch = last / data.get(0).o - 1;
        billboard(tops[bi * 2], tops[bi * 2 + 1] - 56 * s, last, ch);
        palm(0, H * 1.01f, H * 0.36f, 0.14f, T, 0);
        palm(W, H * 1.01f, H * 0.3f, -0.16f, T, 2);
        fill(0xFFFFFFFF);
        p.setShader(new LinearGradient(0, hz + (H - hz) * 0.2f, 0, H, 0x00040009, 0xD9040009, Shader.TileMode.CLAMP));
        c.drawRect(0, hz, W, H, p);
        p.setShader(null);
        header(fy(0.375f) - (low ? 36 * s : 0), ch, "NIGHT SESSION");
        quoteFooter(fy(0.86f));
    }
}
