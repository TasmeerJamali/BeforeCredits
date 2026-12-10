package app.beforecredits.shield;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.View;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;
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

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        picker = state != null && state.getBoolean("picker");
        demo = state != null && state.getBoolean("demo");
        audio = getSystemService(AudioManager.class);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putBoolean("picker", picker);
        out.putBoolean("demo", demo);
    }

    @Override protected void onResume() {
        super.onResume();
        catalog = Choices.available(this);
        if (demo) showDemo(); else if (picker) showPicker(); else dashboard();
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus && !picker && volume != null) {
            if (lastReady != (ShieldService.connected() != null)) dashboard();
            else updateVolume();
        }
    }

    @Override public void onBackPressed() {
        if (picker || demo) dashboard(); else super.onBackPressed();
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
        String body = ready ? count + (count == 1 ? " app selected." : " apps selected.")
            : "Allow the Android app cover, then choose which apps to guard.";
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

    private void showPicker() {
        picker = true;
        base();
        add(page, label(this, "APP COVER"), 0);
        add(page, text(this, "Choose apps", 33, CREAM, true), 7);
        add(page, text(this, "Pick the apps whose screens you want covered. Your choices save as you go.", 16, MUTED, false), 6);
        add(page, button(this, "Done", true, v -> dashboard()), 14);
        EditText search = new EditText(this);
        search.setSingleLine();
        search.setHint("Search apps");
        search.setTextColor(CREAM);
        search.setHintTextColor(MUTED);
        search.setTextSize(16);
        add(page, search, 12);
        LinearLayout rows = column(this);
        add(page, rows, 6);
        renderRows(rows, "");
        page.setFocusableInTouchMode(true);
        page.requestFocus();
        search.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            public void onTextChanged(CharSequence s, int start, int before, int count) { renderRows(rows, s.toString()); }
            public void afterTextChanged(Editable e) {}
        });
    }

    private void renderRows(LinearLayout rows, String query) {
        rows.removeAllViews();
        String filter = query.trim().toLowerCase(Locale.ROOT);
        Set<String> selected = Choices.selected(this);
        for (Choices.App app : catalog) {
            if (!app.label.toLowerCase(Locale.ROOT).contains(filter) && !app.pkg.toLowerCase(Locale.ROOT).contains(filter)) continue;
            CheckBox row = new CheckBox(this);
            row.setText(app.label + "\n" + app.pkg);
            row.setTextSize(15);
            row.setTextColor(CREAM);
            row.setMinHeight(dp(this, 60));
            row.setChecked(selected.contains(app.pkg));
            row.setOnCheckedChangeListener((button, checked) -> Choices.choose(this, app.pkg, checked));
            add(rows, row, 2);
        }
        if (rows.getChildCount() == 0) add(rows, text(this, "No matching apps.", 16, MUTED, false), 14);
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
