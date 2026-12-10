package app.beforecredits.shield;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.graphics.drawable.RippleDrawable;
import android.graphics.drawable.StateListDrawable;
import android.view.Gravity;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import static app.beforecredits.shield.Look.*;

/** The same opaque cover is used in the service and the safe rehearsal screen. */
final class CoverView extends ScrollView {
    private final LinearLayout panel;
    private final BouncerArt hero;

    CoverView(Context context, String app, Runnable safety, Runnable reveal) {
        super(context);
        setFillViewport(true);
        setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
            new int[]{0xff191c23, 0xff11141b, 0xff101318}));
        setVerticalScrollBarEnabled(false);
        boolean compact = context.getResources().getConfiguration().screenHeightDp < 520;
        FrameLayout wrapper = new FrameLayout(context);
        addView(wrapper, new ScrollView.LayoutParams(MATCH, WRAP));
        panel = column(context);
        pad(panel, 24, compact ? 14 : 24);
        FrameLayout.LayoutParams fit = new FrameLayout.LayoutParams(MATCH, WRAP, Gravity.CENTER);
        wrapper.addView(panel, fit);

        TextView name = label(context, "BEFORECREDITS");
        name.setTextColor(0xffdfc681);
        name.setGravity(Gravity.CENTER);
        name.setLetterSpacing(.15f);
        add(panel, name, 0);
        hero = new BouncerArt(context);
        LinearLayout.LayoutParams stage = new LinearLayout.LayoutParams(MATCH, dp(context, 200));
        stage.topMargin = dp(context, 12);
        panel.addView(hero, stage);

        TextView headline = text(context, "No no, uh-uh!", compact ? 32 : 39, CREAM, true);
        headline.setTypeface(Typeface.create("sans-serif-black", Typeface.NORMAL));
        headline.setGravity(Gravity.CENTER);
        headline.setShadowLayer(dp(context, 1), 0, dp(context, 2), 0xff06070b);
        add(panel, headline, compact ? 9 : 17);
        TextView body = text(context, app + " is covered. Go home safely or reveal the whole app for this visit.", 16, MUTED, false);
        body.setGravity(Gravity.CENTER);
        add(panel, body, 7);
        add(panel, raisedButton(context, "Back to safety", true, safety), compact ? 14 : 22);
        add(panel, raisedButton(context, "Reveal anyway", false, reveal), 10);
    }

    @Override protected void onMeasure(int widthSpec, int heightSpec) {
        Context c = getContext();
        int panelWidth = Math.min(MeasureSpec.getSize(widthSpec), dp(c, 480));
        panel.getLayoutParams().width = panelWidth;
        int artLimit = MeasureSpec.getSize(heightSpec) < dp(c, 520) ? 132 : 225;
        hero.getLayoutParams().height = Math.max(dp(c, 80),
            Math.min(dp(c, artLimit), Math.round((panelWidth - dp(c, 48)) * .65f)));
        super.onMeasure(widthSpec, heightSpec);
    }

    private static Button raisedButton(Context c, String title, boolean primary, Runnable action) {
        Button button = button(c, title, primary, v -> action.run());
        button.setTextSize(17);
        button.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD));
        button.setMinimumHeight(dp(c, 56));
        button.setStateListAnimator(null);
        StateListDrawable states = new StateListDrawable();
        states.addState(new int[]{android.R.attr.state_pressed}, bevel(c, primary, true));
        states.addState(new int[0], bevel(c, primary, false));
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(0x29454c35), states, null));
        return button;
    }

    private static Drawable bevel(Context c, boolean primary, boolean pressed) {
        GradientDrawable base = shape(c, primary ? 0xff637e38 : 0xff0a0c12, 15);
        GradientDrawable face = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
            primary ? new int[]{0xffe3f99a, 0xffb8df68} : new int[]{0xff37404b, 0xff272e39});
        face.setCornerRadius(dp(c, 15));
        face.setStroke(dp(c, 1), primary ? 0xffedffbb : 0xff58606b);
        LayerDrawable result = new LayerDrawable(new Drawable[]{base, face});
        result.setLayerInset(1, 0, dp(c, pressed ? 3 : 0), 0, dp(c, pressed ? 1 : 5));
        return result;
    }
}
