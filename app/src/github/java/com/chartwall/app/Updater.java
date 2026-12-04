package com.chartwall.app;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * GitHub test build: every push to main publishes a new APK and a small version.json to the "latest" release.
 * The app compares that number with its own and, when it is newer, downloads the APK and opens Android's installer.
 * (Android always asks the user to confirm an install for apps outside the Play Store.)
 */
public final class Updater {
    public interface Listener {
        /** A newer version exists; show the Update button. */
        void onUpdateAvailable(String label);
        /** Only after a manual check: already on the newest version. */
        void onUpToDate();
        void onMessage(String msg);
    }

    private static final String BASE = "https://github.com/mmuhammad3077-dev/chartwall/releases/download/latest/";
    private static final String APK_URL = BASE + "AlgoAliWalls.apk";
    private static final String VERSION_URL = BASE + "version.json";

    private final Activity activity;
    private final Listener listener;
    private long downloadId = -1;
    private BroadcastReceiver receiver;

    public Updater(Activity activity, Listener listener) { this.activity = activity; this.listener = listener; }

    public static String currentVersion() { return BuildConfig.VERSION_NAME; }

    /** manual = the user pressed "Check for update", so also report "up to date" and errors. */
    public void check(boolean manual) {
        new Thread(() -> {
            try {
                HttpURLConnection con = (HttpURLConnection) new URL(VERSION_URL + "?t=" + System.currentTimeMillis()).openConnection();
                con.setConnectTimeout(8000); con.setReadTimeout(8000); con.setInstanceFollowRedirects(true);
                con.setRequestProperty("Cache-Control", "no-cache");
                int code = con.getResponseCode();
                if (code != 200) throw new Exception("HTTP " + code);
                InputStream in = con.getInputStream();
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[4096]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                in.close();
                JSONObject j = new JSONObject(out.toString("UTF-8"));
                int remote = j.getInt("versionCode");
                String name = j.optString("versionName", String.valueOf(remote));
                activity.runOnUiThread(() -> {
                    if (remote > BuildConfig.VERSION_CODE) listener.onUpdateAvailable("Naya version " + name);
                    else if (manual) listener.onUpToDate();
                });
            } catch (Throwable e) {
                if (manual) activity.runOnUiThread(() -> listener.onMessage("Update check nahi ho saka. Internet check karo."));
            }
        }).start();
    }

    /** Download the new APK and open the installer; if anything goes wrong, open the link in the browser instead. */
    public void install() {
        try {
            File dir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            File old = new File(dir, "AlgoAliWalls.apk");
            if (old.exists()) old.delete();
            DownloadManager dm = (DownloadManager) activity.getSystemService(Context.DOWNLOAD_SERVICE);
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(APK_URL))
                    .setTitle("Algo Ali Walls update")
                    .setMimeType("application/vnd.android.package-archive")
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                    .setDestinationInExternalFilesDir(activity, Environment.DIRECTORY_DOWNLOADS, "AlgoAliWalls.apk");
            if (receiver == null) {
                receiver = new BroadcastReceiver() {
                    @Override public void onReceive(Context c, Intent i) {
                        if (i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -2) != downloadId) return;
                        openInstaller(dm);
                    }
                };
                IntentFilter f = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
                if (Build.VERSION.SDK_INT >= 33) activity.registerReceiver(receiver, f, Context.RECEIVER_EXPORTED);
                else activity.registerReceiver(receiver, f);
            }
            downloadId = dm.enqueue(req);
            listener.onMessage("Update download ho raha hai...");
        } catch (Throwable e) {
            openInBrowser();
        }
    }

    private void openInstaller(DownloadManager dm) {
        try {
            Uri uri = dm.getUriForDownloadedFile(downloadId);
            if (uri == null) { listener.onMessage("Download fail ho gaya. Dobara try karo."); return; }
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(i);
        } catch (Throwable e) {
            openInBrowser();
        }
    }

    private void openInBrowser() {
        try { activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(APK_URL))); } catch (Throwable ignored) { }
    }

    public void onResume() { }

    public void end() {
        if (receiver != null) { try { activity.unregisterReceiver(receiver); } catch (Throwable ignored) { } receiver = null; }
    }
}
