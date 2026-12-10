package app.beforecredits.shield;

import android.animation.ValueAnimator;
import android.content.Context;
import android.database.ContentObserver;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.View;
import android.view.animation.LinearInterpolator;

/** Original enamel-shield character. Its cuff and finger rotate as one piece. */
final class BouncerArt extends View {
    private final Drawable body, hand;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path sparkle = new Path();
    private final Shader backdrop = new LinearGradient(0, 0, 0, 216,
        new int[]{0xff24232d, 0xff1b1d26, 0xff151820}, null, Shader.TileMode.CLAMP);
    private final Shader halo = new RadialGradient(153, 96, 113,
        new int[]{0x54d9ad52, 0x19d9ad52, 0x00d9ad52}, null, Shader.TileMode.CLAMP);
    private final ValueAnimator entry = ValueAnimator.ofFloat(0f, 1f);
    private final ValueAnimator wag = ValueAnimator.ofFloat(0f, 1f);
    private float spring, wave;
    private final ContentObserver motionChanges = new ContentObserver(new Handler(Looper.getMainLooper())) {
        @Override public void onChange(boolean self) { updateMotion(); }
    };

    BouncerArt(Context context) {
        super(context);
        body = context.getDrawable(R.drawable.bouncer_body).mutate();
        hand = context.getDrawable(R.drawable.bouncer_hand).mutate();
        body.setBounds(0, 0, 320, 216);
        hand.setBounds(0, 0, 320, 216);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        setLayerType(View.LAYER_TYPE_HARDWARE, null);
        sparkle.moveTo(0, -7); sparkle.quadTo(1, -1, 6, 0);
        sparkle.quadTo(1, 1, 0, 7); sparkle.quadTo(-1, 1, -6, 0);
        sparkle.quadTo(-1, -1, 0, -7); sparkle.close();
        entry.setDuration(740);
        entry.setInterpolator(new LinearInterpolator());
        entry.addUpdateListener(a -> {
            float t = (float) a.getAnimatedValue();
            spring = t == 1f ? 0f : (float) (Math.exp(-6d * t) * Math.cos(13d * t));
            invalidate();
        });
        wag.setDuration(2700);
        wag.setRepeatCount(ValueAnimator.INFINITE);
        wag.setInterpolator(new LinearInterpolator());
        wag.addUpdateListener(a -> {
            float t = (float) a.getAnimatedValue();
            // Two gentle finger wags, followed by a little hold.
            double beat = Math.min(1d, t / .73d);
            wave = (float) (Math.sin(beat * 4d * Math.PI) * Math.sin(beat * Math.PI));
            invalidate();
        });
    }

    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        getContext().getContentResolver().registerContentObserver(
            Settings.Global.getUriFor(Settings.Global.ANIMATOR_DURATION_SCALE), false, motionChanges);
        updateMotion();
    }

    @Override protected void onWindowVisibilityChanged(int visibility) {
        super.onWindowVisibilityChanged(visibility);
        if (isAttachedToWindow() && wag != null) updateMotion();
    }

    @Override protected void onDetachedFromWindow() {
        getContext().getContentResolver().unregisterContentObserver(motionChanges);
        stopMotion();
        super.onDetachedFromWindow();
    }

    private void updateMotion() {
        if (getWindowVisibility() != VISIBLE || !ValueAnimator.areAnimatorsEnabled()) {
            stopMotion();
        } else if (!wag.isStarted()) {
            entry.start();
            wag.start();
        }
    }

    private void stopMotion() {
        entry.cancel();
        wag.cancel();
        spring = wave = 0f;
        invalidate();
    }

    @Override protected void onDraw(Canvas canvas) {
        int w = getWidth(), h = getHeight();
        float sx = w / 320f, sy = h / 216f;
        canvas.save();
        canvas.scale(sx, sy);
        paint.setColor(0xffffffff);
        paint.setShader(backdrop);
        canvas.drawRoundRect(0, 0, 320, 216, 16, 16, paint);
        paint.setShader(halo);
        canvas.drawRect(1, 1, 319, 215, paint);
        paint.setShader(null);
        // Shutter slats and sprocket holes stay behind the character.
        for (int y = 20; y < 200; y += 28) {
            paint.setColor(0x2403060c); canvas.drawRect(13, y, 307, y + 2, paint);
            paint.setColor(0x09fff2cf); canvas.drawRect(13, y + 2, 307, y + 3, paint);
        }
        for (int x : SPROCKETS) {
            paint.setColor(0xff101219);
            canvas.drawRoundRect(x, 7, x + 7, 10, 1.5f, 1.5f, paint);
            canvas.drawRoundRect(x, 205, x + 7, 208, 1.5f, 1.5f, paint);
        }
        canvas.restore();

        float unit = Math.min(sx, sy);
        canvas.save();
        canvas.translate((w - 320f * unit) / 2, (h - 216f * unit) / 2);
        canvas.scale(unit, unit);
        paint.setColor(0x8a080b11); canvas.drawOval(86, 188, 216, 201, paint);
        star(canvas, 73, 61, .80f); star(canvas, 267, 139, .57f);
        canvas.scale(1f + .09f * spring, 1f - .17f * spring, 155, 196);
        canvas.translate(0, -9f * spring);
        body.draw(canvas);
        canvas.rotate(-4f + 13f * wave, 218, 118);
        hand.draw(canvas);
        canvas.restore();
    }

    private static final int[] SPROCKETS = {13, 28, 43, 58, 73, 88, 103, 118, 133, 148, 163, 178, 193, 208, 223, 238, 253, 268, 283, 298};

    private void star(Canvas canvas, int x, int y, float scale) {
        canvas.save();
        canvas.translate(x, y);
        canvas.scale(scale, scale);
        paint.setColor(0xffddbf75);
        canvas.drawPath(sparkle, paint);
        canvas.restore();
    }
}
