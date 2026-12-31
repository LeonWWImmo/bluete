package io.github.leonwwimmo.bluete.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

public class BloomWidget extends AppWidgetProvider {
    private static final int DEFAULT_DP = 150;
    /** Grössere Bilder lehnt Android ab. */
    private static final int MAX_PIXELS = 900;

    static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (int id : manager.getAppWidgetIds(new ComponentName(context, BloomWidget.class))) {
            update(context, manager, id);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    @Override
    public void onAppWidgetOptionsChanged(
            Context context, AppWidgetManager manager, int id, Bundle options) {
        update(context, manager, id);
    }

    private static void update(Context context, AppWidgetManager manager, int id) {
        Bundle options = manager.getAppWidgetOptions(id);
        // Im Hochformat gilt die kleinste Breite zusammen mit der grössten Höhe.
        int widthDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int heightDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        if (widthDp <= 0) widthDp = DEFAULT_DP;
        if (heightDp <= 0) heightDp = DEFAULT_DP;
        float density = context.getResources().getDisplayMetrics().density;
        float scale = Math.min(density, (float) MAX_PIXELS / Math.max(widthDp, heightDp));
        int width = Math.round(widthDp * scale);
        int height = Math.round(heightDp * scale);

        Day day = Day.today(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget);
        views.setImageViewBitmap(R.id.picture, BloomPainter.paint(day, width, height, scale));
        views.setContentDescription(
                R.id.picture, day.energy + " % Energie. " + day.headline() + ". " + day.detail());
        views.setOnClickPendingIntent(android.R.id.background, open(context, 0, WebApp.TODAY));
        views.setOnClickPendingIntent(R.id.add, open(context, 1, WebApp.CAMERA));
        views.setViewVisibility(
                R.id.add, BloomPainter.hasText(width, height) ? View.VISIBLE : View.GONE);
        manager.updateAppWidget(id, views);
    }

    private static PendingIntent open(Context context, int code, String page) {
        Intent intent = WebApp.intent(context, page);
        return PendingIntent.getActivity(
                context,
                code,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
