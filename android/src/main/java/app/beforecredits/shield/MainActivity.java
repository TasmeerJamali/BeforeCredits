package app.beforecredits.shield;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import static app.beforecredits.shield.Look.*;

public final class MainActivity extends Activity {
    private boolean picker;
    private boolean demo;
    private boolean lastReady;
    private AudioManager audio;
    private LinearLayout page;
    private TextView volume;
    private Button audioButton;
    private ArrayList<Choices.App> catalog;
    private AppPicker appPicker;
    private String searchQuery = "";
    private boolean onlySelected;
    private final Runnable connectionChanged = this::refreshConnection;
    private final ExecutorService appLoader = Executors.newSingleThreadExecutor();
    private int loadGeneration;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        picker = state != null && state.getBoolean("picker");
        demo = state != null && state.getBoolean("demo");
        if (state != null) {
            searchQuery = state.getString("searchQuery", "");
            onlySelected = state.getBoolean("onlySelected");
        }
        audio = getSystemService(AudioManager.class);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        base();
        add(page, text(this, "BeforeCredits", 38, CREAM, true), 8);
        add(page, text(this, "Loading installed apps…", 16, MUTED, false), 12);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putBoolean("picker", picker);
        out.putBoolean("demo", demo);
        rememberFilters();
        out.putString("searchQuery", searchQuery);
        out.putBoolean("onlySelected", onlySelected);
    }

    @Override protected void onStart() {
        super.onStart();
        ShieldService.observeConnection(connectionChanged);
        refreshConnection();
        // Querying launchers and loading their labels can involve hundreds of packages.
        // Leave the main thread free for the shield and ignore results from an old visit.
        int generation = ++loadGeneration;
        appLoader.execute(() -> {
            ArrayList<Choices.App> apps = Choices.available(getApplicationContext());
            runOnUiThread(() -> {
                if (generation != loadGeneration || isFinishing()) return;
                catalog = apps;
                if (demo) showDemo(); else if (picker) showPicker(); else dashboard();
            });
        });
    }

    @Override protected void onStop() {
        ShieldService.stopObserving(connectionChanged);
        loadGeneration++;
        super.onStop();
    }

    @Override protected void onDestroy() {
        appLoader.shutdownNow();
        super.onDestroy();
    }

    private void refreshConnection() {
        if (volume != null && lastReady != (ShieldService.connected() != null)) dashboard();
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus && !picker && volume != null) {
            refreshConnection();
            updateVolume();
        }
    }

    @Override public void onBackPressed() {
        if (catalog != null && (picker || demo)) dashboard(); else super.onBackPressed();
    }

    private void base() {
        volume = null;
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(INK);
        page = column(this);
        pad(page, 24, 26);
        scroll.addView(page);
        setContentView(scroll);
    }

    private void dashboard() {
        picker = false;
        demo = false;
        appPicker = null;
        searchQuery = "";
        onlySelected = false;
        base();
        add(page, label(this, "AVENGERS: DOOMSDAY"), 0);
        add(page, text(this, "BeforeCredits", 38, CREAM, true), 8);
        add(page, text(this, "Keep feeds covered until you decide to look.", 17, MUTED, false), 6);

        LinearLayout card = column(this);
        pad(card, 18, 18);
        card.setBackground(shape(this, PANEL, 20));
        add(page, card, 25);
        boolean ready = ShieldService.connected() != null;
        lastReady = ready;
        Set<String> selected = Choices.selected(this);
        int count = 0;
        for (Choices.App app : catalog) if (selected.contains(app.pkg)) count++;
        String title = ready ? (count == 0 ? "Choose your apps" : "Your shield is on") : "Enable your shield";
        add(card, text(this, title, 24, CREAM, true), 0);
        String selection = count + (count == 1 ? " app selected." : " apps selected.");
        String body = ready
            ? (count == 0 ? "Select at least one app to start covering its screen." : selection + " Leaving an app resets its cover.")
            : (count == 0 ? "Allow the Android app cover, then choose which apps to guard."
                : selection + " Enable the app cover to protect them.");
        add(card, text(this, body, 15, MUTED, false), 6);
        add(card, button(this, ready ? "Choose apps" : "Set up app cover", true,
            v -> { if (ready) showPicker(); else explainAccess(); }), 16);
        if (!ready) add(page, button(this, "Choose apps", false, v -> showPicker()), 9);

        add(page, text(this, "Sound before you open", 21, CREAM, true), 24);
        volume = text(this, "", 15, MUTED, false);
        add(page, volume, 6);
        audioButton = button(this, "Mute media", false, v -> handleAudio());
        add(page, audioButton, 10);
        updateVolume();

        if (count > 0) {
            add(page, text(this, "Open with cover in place", 21, CREAM, true), 24);
            add(page, text(this, ready ? "Opening from here puts the cover up first." : "Enable the app cover to use these shortcuts.", 15, MUTED, false), 6);
            for (Choices.App app : catalog) {
                if (selected.contains(app.pkg)) {
                    Button b = button(this, "Open " + app.label, false, v -> openCovered(app));
                    b.setEnabled(ready);
                    b.setAlpha(ready ? 1f : .55f);
                    add(page, b, 8);
                }
            }
        }
        add(page, button(this, "Try the practice cover", false, v -> showDemo()), 24);
        add(page, button(this, "How protection works", false, v -> help()), 8);
        if (ready) add(page, button(this, "Accessibility settings", false, v -> accessibility()), 8);
    }

    private void showDemo() {
        demo = true;
        picker = false;
        volume = null;
        setContentView(new CoverView(this, "Practice feed", this::dashboard, () -> {
            dashboard();
            toast("Practice feed revealed.");
        }));
    }

    private void rememberFilters() {
        if (appPicker != null) {
            searchQuery = appPicker.query();
            onlySelected = appPicker.onlySelected();
        }
    }

    private void showPicker() {
        rememberFilters();
        picker = true;
        volume = null;
        appPicker = new AppPicker(this, catalog, searchQuery, onlySelected, this::dashboard);
        setContentView(appPicker);
    }

    private void explainAccess() {
        new AlertDialog.Builder(this).setTitle("Allow the app cover?")
            .setMessage("BeforeCredits uses Android Accessibility to see which app opens and put an opaque cover over the apps you choose. It uses window changes locally. It does not read messages, inspect posts, collect screenshots or listen to audio.\n\nIn Accessibility, select BeforeCredits app cover and turn it on.")
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Open settings", (d, w) -> accessibility()).show();
    }

    private void accessibility() { openSettings(Settings.ACTION_ACCESSIBILITY_SETTINGS); }

    private void openSettings(String action) {
        try { startActivity(new Intent(action)); }
        catch (ActivityNotFoundException e) { toast("Open Android Settings to continue."); }
    }

    private int mediaLevel() { return audio.getStreamVolume(AudioManager.STREAM_MUSIC); }

    private void updateVolume() {
        int current = mediaLevel();
        volume.setText("Media volume on this output: " + current + " / " + audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
            + ". Muting lasts until you raise it. Check headphones, Bluetooth and casting separately.");
        audioButton.setText(current > 0 && !audio.isVolumeFixed() ? "Mute media on this output" : "Open volume controls");
    }

    private void handleAudio() {
        if (mediaLevel() == 0 || audio.isVolumeFixed()) {
            openSettings(Build.VERSION.SDK_INT >= 29 ? Settings.Panel.ACTION_VOLUME : Settings.ACTION_SOUND_SETTINGS);
            return;
        }
        try {
            audio.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0);
            audioButton.postDelayed(() -> {
                if (isFinishing() || isDestroyed() || picker || volume == null) return;
                updateVolume();
                toast(mediaLevel() == 0 ? "Media muted. Raise it when you are ready." : "Use your device volume controls.");
            }, 300);
        } catch (SecurityException e) { toast("Use your device volume controls."); }
        updateVolume();
    }

    private void openCovered(Choices.App app) {
        ShieldService service = ShieldService.connected();
        Intent launch = getPackageManager().getLaunchIntentForPackage(app.pkg);
        if (service == null || launch == null) {
            toast("Check accessibility and the installed app.");
            dashboard();
            return;
        }
        service.openCovered(this, app.pkg, launch);
    }

    private void help() {
        new AlertDialog.Builder(this).setTitle("How protection works")
            .setMessage("The whole selected app stays behind a cover until you choose Reveal anyway. Back to safety takes you home with the cover up. Leaving the app or locking the phone ends a reveal.\n\nFor the earliest cover, mute media first and use an Open shortcut here. Opening from another app or the launcher can show a frame before Android reports the switch.\n\nUse one full-screen app at a time. Notifications, Recents previews, split screen, picture-in-picture, casting and other displays can expose content. Hide sensitive notification previews in Android.\n\nIf sideload protection disables setup, open Settings → Apps → BeforeCredits → More → Allow restricted settings if you trust this APK, then return to Accessibility.")
            .setPositiveButton("Done", null).show();
    }

    private void toast(String message) { Toast.makeText(this, message, Toast.LENGTH_SHORT).show(); }
}
