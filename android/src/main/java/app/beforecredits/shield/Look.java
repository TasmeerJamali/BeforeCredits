package app.beforecredits.shield;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

final class Look {
    static final int INK = 0xff12161b, PANEL = 0xff20272c, CREAM = 0xfff5f1e6;
    static final int LIME = 0xffcbf374, MUTED = 0xffb6c0bc, LINE = 0xff3b4546;
    static final int MATCH = -1, WRAP = -2;
    private Look() {}

    static int dp(Context c, int size) {
        return Math.round(size * c.getResources().getDisplayMetrics().density);
    }

    static LinearLayout column(Context c) {
        LinearLayout result = new LinearLayout(c);
        result.setOrientation(LinearLayout.VERTICAL);
        return result;
    }

    static void pad(View v, int x, int y) {
        v.setPadding(dp(v.getContext(), x), dp(v.getContext(), y), dp(v.getContext(), x), dp(v.getContext(), y));
    }

    static GradientDrawable shape(Context c, int color, int radius) {
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(color);
        bg.setCornerRadius(dp(c, radius));
        return bg;
    }

    static TextView text(Context c, String value, float sp, int color, boolean bold) {
        TextView v = new TextView(c);
        v.setText(value);
        v.setTextSize(sp);
        v.setTextColor(color);
        v.setTypeface(Typeface.create(bold ? "sans-serif-medium" : "sans-serif", Typeface.NORMAL));
        v.setIncludeFontPadding(false);
        return v;
    }

    static TextView label(Context c, String value) {
        TextView v = text(c, value, 12, LIME, true);
        v.setLetterSpacing(.10f);
        return v;
    }

    static Button button(Context c, String label, boolean primary, View.OnClickListener listener) {
        Button b = new Button(c);
        b.setAllCaps(false);
        b.setText(label);
        b.setTextSize(16);
        b.setTextColor(primary ? INK : CREAM);
        b.setBackground(new android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(primary ? 0x35000000 : 0x40ffffff),
            shape(c, primary ? LIME : PANEL, 14), null));
        b.setMinHeight(dp(c, 50));
        b.setGravity(Gravity.CENTER);
        pad(b, 14, 10);
        b.setOnClickListener(listener);
        return b;
    }

    static void add(LinearLayout parent, View child, int top) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(MATCH, WRAP);
        lp.topMargin = dp(parent.getContext(), top);
        parent.addView(child, lp);
    }
}
