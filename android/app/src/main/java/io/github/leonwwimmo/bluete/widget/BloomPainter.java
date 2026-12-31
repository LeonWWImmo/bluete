package io.github.leonwwimmo.bluete.widget;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.text.TextPaint;

/** Zeichnet dieselbe Blüte wie src/ui/bloomGeometry.ts. Änderungen dort gehören auch hierher. */
final class BloomPainter {
    /** Reihenfolge wie NUTRIENTS in src/domain/nutrients.ts: abwechselnd Vitamin und Mineralstoff. */
    private static final int[][] COLORS = {
        {0xFFFBD5D6, 0xFFE07F97, 0}, // C
        {0xFFDCD3F6, 0xFF9580CF, 1}, // Ca
        {0xFFFCDCCB, 0xFFE88D7C, 0}, // D
        {0xFFD2D6F7, 0xFF7F8BD0, 1}, // Mg
        {0xFFF9C9D3, 0xFFD56B8C, 0}, // B12
        {0xFFE4D0F2, 0xFFA578C4, 1}, // Fe
        {0xFFFDE2C4, 0xFFEB9B74, 0}, // A
        {0xFFD6DCF8, 0xFF8597D3, 1}, // Zn
        {0xFFFBD0CD, 0xFFDD7383, 0}, // B9
        {0xFFDDD0F5, 0xFF8D74C9, 1}, // K
        {0xFFF9D6E0, 0xFFD97FA3, 0}, // B6
        {0xFFD9D5F7, 0xFF9187CF, 1}, // I
    };

    private static final int GREEN = 0xFF12382C;
    private static final int BUTTER = 0xFFF5D98B;
    private static final int OUTLINE = 0xB3FFFFFF;
    private static final int SHADOW = 0x59000000;
    private static final int STAMENS = 36;
    private static final float WIDTH_FACTOR = 0.31f;
    private static final float MINERAL_WIDTH = 1.06f;

    private BloomPainter() {}

    /** Nur die Blüte, der Hintergrund bleibt durchsichtig. */
    static Bitmap paint(Day day, int width, int height) {
        Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        canvas.translate(width / 2f, height / 2f);
        paintBloom(canvas, day, Math.min(width, height) * 0.48f);
        return bitmap;
    }

    private static void paintBloom(Canvas canvas, Day day, float radius) {
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.STROKE);
        paint.setColor(OUTLINE);
        paint.setStrokeWidth(radius * 0.01f);
        // Der Schatten hält die Linien auch auf hellen Hintergründen sichtbar.
        paint.setShadowLayer(radius * 0.012f, 0, 0, SHADOW);
        paint.setPathEffect(new DashPathEffect(new float[] {radius * 0.025f, radius * 0.03f}, 0));
        for (int i = 0; i < Day.PETALS; i++) {
            canvas.save();
            canvas.rotate(i * 30f);
            canvas.drawPath(petal(radius, WIDTH_FACTOR * widthOf(i) * radius), paint);
            canvas.restore();
        }
        paint.setPathEffect(null);
        paint.clearShadowLayer();
        // Mineralstoffe liegen hinten, Vitamine vorne.
        for (int layer = 1; layer >= 0; layer--) {
            for (int i = 0; i < Day.PETALS; i++) {
                if (COLORS[i][2] != layer) continue;
                float share = day.shares[i] / 100f;
                float inner = radius * 0.24f;
                float length = inner + (radius - inner) * share;
                float width = WIDTH_FACTOR * widthOf(i) * length * (0.72f + 0.28f * share);
                canvas.save();
                canvas.rotate(i * 30f);
                paint.setStyle(Paint.Style.FILL);
                paint.setColor(Color.WHITE);
                paint.setShader(
                        new LinearGradient(
                                0, -length * 0.2f, 0, -length,
                                COLORS[i][1], COLORS[i][0], Shader.TileMode.CLAMP));
                paint.setShadowLayer(radius * 0.03f, 0, radius * 0.012f, SHADOW);
                canvas.drawPath(petal(length, width), paint);
                paint.clearShadowLayer();
                paint.setShader(null);
                paint.setColor(COLORS[i][1]);
                paint.setAlpha(71);
                canvas.drawPath(shade(length, width), paint);
                paint.setStyle(Paint.Style.STROKE);
                paint.setStrokeWidth(radius * 0.007f);
                paint.setAlpha(140);
                canvas.drawPath(veins(length, width), paint);
                canvas.restore();
            }
        }
        paintHeart(canvas, day, radius * 0.275f);
    }

    private static float widthOf(int index) {
        return COLORS[index][2] == 1 ? MINERAL_WIDTH : 1f;
    }

    private static void paintHeart(Canvas canvas, Day day, float radius) {
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(0x330B2A20);
        canvas.drawCircle(0, radius * 0.07f, radius * 1.02f, paint);
        paint.setColor(BUTTER);
        canvas.drawCircle(0, 0, radius, paint);
        for (int i = 0; i < STAMENS; i++) {
            double angle = Math.toRadians(i * 360.0 / STAMENS);
            boolean reached = i * 100 < day.energy * STAMENS;
            paint.setColor(reached ? 0xFFB9762A : 0xFFD9BD6D);
            canvas.drawCircle(
                    (float) Math.sin(angle) * radius * 0.845f,
                    (float) -Math.cos(angle) * radius * 0.845f,
                    radius * (reached ? 0.058f : 0.038f),
                    paint);
        }
        TextPaint text = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        text.setTextAlign(Paint.Align.CENTER);
        text.setColor(GREEN);
        text.setTypeface(Typeface.create(Typeface.SERIF, Typeface.NORMAL));
        text.setTextSize(radius * (day.energy > 99 ? 0.5f : 0.58f));
        canvas.drawText(day.energy + " %", 0, radius * 0.13f, text);
        text.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        text.setTextSize(radius * 0.26f);
        canvas.drawText("Energie", 0, radius * 0.47f, text);
    }

    private static Path petal(float r, float w) {
        Path path = new Path();
        path.moveTo(0, 0);
        path.cubicTo(-w * 0.55f, -r * 0.22f, -w * 1.12f, -r * 0.74f, -w * 0.42f, -r * 0.94f);
        path.quadTo(-w * 0.16f, -r * 1.012f, 0, -r * 0.965f);
        path.quadTo(w * 0.16f, -r * 1.012f, w * 0.42f, -r * 0.94f);
        path.cubicTo(w * 1.12f, -r * 0.74f, w * 0.55f, -r * 0.22f, 0, 0);
        path.close();
        return path;
    }

    private static Path shade(float r, float w) {
        Path path = new Path();
        path.moveTo(0, 0);
        path.cubicTo(w * 0.55f, -r * 0.22f, w * 1.12f, -r * 0.74f, w * 0.42f, -r * 0.94f);
        path.quadTo(w * 0.16f, -r * 1.012f, 0, -r * 0.965f);
        path.close();
        return path;
    }

    private static Path veins(float r, float w) {
        Path path = new Path();
        path.moveTo(0, -r * 0.3f);
        path.lineTo(0, -r * 0.86f);
        path.moveTo(-w * 0.1f, -r * 0.32f);
        path.quadTo(-w * 0.5f, -r * 0.6f, -w * 0.34f, -r * 0.82f);
        path.moveTo(w * 0.1f, -r * 0.32f);
        path.quadTo(w * 0.5f, -r * 0.6f, w * 0.34f, -r * 0.82f);
        return path;
    }
}
