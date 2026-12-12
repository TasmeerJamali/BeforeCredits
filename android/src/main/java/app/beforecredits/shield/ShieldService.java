package app.beforecredits.shield;

import android.accessibilityservice.AccessibilityService;
import android.app.Activity;
import android.app.KeyguardManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.view.Gravity;
import android.view.View;
import android.view.ViewTreeObserver;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.widget.Toast;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import static app.beforecredits.shield.Look.*;

public final class ShieldService extends AccessibilityService {
    private static ShieldService instance;
    // The dashboard and the service share a process and run on its main thread.
    private static final Set<Runnable> connectionListeners = new HashSet<>();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private WindowManager windows;
    private View cover;
    private String covered, active, revealed, opening, atLock;
    private boolean registered, exiting;
    private Set<String> homeApps = Collections.emptySet();

    static ShieldService connected() { return instance; }
    static void observeConnection(Runnable listener) { connectionListeners.add(listener); }
    static void stopObserving(Runnable listener) { connectionListeners.remove(listener); }

    private static void setConnected(ShieldService service) {
        if (instance == service) return;
        instance = service;
        for (Runnable listener : connectionListeners) listener.run();
    }

    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (Intent.ACTION_SCREEN_OFF.equals(i.getAction())) {
                atLock = active;
                endVisit();
            } else if (atLock != null && !locked()) {
                String candidate = atLock;
                atLock = null;
                if (Choices.isSelected(ShieldService.this, candidate)) enter(candidate);
            }
        }
    };

    @Override protected void onServiceConnected() {
        super.onServiceConnected();
        windows = getSystemService(WindowManager.class);
        homeApps = Choices.homes(getPackageManager());
        if (!registered) {
            IntentFilter filter = new IntentFilter(Intent.ACTION_SCREEN_OFF);
            filter.addAction(Intent.ACTION_SCREEN_ON);
            filter.addAction(Intent.ACTION_USER_PRESENT);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, filter, Context.RECEIVER_NOT_EXPORTED);
            else registerReceiver(screen, filter);
            registered = true;
        }
        setConnected(this);
    }

    private boolean locked() {
        return !getSystemService(PowerManager.class).isInteractive()
            || getSystemService(KeyguardManager.class).isKeyguardLocked();
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
            || event.getPackageName() == null || locked()) return;
        String pkg = event.getPackageName().toString();
        // Creating our overlay emits its own window event. Only the real settings activity ends a visit.
        if (getPackageName().equals(pkg) && !MainActivity.class.getName().contentEquals(
                event.getClassName() == null ? "" : event.getClassName())) return;
        atLock = null;
        if (exiting) {
            if (homeApps.contains(pkg) || getPackageName().equals(pkg)) finishExit();
            return;
        }
        if (opening != null && !opening.equals(pkg)) return;
        opening = null;
        handler.removeCallbacks(openTimeout);
        if (Choices.isSelected(this, pkg)) { enter(pkg); return; }
        // Never leave an opaque layer above a system permission dialog, notification shade or volume panel.
        // Moving home first also ends the guarded visit if the system surface is transient.
        if (cover != null && !homeApps.contains(pkg) && !getPackageName().equals(pkg)
                && (systemSurface(pkg) || !activityWindow(pkg, event.getClassName()))) {
            goHome();
            return;
        }
        endVisit();
    }

    private boolean activityWindow(String pkg, CharSequence eventClass) {
        if (eventClass == null) return false;
        try {
            getPackageManager().getActivityInfo(new ComponentName(pkg, eventClass.toString()), 0);
            return true;
        } catch (PackageManager.NameNotFoundException | SecurityException ignored) {
            return false;
        }
    }

    private boolean systemSurface(String pkg) {
        return pkg.equals("android") || pkg.equals("com.android.systemui")
            || pkg.endsWith(".permissioncontroller") || pkg.endsWith(".packageinstaller");
    }

    private void enter(String pkg) {
        if (!pkg.equals(active)) revealed = null;
        active = pkg;
        if (!pkg.equals(revealed) && !pkg.equals(covered)) showCover(pkg);
    }

    void openCovered(Activity owner, String pkg, Intent intent) {
        if (!Choices.isSelected(this, pkg)) return;
        endVisit();
        opening = pkg;
        active = pkg;
        if (!showCover(pkg)) return;
        View surface = cover;
        surface.getViewTreeObserver().addOnDrawListener(new ViewTreeObserver.OnDrawListener() {
            private boolean queued;
            @Override public void onDraw() {
                if (queued) return;
                queued = true;
                surface.postOnAnimation(() -> {
                    if (surface.getViewTreeObserver().isAlive())
                        surface.getViewTreeObserver().removeOnDrawListener(this);
                    if (surface != cover || !pkg.equals(opening)) return;
                    try { owner.startActivity(intent); }
                    catch (RuntimeException e) {
                        endVisit();
                        Toast.makeText(ShieldService.this, "This app could not open.", Toast.LENGTH_SHORT).show();
                    }
                });
            }
        });
        handler.postDelayed(openTimeout, 5000);
    }

    private final Runnable openTimeout = () -> {
        if (opening != null) goHome();
    };

    private String appName(String pkg) {
        PackageManager pm = getPackageManager();
        try { return pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString(); }
        catch (PackageManager.NameNotFoundException e) { return "This app"; }
    }

    private boolean showCover(String pkg) {
        removeCover();
        CoverView surface = new CoverView(this, appName(pkg), this::goHome, () -> {
            if (pkg.equals(active) && pkg.equals(covered) && !exiting && opening == null) {
                revealed = pkg;
                removeCover();
            }
        });
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(MATCH, MATCH,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SECURE,
            PixelFormat.OPAQUE);
        lp.gravity = Gravity.FILL;
        lp.setTitle("BeforeCredits app cover");
        try {
            windows.addView(surface, lp);
            cover = surface;
            covered = pkg;
            return true;
        } catch (RuntimeException e) {
            endVisit();
            performGlobalAction(GLOBAL_ACTION_HOME);
            Toast.makeText(this, "App cover unavailable. Check Accessibility.", Toast.LENGTH_LONG).show();
            return false;
        }
    }

    private void goHome() {
        if (exiting) return;
        exiting = true;
        opening = null;
        revealed = null;
        handler.removeCallbacks(openTimeout);
        if (!performGlobalAction(GLOBAL_ACTION_HOME)) {
            try { startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
            catch (RuntimeException ignored) { /* Android's system navigation remains available. */ }
        }
        // A device may withhold the new HOME event, especially under a system modal.
        // Allow access to the system surface even on those devices.
        handler.postDelayed(exitTimeout, 900);
    }

    private final Runnable exitTimeout = this::finishExit;

    private void finishExit() {
        exiting = false;
        endVisit();
    }

    private void removeCover() {
        View previous = cover;
        cover = null;
        covered = null;
        // addView() registers the window before the first traversal attaches its view.
        // An immediate app switch can cancel that traversal while the window is pending.
        if (previous != null) {
            try { windows.removeViewImmediate(previous); }
            catch (IllegalArgumentException ignored) { /* Window manager already removed it. */ }
        }
    }

    private void endVisit() {
        handler.removeCallbacks(openTimeout);
        handler.removeCallbacks(exitTimeout);
        exiting = false;
        opening = null;
        active = null;
        revealed = null;
        removeCover();
    }

    @Override public void onInterrupt() {
        if (active != null && revealed != null) {
            revealed = null;
            enter(active);
        }
    }

    private void disconnect() {
        if (instance == this) setConnected(null);
        if (registered) { unregisterReceiver(screen); registered = false; }
        atLock = null;
        endVisit();
    }

    @Override public boolean onUnbind(Intent intent) {
        disconnect();
        return super.onUnbind(intent);
    }

    @Override public void onDestroy() {
        disconnect();
        super.onDestroy();
    }
}
