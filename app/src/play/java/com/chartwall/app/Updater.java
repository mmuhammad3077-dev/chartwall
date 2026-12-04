package com.chartwall.app;

import android.app.Activity;

import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.UpdateAvailability;

/**
 * Play build: Google Play in-app updates. Play also updates the app in the background on its own;
 * this lets the user update right away from inside the app.
 */
public final class Updater {
    public interface Listener {
        void onUpdateAvailable(String label);
        void onUpToDate();
        void onMessage(String msg);
    }

    private static final int REQUEST = 4711;
    private final Activity activity;
    private final Listener listener;
    private final AppUpdateManager manager;
    private AppUpdateInfo info;

    public Updater(Activity activity, Listener listener) {
        this.activity = activity;
        this.listener = listener;
        manager = AppUpdateManagerFactory.create(activity);
    }

    public static String currentVersion() { return BuildConfig.VERSION_NAME; }

    public void check(boolean manual) {
        manager.getAppUpdateInfo()
                .addOnSuccessListener(i -> {
                    if (i.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE && i.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
                        info = i;
                        listener.onUpdateAvailable("Naya version Play Store par aa gaya");
                    } else if (manual) listener.onUpToDate();
                })
                .addOnFailureListener(e -> {
                    if (manual) listener.onMessage("Update check nahi ho saka. App Play Store se install honi chahiye.");
                });
    }

    @SuppressWarnings("deprecation")
    public void install() {
        if (info == null) { check(true); return; }
        try {
            manager.startUpdateFlowForResult(info, activity, AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build(), REQUEST);
        } catch (Throwable e) {
            listener.onMessage("Play Store khol kar update karo.");
        }
    }

    /** If an update was started and the user left the app, Play wants the flow resumed. */
    @SuppressWarnings("deprecation")
    public void onResume() {
        manager.getAppUpdateInfo().addOnSuccessListener(i -> {
            if (i.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
                try { manager.startUpdateFlowForResult(i, activity, AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build(), REQUEST); } catch (Throwable ignored) { }
            }
        });
    }

    public void end() { }
}
