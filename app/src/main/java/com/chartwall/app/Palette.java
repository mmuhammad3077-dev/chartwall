package com.chartwall.app;

import android.graphics.Color;

public final class Palette {
    public final String id, name;
    public final int bg, bg2, up, down, ink, dim, hl;

    private Palette(String id, String name, String bg, String bg2, String up, String down, String ink, String dim, String hl) {
        this(id, name, Color.parseColor(bg), Color.parseColor(bg2), Color.parseColor(up), Color.parseColor(down),
                Color.parseColor(ink), Color.parseColor(dim), Color.parseColor(hl));
    }

    private Palette(String id, String name, int bg, int bg2, int up, int down, int ink, int dim, int hl) {
        this.id = id; this.name = name; this.bg = bg; this.bg2 = bg2; this.up = up; this.down = down; this.ink = ink; this.dim = dim; this.hl = hl;
    }

    public static final String CUSTOM = "custom";

    /** The user's own colors: up, down and accent; background and text are derived from the accent. */
    public static Palette custom(int up, int down, int accent) {
        return new Palette(CUSTOM, "Custom", scale(accent, 0.035f), scale(accent, 0.16f), up, down,
                0xFFEEF4F2, mix(accent, 0xFF6B7471, 0.75f), accent);
    }

    private static int scale(int c, float k) {
        return Color.rgb(Math.round(Color.red(c) * k), Math.round(Color.green(c) * k), Math.round(Color.blue(c) * k));
    }

    /** Colors the user can pick from for the Custom palette. */
    public static final int[] PICKS = {0xFF16F29A, 0xFF3CFF5A, 0xFF2EE6C5, 0xFF45D4FF, 0xFF3D7BFF, 0xFFA98BFF,
            0xFFFF9EC4, 0xFFFF3B5C, 0xFFFF7A45, 0xFFFFB347, 0xFFF2C14E, 0xFFF4F4F4, 0xFF8A95A5};

    public static Palette forConfig(Config cfg) {
        return CUSTOM.equals(cfg.pal) ? custom(cfg.cUp, cfg.cDown, cfg.cAcc) : get(cfg.pal);
    }

    public static final Palette[] ALL = {
            new Palette("neon", "Neon", "#04070a", "#06231a", "#16f29a", "#ff3b5c", "#e9f6f0", "#5f7d73", "#16f29a"),
            new Palette("gold", "Gold", "#0a0806", "#241906", "#f2c14e", "#d9483b", "#f6ecd6", "#857457", "#f2c14e"),
            new Palette("ice", "Ice", "#050912", "#0b2142", "#45d4ff", "#ff6f91", "#e4f3ff", "#5d7598", "#45d4ff"),
            new Palette("violet", "Violet", "#08060f", "#22123f", "#a98bff", "#ff5fa2", "#f0eaff", "#706594", "#a98bff"),
            new Palette("mono", "Mono", "#000000", "#1a1a1a", "#f4f4f4", "#707070", "#ffffff", "#6c6c6c", "#ffffff"),
            new Palette("crimson", "Crimson", "#0b0405", "#2a070d", "#ff4d5e", "#8a95a5", "#fbeaec", "#8a6167", "#ff4d5e"),
            new Palette("ocean", "Ocean", "#02090b", "#053238", "#2ee6c5", "#ff8a5c", "#e2fbf7", "#5b8580", "#2ee6c5"),
            new Palette("sunset", "Sunset", "#0c0507", "#3a1410", "#ffb347", "#ff4f81", "#fff0e6", "#8f6a63", "#ff7a45"),
            new Palette("matrix", "Matrix", "#000400", "#012a06", "#3cff5a", "#c8ff3c", "#d8ffd8", "#3f7a45", "#3cff5a"),
            new Palette("rose", "Rose", "#0d070a", "#331522", "#ff9ec4", "#9e9bff", "#ffeef5", "#8a6777", "#ff9ec4"),
            new Palette("cosmic", "Cosmic", "#05030f", "#1a0f3d", "#5cf2ff", "#ff5fd2", "#eef0ff", "#6f6a99", "#8f7bff"),
            new Palette("miami", "Miami", "#0a0214", "#2a0a3f", "#2ef2ff", "#ff3d8b", "#fff0fb", "#9a6b9e", "#ff3fd2"),
            new Palette("paper", "Paper", "#f3f0e8", "#ffffff", "#0f9d6b", "#d6334c", "#16191d", "#7b7f84", "#0f9d6b"),
    };

    public static Palette get(String id) {
        for (Palette p : ALL) if (p.id.equals(id)) return p;
        return ALL[0];
    }

    public static int alpha(int color, float a) {
        return Color.argb(Math.round(Math.max(0, Math.min(1, a)) * 255), Color.red(color), Color.green(color), Color.blue(color));
    }

    public static int mix(int c1, int c2, float t) {
        return Color.rgb(
                Math.round(Color.red(c1) + (Color.red(c2) - Color.red(c1)) * t),
                Math.round(Color.green(c1) + (Color.green(c2) - Color.green(c1)) * t),
                Math.round(Color.blue(c1) + (Color.blue(c2) - Color.blue(c1)) * t));
    }
}
