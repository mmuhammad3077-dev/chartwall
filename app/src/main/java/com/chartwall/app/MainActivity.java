package com.chartwall.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.WallpaperManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Random;

/** Settings screen, built in code (no XML layouts) so the app stays tiny. */
public class MainActivity extends Activity {
    private static final int PICK_LOGO = 41, PICK_PHOTO = 42;
    private static final int BG = 0xFF080A0D, PANEL = 0xFF0E1217, RAISE = 0xFF1A2129, LINE = 0xFF222A33,
            INK = 0xFFDDE5EC, MUTE = 0xFF7B8A97, ACCENT = 0xFF7CC4FF;

    private Config cfg;
    private PreviewView preview;
    private Typeface disp, mono;
    private float dp;
    private LinearLayout symbolRow;
    private TextView logoState;
    private int quoteIdx = 0;
    private EditText quoteEdit, symbolEdit;
    private final ArrayList<Runnable> refreshers = new ArrayList<>();
    private Store store;
    private Updater updater;
    private LinearLayout updateCard;
    private TextView updateTitle;
    private Button proButton;
    private String proPrice;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.setStatusBarColor(BG); w.setNavigationBarColor(BG);
        dp = getResources().getDisplayMetrics().density;
        disp = loadFont("fonts/ChakraPetch-Bold.ttf", Typeface.DEFAULT_BOLD);
        mono = loadFont("fonts/IBMPlexMono-Medium.ttf", Typeface.MONOSPACE);
        cfg = Config.load(this);
        for (int i = 0; i < Config.QUOTES.length; i++) if (Config.QUOTES[i].equals(cfg.quote)) quoteIdx = i;
        setContentView(build());
        preview.setConfig(cfg, true);
        store = new Store(this, new Store.Listener() {
            @Override public void onProChanged(boolean pro) {
                if (pro != cfg.pro) recreate();
            }
            @Override public void onPrice(String price) {
                proPrice = price;
                if (proButton != null) proButton.setText("Unlock Pro · " + price);
            }
            @Override public void onMessage(String msg) { Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show(); }
        });
        store.start();
        updater = new Updater(this, new Updater.Listener() {
            @Override public void onUpdateAvailable(String label) {
                if (updateCard == null) return;
                updateTitle.setText(label);
                updateCard.setVisibility(View.VISIBLE);
            }
            @Override public void onUpToDate() { Toast.makeText(MainActivity.this, "Aap ke paas latest version hai (" + Updater.currentVersion() + ").", Toast.LENGTH_LONG).show(); }
            @Override public void onMessage(String msg) { Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show(); }
        });
        updater.check(false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (updater != null) updater.onResume();
    }

    @Override
    protected void onDestroy() {
        if (store != null) store.end();
        if (updater != null) updater.end();
        super.onDestroy();
    }

    private String proLabel(String name, boolean free) { return (free || cfg.pro) ? name : name + " · PRO"; }

    private Typeface loadFont(String a, Typeface fb) {
        try { return Typeface.createFromAsset(getAssets(), a); } catch (Throwable t) { return fb; }
    }

    private int px(float v) { return Math.round(v * dp); }

    /* ---------- layout ---------- */
    private View build() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(BG);
        scroll.setFillViewport(true);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(px(18), px(20), px(18), px(32));
        scroll.addView(root);

        TextView title = text("Algo Ali Walls", 26, INK, disp);
        root.addView(title);
        TextView sub = text("Trader live wallpaper · prices are for design, not live data", 12, MUTE, mono);
        sub.setPadding(0, px(2), 0, px(16));
        root.addView(sub);

