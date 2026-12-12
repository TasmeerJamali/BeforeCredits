package app.beforecredits.shield;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.provider.Settings;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

final class Choices {
    private Choices() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("shield", Context.MODE_PRIVATE);
    }

    static Set<String> selected(Context context) {
        return new HashSet<>(prefs(context).getStringSet("apps", Collections.emptySet()));
    }

    // A foreground transition only needs membership, not a mutable copy of every choice.
    static boolean isSelected(Context context, String pkg) {
        return prefs(context).getStringSet("apps", Collections.emptySet()).contains(pkg);
    }

    static void choose(Context context, String pkg, boolean enable) {
        Set<String> values = selected(context);
        if (enable) values.add(pkg); else values.remove(pkg);
        prefs(context).edit().putStringSet("apps", values).apply();
    }

    static Set<String> handlers(PackageManager pm, Intent intent) {
        Set<String> packages = new HashSet<>();
        for (ResolveInfo item : pm.queryIntentActivities(intent, 0)) packages.add(item.activityInfo.packageName);
        return packages;
    }

    static Set<String> homes(PackageManager pm) {
        return handlers(pm, new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME));
    }

    static final class App {
        final String pkg, label, searchKey;
        App(String pkg, String label) {
            this.pkg = pkg;
            this.label = label;
            searchKey = (label + "\n" + pkg).toLowerCase(Locale.ROOT);
        }
    }

    static ArrayList<App> available(Context context) {
        PackageManager pm = context.getPackageManager();
        Set<String> excluded = homes(pm);
        excluded.addAll(handlers(pm, new Intent(Settings.ACTION_SETTINGS)));
        excluded.addAll(handlers(pm, new Intent(Intent.ACTION_DIAL)));
        excluded.add(context.getPackageName());
        excluded.add("com.android.systemui");
        excluded.add("android");
        ArrayList<App> result = new ArrayList<>();
        Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        for (ResolveInfo item : pm.queryIntentActivities(launcher, 0)) {
            String pkg = item.activityInfo.packageName;
            if (pkg.endsWith(".permissioncontroller") || pkg.endsWith(".packageinstaller")) continue;
            if (excluded.add(pkg)) result.add(new App(pkg, item.loadLabel(pm).toString()));
        }
        result.sort((a, b) -> a.label.compareToIgnoreCase(b.label));
        return result;
    }
}