        // Android 15+ draws apps edge to edge: keep content clear of the status bar, nav bar and keyboard.
        final int padTop = px(20), padBottom = px(32);
        scroll.setOnApplyWindowInsetsListener((v, insets) -> {
            int top, bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.ime());
                top = bars.top; bottom = bars.bottom;
            } else {
                top = insets.getSystemWindowInsetTop(); bottom = insets.getSystemWindowInsetBottom();
            }
            root.setPadding(px(18), padTop + top, px(18), padBottom + bottom);
            return insets;
        });

        // Shown when a newer version exists: one tap downloads and installs it.
        updateCard = new LinearLayout(this);
        updateCard.setOrientation(LinearLayout.VERTICAL);
        updateCard.setPadding(px(16), px(14), px(16), px(14));
        updateCard.setBackground(rounded(PANEL, px(14), ACCENT));
        updateTitle = text("Naya version", 17, INK, disp);
        updateCard.addView(updateTitle);
        TextView ud = text("Naye designs aur fixes. Update dabao, purani settings waisi hi rahengi.", 13, MUTE, null);
        ud.setPadding(0, px(4), 0, px(10));
        updateCard.addView(ud);
        Button upBtn = button("Update karo", true);
        upBtn.setOnClickListener(v -> updater.install());
        updateCard.addView(upBtn, fullWidth(0));
        updateCard.setVisibility(View.GONE);
        LinearLayout.LayoutParams ulp = fullWidth(0);
        ulp.bottomMargin = px(16);
        root.addView(updateCard, ulp);

        if (!cfg.pro && Store.billingEnabled()) {
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setPadding(px(16), px(14), px(16), px(14));
            card.setBackground(rounded(PANEL, px(14), ACCENT));
            TextView ct = text("Algo Ali Pro", 17, INK, disp);
            card.addView(ct);
            TextView cd = text("Sab 13 styles (Galaxy aur Neon City bhi), 13 colors aur apne colors, apni photo ke upar chart, apna logo aur company name, aur watermark nahi. Ek dafa ki payment.", 13, MUTE, null);
            cd.setPadding(0, px(4), 0, px(10));
            card.addView(cd);
            proButton = button(proPrice != null ? "Unlock Pro · " + proPrice : "Unlock Pro", true);
            proButton.setOnClickListener(v -> store.buy());
            card.addView(proButton, fullWidth(0));
            LinearLayout.LayoutParams clp = fullWidth(0);
            clp.bottomMargin = px(16);
            root.addView(card, clp);
        }

        DisplayMetrics dm = getResources().getDisplayMetrics();
        int pw = Math.min(px(230), Math.round(dm.widthPixels * 0.58f));
        LinearLayout frame = new LinearLayout(this);
        frame.setPadding(px(7), px(7), px(7), px(7));
        frame.setBackground(rounded(0xFF000000, px(28), LINE));
        preview = new PreviewView(this);
        frame.addView(preview, new LinearLayout.LayoutParams(pw, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        flp.gravity = Gravity.CENTER_HORIZONTAL;
        root.addView(frame, flp);

        Button setBtn = button("Set as live wallpaper", true);
        setBtn.setOnClickListener(v -> setLiveWallpaper());
        root.addView(setBtn, fullWidth(px(16)));

        // Tabs: one page for each job, so the screen stays short and tidy.
        String[] tabNames = {"Design", "Photo", "Market", "Text", "Screen"};
        LinearLayout[] pages = new LinearLayout[tabNames.length];
        for (int i = 0; i < pages.length; i++) { pages[i] = new LinearLayout(this); pages[i].setOrientation(LinearLayout.VERTICAL); }
        LinearLayout tabBar = new LinearLayout(this);
        tabBar.setBackground(rounded(PANEL, px(14), LINE));
        tabBar.setPadding(px(4), px(4), px(4), px(4));
        TextView[] tabViews = new TextView[tabNames.length];
        for (int i = 0; i < tabNames.length; i++) {
            final int idx = i;
            TextView t = text(tabNames[i], 13, MUTE, Typeface.DEFAULT_BOLD);
            t.setGravity(Gravity.CENTER);
            t.setPadding(0, px(10), 0, px(10));
            t.setOnClickListener(v -> showTab(idx, tabViews, pages));
            tabViews[i] = t;
            tabBar.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        }
        root.addView(tabBar, fullWidth(px(18)));
        for (LinearLayout pg : pages) root.addView(pg, fullWidth(px(4)));

        buildDesign(pages[0]);
        buildPhoto(pages[1]);
        buildMarket(pages[2]);
        buildText(pages[3]);
        buildScreen(pages[4]);
        showTab(0, tabViews, pages);
        return scroll;
    }

    private void showTab(int idx, TextView[] tabs, LinearLayout[] pages) {
        for (int i = 0; i < tabs.length; i++) {
            boolean on = i == idx;
            tabs[i].setTextColor(on ? 0xFF04121F : MUTE);
            tabs[i].setBackground(on ? rounded(ACCENT, px(10), 0) : null);
            pages[i].setVisibility(on ? View.VISIBLE : View.GONE);
        }
    }

    /* ---------- tab: design ---------- */
    private View customColors;

    private void buildDesign(LinearLayout root) {
        section(root, "Style");
        String[] styleLabels = new String[Config.STYLES.length];
        for (int i = 0; i < styleLabels.length; i++) styleLabels[i] = proLabel(Config.STYLE_NAMES[i], Config.isFreeStyle(Config.STYLES[i]));
        root.addView(chips(styleLabels, () -> indexOf(Config.STYLES, cfg.style), i -> { cfg.style = Config.STYLES[i]; changed(false); }));

        section(root, "Colors");
        String[] pn = new String[Palette.ALL.length + 1];
        for (int i = 0; i < Palette.ALL.length; i++) pn[i] = proLabel(Palette.ALL[i].name, Config.isFreePalette(Palette.ALL[i].id));
        pn[Palette.ALL.length] = proLabel("Apne colors", false);
        root.addView(chips(pn, () -> {
                    if (Palette.CUSTOM.equals(cfg.pal)) return Palette.ALL.length;
                    for (int i = 0; i < Palette.ALL.length; i++) if (Palette.ALL[i].id.equals(cfg.pal)) return i;
                    return 0;
                },
                i -> { cfg.pal = i == Palette.ALL.length ? Palette.CUSTOM : Palette.ALL[i].id; changed(false); }));

        LinearLayout cc = new LinearLayout(this);
        cc.setOrientation(LinearLayout.VERTICAL);
        section(cc, "Up candle color");
        cc.addView(colorRow(() -> cfg.cUp, v -> cfg.cUp = v));
        section(cc, "Down candle color");
        cc.addView(colorRow(() -> cfg.cDown, v -> cfg.cDown = v));
        section(cc, "Accent color (text and lines)");
        cc.addView(colorRow(() -> cfg.cAcc, v -> cfg.cAcc = v));
        customColors = cc;
        root.addView(cc);
        refreshers.add(() -> customColors.setVisibility(Palette.CUSTOM.equals(cfg.pal) ? View.VISIBLE : View.GONE));
        customColors.setVisibility(Palette.CUSTOM.equals(cfg.pal) ? View.VISIBLE : View.GONE);

        section(root, "Candle speed");
        root.addView(chips(Config.SPEED_NAMES, () -> cfg.speed, i -> { cfg.speed = i; changed(true); }));

        Button shuffle = button("New chart", false);
        shuffle.setOnClickListener(v -> { cfg.seed = new Random().nextInt(Integer.MAX_VALUE); changed(true); });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = px(18);
        root.addView(shuffle, lp);
    }

    private View colorRow(IntGetter get, IntSetter set) {
        HorizontalScrollView hs = new HorizontalScrollView(this);
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(this);
        hs.addView(row);
        ArrayList<View> dots = new ArrayList<>();
        Runnable refresh = () -> {
            for (int i = 0; i < dots.size(); i++) {
                int col = Palette.PICKS[i];
                GradientDrawable g = new GradientDrawable();
                g.setShape(GradientDrawable.OVAL); g.setColor(col);
                g.setStroke(px(get.get() == col ? 3 : 1), get.get() == col ? INK : LINE);
                dots.get(i).setBackground(g);
            }
        };
        for (int col : Palette.PICKS) {
            View d = new View(this);
            d.setOnClickListener(v -> { set.set(col); changed(false); refreshAll(); });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(px(34), px(34));
            lp.rightMargin = px(10);
            row.addView(d, lp);
            dots.add(d);
        }
        refreshers.add(refresh);
        refresh.run();
        return hs;
    }

    /* ---------- tab: photo ---------- */
    private TextView photoState;

    private void buildPhoto(LinearLayout root) {
        TextView intro = text("Apni koi bhi photo lagao. Moving chart us ke upar chalega.", 14, INK, null);
        intro.setPadding(0, px(16), 0, 0);
        root.addView(intro);
        section(root, cfg.pro ? "Your photo" : "Your photo · PRO");
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        Button pick = button("Choose photo", true);
        pick.setOnClickListener(v -> pickImage(PICK_PHOTO));
        Button rm = button("Remove", false);
        rm.setOnClickListener(v -> { new File(getFilesDir(), Config.PHOTO_FILE).delete(); cfg.photo = null; updatePhotoState(); changed(false); });
        row.addView(pick);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rlp.leftMargin = px(10);
        row.addView(rm, rlp);
        root.addView(row);
        photoState = text("", 12, MUTE, mono);
        photoState.setPadding(0, px(8), 0, 0);
        root.addView(photoState);

        CheckBox use = check("Show photo behind the chart", cfg.usePhoto, c -> { cfg.usePhoto = c; changed(false); });
        root.addView(use, fullWidth(px(10)));

        section(root, "Photo darkness");
        TextView val = text(cfg.photoDim + "%", 12, MUTE, mono);
        android.widget.SeekBar dim = new android.widget.SeekBar(this);
        dim.setMax(90);
        dim.setProgress(cfg.photoDim);
        dim.setProgressTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        dim.setThumbTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        dim.setOnSeekBarChangeListener(new android.widget.SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(android.widget.SeekBar b, int v, boolean user) { if (user) { cfg.photoDim = v; val.setText(v + "%"); preview.setConfig(cfg, false); } }
            @Override public void onStartTrackingTouch(android.widget.SeekBar b) { }
            @Override public void onStopTrackingTouch(android.widget.SeekBar b) { changed(false); }
        });
        root.addView(dim, fullWidth(0));
        root.addView(val);
        TextView tip = text("Zyada dark = chart zyada saaf. 50-65% achha rehta hai.", 12, MUTE, null);
        tip.setPadding(0, px(6), 0, 0);
        root.addView(tip);
        updatePhotoState();
    }

    private void updatePhotoState() {
        if (photoState != null) photoState.setText(cfg.photo != null ? "Photo lagi hui hai." : "Abhi koi photo nahi. Plain background use ho raha hai.");
    }

    /* ---------- tab: market ---------- */
    private void buildMarket(LinearLayout root) {
        section(root, "Market");
        root.addView(chips(Config.MARKET_NAMES, () -> indexOf(Config.MARKETS, cfg.market), i -> {
            cfg.market = Config.MARKETS[i];
            cfg.symbol = cfg.marketData().symbols[0];
            symbolEdit.setText("");
            rebuildSymbols();
            changed(true);
        }));

        section(root, "Symbol");
        HorizontalScrollView hs = new HorizontalScrollView(this);
        hs.setHorizontalScrollBarEnabled(false);
        symbolRow = new LinearLayout(this);
        hs.addView(symbolRow);
        root.addView(hs);
        rebuildSymbols();
        symbolEdit = input("Or type your own, e.g. PSX:OGDC", 14);
        if (!isPreset(cfg.symbol)) symbolEdit.setText(cfg.symbol);
        symbolEdit.addTextChangedListener(new Watcher(s -> {
            String v = s.trim();
            cfg.symbol = v.isEmpty() ? cfg.marketData().symbols[0] : v.toUpperCase();
            refreshAll(); changed(true);
        }));
        root.addView(symbolEdit, fullWidth(px(8)));

        section(root, "Mood");
        root.addView(chips(Config.TREND_NAMES, () -> indexOf(Config.TRENDS, cfg.trend), i -> { cfg.trend = Config.TRENDS[i]; changed(true); }));
    }

    /* ---------- tab: text and branding ---------- */
    private void buildText(LinearLayout root) {
        section(root, "Quote");
        quoteEdit = input("Apna trading rule likho", 90);
        quoteEdit.setText(cfg.quote);
        quoteEdit.addTextChangedListener(new Watcher(s -> { cfg.quote = s; changed(false); }));
        root.addView(quoteEdit, fullWidth(0));
        LinearLayout qrow = new LinearLayout(this);
        qrow.setGravity(Gravity.CENTER_VERTICAL);
        Button next = button("Next quote", false);
        next.setOnClickListener(v -> { quoteIdx = (quoteIdx + 1) % Config.QUOTES.length; quoteEdit.setText(Config.QUOTES[quoteIdx]); });
        qrow.addView(next);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.leftMargin = px(14);
        qrow.addView(check("Show quote", cfg.showQuote, c -> { cfg.showQuote = c; changed(false); }), slp);
        root.addView(qrow, fullWidth(px(8)));

        section(root, "Your name");
        EditText name = input("Ali Muhammad", 28);
        name.setText(cfg.name);
        name.addTextChangedListener(new Watcher(s -> { cfg.name = s.trim(); changed(false); }));
        root.addView(name, fullWidth(0));
        section(root, cfg.pro ? "Company / brand" : "Company / brand · PRO");
        EditText company = input("Ali Capital", 32);
        company.setText(cfg.company);
        company.addTextChangedListener(new Watcher(s -> { cfg.company = s.trim(); changed(false); }));
        root.addView(company, fullWidth(0));
        section(root, cfg.pro ? "Logo" : "Logo · PRO");
        LinearLayout lrow = new LinearLayout(this);
        lrow.setGravity(Gravity.CENTER_VERTICAL);
        Button up = button("Upload logo", false);
        up.setOnClickListener(v -> pickImage(PICK_LOGO));
        Button rm = button("Remove", false);
        rm.setOnClickListener(v -> { new File(getFilesDir(), Config.LOGO_FILE).delete(); cfg.logo = null; updateLogoState(); changed(false); });
        lrow.addView(up);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rlp.leftMargin = px(10);
        lrow.addView(rm, rlp);
        root.addView(lrow);
        logoState = text("", 12, MUTE, mono);
        logoState.setPadding(0, px(6), 0, 0);
        root.addView(logoState);
        updateLogoState();
    }

    /* ---------- tab: screen ---------- */
    private void buildScreen(LinearLayout root) {
        section(root, "Lock screen clock");
        root.addView(chips(new String[]{"Full screen (clock upar)", "Chart neeche (bara clock)"}, () -> cfg.fit, i -> { cfg.fit = i; changed(false); }));
        TextView info = text("Phone ka clock Android khud lagata hai, app usay hata nahi sakti. "
                + "\"Full screen\" mein wallpaper pura phone bharta hai aur clock us ke upar dikhta hai. "
                + "Agar clock chart ko dhak raha ho to \"Chart neeche\" chuno, lock screen pe chart neeche khisak jayega.", 13, MUTE, null);
        info.setPadding(0, px(10), 0, 0);
        info.setLineSpacing(0, 1.25f);
        root.addView(info);

        section(root, "Save");
        Button still = button("Save still image to gallery", false);
        still.setOnClickListener(v -> saveStill());
        root.addView(still, fullWidth(0));

        section(root, "App update");
        Button chk = button("Check for update", false);
        chk.setOnClickListener(v -> updater.check(true));
        root.addView(chk, fullWidth(0));
        TextView ver = text("Version " + Updater.currentVersion(), 12, MUTE, mono);
        ver.setPadding(0, px(8), 0, 0);
        root.addView(ver);

        TextView how = text("Set as live wallpaper dabao, phir Home screen ya Home and lock screen choose karo. "
                + "Settings yahan badlo, wallpaper khud update ho jayega. Screen band ho to animation ruk jati hai, is liye battery kam lagti hai.", 13, MUTE, null);
        how.setPadding(0, px(18), 0, 0);
        how.setLineSpacing(0, 1.25f);
        root.addView(how);
    }

    private CheckBox check(String label, boolean on, java.util.function.Consumer<Boolean> fn) {
        CheckBox cb = new CheckBox(this);
        cb.setText(label);
        cb.setTextColor(INK);
        cb.setChecked(on);
        cb.setButtonTintList(android.content.res.ColorStateList.valueOf(ACCENT));
        cb.setOnCheckedChangeListener((v, c) -> fn.accept(c));
        return cb;
    }

    private void section(LinearLayout root, String label) {
        TextView t = text(label.toUpperCase(), 11, MUTE, mono);
        t.setLetterSpacing(0.12f);
        t.setPadding(0, px(18), 0, px(8));
        root.addView(t);
    }

    private TextView text(String s, float sp, int color, Typeface tf) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(sp); t.setTextColor(color);
        if (tf != null) t.setTypeface(tf);
        return t;
    }

    private GradientDrawable rounded(int fill, int radius, int strokeColor) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill); g.setCornerRadius(radius);
        if (strokeColor != 0) g.setStroke(px(1), strokeColor);
        return g;
    }

    private Button button(String label, boolean primary) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(15);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(primary ? 0xFF04121F : INK);
        b.setBackground(rounded(primary ? ACCENT : RAISE, px(12), primary ? 0 : LINE));
        b.setPadding(px(18), px(12), px(18), px(12));
        b.setStateListAnimator(null);
        return b;
    }

    private EditText input(String hint, int max) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setHintTextColor(0xFF55626D);
        e.setTextColor(INK);
        e.setTextSize(15);
        e.setSingleLine(true);
        e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        e.setFilters(new InputFilter[]{new InputFilter.LengthFilter(max)});
        e.setBackground(rounded(PANEL, px(12), LINE));
        e.setPadding(px(12), px(11), px(12), px(11));
        return e;
    }

    private LinearLayout.LayoutParams fullWidth(int top) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = top;
        return lp;
    }

    interface IntGetter { int get(); }
    interface IntSetter { void set(int i); }

    private View chips(String[] labels, IntGetter selected, IntSetter onPick) {
        HorizontalScrollView hs = new HorizontalScrollView(this);
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(this);
        hs.addView(row);
        ArrayList<TextView> views = new ArrayList<>();
        Runnable refresh = () -> {
            int sel = selected.get();
            for (int i = 0; i < views.size(); i++) styleChip(views.get(i), i == sel);
        };
        for (int i = 0; i < labels.length; i++) {
            final int idx = i;
            TextView c = chip(labels[i]);
            c.setOnClickListener(v -> { onPick.set(idx); refreshAll(); });
            views.add(c);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = px(8);
            row.addView(c, lp);
        }
        refreshers.add(refresh);
        refresh.run();
        return hs;
    }

    private TextView chip(String label) {
        TextView c = text(label, 14, INK, null);
        c.setPadding(px(14), px(9), px(14), px(9));
        c.setGravity(Gravity.CENTER);
        return c;
    }

    private void styleChip(TextView c, boolean on) {
        c.setBackground(rounded(on ? RAISE : PANEL, px(20), on ? ACCENT : LINE));
        c.setTextColor(on ? INK : MUTE);
    }

    private void rebuildSymbols() {
        symbolRow.removeAllViews();
        Market m = cfg.marketData();
        ArrayList<TextView> views = new ArrayList<>();
        for (String sym : m.symbols) {
            TextView c = chip(sym);
            c.setOnClickListener(v -> {
                cfg.symbol = sym;
                if (symbolEdit != null && symbolEdit.length() > 0) symbolEdit.setText("");
                for (TextView o : views) styleChip(o, o == c);
                changed(true);
            });
            views.add(c);
            styleChip(c, sym.equalsIgnoreCase(cfg.symbol));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = px(8);
            symbolRow.addView(c, lp);
        }
    }

    private boolean isPreset(String sym) {
        for (String s : cfg.marketData().symbols) if (s.equalsIgnoreCase(sym)) return true;
        return false;
    }

    private void refreshAll() {
        for (Runnable r : refreshers) r.run();
        if (symbolRow != null) {
            for (int i = 0; i < symbolRow.getChildCount(); i++) {
                TextView c = (TextView) symbolRow.getChildAt(i);
                styleChip(c, c.getText().toString().equalsIgnoreCase(cfg.symbol));
            }
        }
    }

    private static int indexOf(String[] arr, String v) {
        for (int i = 0; i < arr.length; i++) if (arr[i].equals(v)) return i;
        return 0;
    }

    private void changed(boolean resetSim) {
        cfg.save(this);
        preview.setConfig(cfg, resetSim);
    }

    private void updateLogoState() {
        logoState.setText(cfg.logo != null ? "Logo added." : "No logo? Your initials are used.");
    }

    /* ---------- actions ---------- */
    private void setLiveWallpaper() {
        cfg.save(this);
        java.util.List<String> locked = cfg.lockedInUse();
        if (!locked.isEmpty() && Store.billingEnabled()) {
            new AlertDialog.Builder(this)
                    .setTitle("Ye Pro features hain")
                    .setMessage("Aapne " + android.text.TextUtils.join(", ", locked) + " choose kiya hai jo Pro mein hai. "
                            + "Pro unlock karo, ya free version lagao (Neon/Mono colors, Candles/Terminal/Quote style, sirf naam, photo ke bina).")
                    .setPositiveButton("Unlock Pro", (d, w) -> store.buy())
                    .setNegativeButton("Free wala lagao", (d, w) -> openWallpaperPicker())
                    .show();
            return;
        }
        openWallpaperPicker();
    }

    private void openWallpaperPicker() {
        try {
            Intent i = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
            i.putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, new ComponentName(this, ChartWallpaperService.class));
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            try {
                startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
                Toast.makeText(this, "List mein Algo Ali Walls choose karo", Toast.LENGTH_LONG).show();
            } catch (ActivityNotFoundException e2) {
                Toast.makeText(this, "Is phone pe live wallpaper ka option nahi mila", Toast.LENGTH_LONG).show();
            }
        }
    }

    private void pickImage(int req) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("image/*");
        try { startActivityForResult(i, req); }
        catch (ActivityNotFoundException e) {
            Intent g = new Intent(Intent.ACTION_GET_CONTENT); g.setType("image/*");
            try { startActivityForResult(g, req); } catch (ActivityNotFoundException ignored) { }
        }
    }

    /** Saves the picked photo scaled to about screen size, so the wallpaper stays light on memory. */
    private void savePhoto(Uri uri) {
        try {
            DisplayMetrics dm = new DisplayMetrics();
            getWindowManager().getDefaultDisplay().getRealMetrics(dm);
            int target = Math.max(dm.widthPixels, dm.heightPixels);
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = getContentResolver().openInputStream(uri)) { BitmapFactory.decodeStream(in, null, o); }
            int sample = 1;
            while (Math.max(o.outWidth, o.outHeight) / (sample * 2) >= target) sample *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options();
            o2.inSampleSize = sample;
            Bitmap src;
            try (InputStream in = getContentResolver().openInputStream(uri)) { src = BitmapFactory.decodeStream(in, null, o2); }
            if (src == null) throw new IllegalStateException("decode");
            src = rotateFromExif(uri, src);
            float k = Math.min(1f, target / (float) Math.max(src.getWidth(), src.getHeight()));
            if (k < 1f) src = Bitmap.createScaledBitmap(src, Math.round(src.getWidth() * k), Math.round(src.getHeight() * k), true);
            try (FileOutputStream out = new FileOutputStream(new File(getFilesDir(), Config.PHOTO_FILE))) { src.compress(Bitmap.CompressFormat.JPEG, 90, out); }
            cfg.photo = src;
            cfg.usePhoto = true;
            updatePhotoState();
            changed(false);
            refreshAll();
        } catch (Throwable e) {
            Toast.makeText(this, "Ye photo nahi khul saki. JPG ya PNG try karo.", Toast.LENGTH_LONG).show();
        }
    }

    /** Camera photos are often stored sideways with a rotation tag; turn them upright. */
    private Bitmap rotateFromExif(Uri uri, Bitmap src) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return src;
            android.media.ExifInterface ex = new android.media.ExifInterface(in);
            int o = ex.getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, android.media.ExifInterface.ORIENTATION_NORMAL);
            int deg = o == android.media.ExifInterface.ORIENTATION_ROTATE_90 ? 90 : o == android.media.ExifInterface.ORIENTATION_ROTATE_180 ? 180
                    : o == android.media.ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0;
            if (deg == 0) return src;
            android.graphics.Matrix m = new android.graphics.Matrix();
            m.postRotate(deg);
            return Bitmap.createBitmap(src, 0, 0, src.getWidth(), src.getHeight(), m, true);
        } catch (Throwable e) { return src; }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (res != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (req == PICK_PHOTO) { savePhoto(uri); return; }
        if (req != PICK_LOGO) return;
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = getContentResolver().openInputStream(uri)) { BitmapFactory.decodeStream(in, null, o); }
            int sample = 1;
            while (Math.min(o.outWidth, o.outHeight) / (sample * 2) >= 320) sample *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options();
            o2.inSampleSize = sample;
            Bitmap src;
            try (InputStream in = getContentResolver().openInputStream(uri)) { src = BitmapFactory.decodeStream(in, null, o2); }
            if (src == null) throw new IllegalStateException("decode");
            int n = 320;
            Bitmap sq = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(sq);
            float sc = Math.max(n / (float) src.getWidth(), n / (float) src.getHeight());
            android.graphics.Matrix m = new android.graphics.Matrix();
            m.setScale(sc, sc);
            m.postTranslate((n - src.getWidth() * sc) / 2f, (n - src.getHeight() * sc) / 2f);
            cv.drawBitmap(src, m, new android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG));
            try (FileOutputStream out = new FileOutputStream(new File(getFilesDir(), Config.LOGO_FILE))) { sq.compress(Bitmap.CompressFormat.PNG, 100, out); }
            cfg.logo = sq;
            updateLogoState();
            changed(false);
        } catch (Throwable e) {
            Toast.makeText(this, "Ye image nahi khul saki. PNG ya JPG try karo.", Toast.LENGTH_LONG).show();
        }
    }

    private void saveStill() {
        if (Build.VERSION.SDK_INT < 29) {
            Toast.makeText(this, "Still image save Android 10+ pe chalta hai. Live wallpaper use karo.", Toast.LENGTH_LONG).show();
            return;
        }
        DisplayMetrics dm = new DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(dm);
        int w = Math.min(dm.widthPixels, dm.heightPixels), h = Math.max(dm.widthPixels, dm.heightPixels);
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Config still = Config.load(this);
        still.applyFreeLimits();
        Sim sim = new Sim(still);
        sim.step(0);
        new Renderer(this).draw(new Canvas(bmp), w, h, still, sim, 0);
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, "algoali-" + System.currentTimeMillis() + ".png");
        v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
        v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/AlgoAli");
        try {
            Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new IllegalStateException();
            try (OutputStream out = getContentResolver().openOutputStream(uri)) { bmp.compress(Bitmap.CompressFormat.PNG, 100, out); }
            Toast.makeText(this, "Gallery mein save ho gaya (Pictures/AlgoAli)", Toast.LENGTH_LONG).show();
        } catch (Throwable e) {
            Toast.makeText(this, "Save nahi ho saka", Toast.LENGTH_LONG).show();
        }
    }

    /** TextWatcher that waits a moment after typing stops. */
    private final class Watcher implements TextWatcher {
        private final java.util.function.Consumer<String> fn;
        private final Runnable run;
        private String last = "";
        Watcher(java.util.function.Consumer<String> fn) { this.fn = fn; this.run = () -> fn.accept(last); }
        @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
        @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
        @Override public void afterTextChanged(Editable s) {
            last = s.toString();
            preview.removeCallbacks(run);
            preview.postDelayed(run, 300);
        }
    }
}
