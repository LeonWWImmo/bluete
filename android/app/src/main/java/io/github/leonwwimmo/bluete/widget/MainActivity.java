package io.github.leonwwimmo.bluete.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Bundle;
import android.widget.ImageView;
import android.widget.TextView;

/** Zeigt die Blüte und legt das Widget mit einem Tipp auf den Startbildschirm. */
public class MainActivity extends Activity {
    private static final int PREVIEW_DP = 220;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.main);
        findViewById(R.id.pin).setOnClickListener(view -> pin());
        findViewById(R.id.open)
                .setOnClickListener(view -> startActivity(WebApp.intent(this, WebApp.TODAY)));
    }

    @Override
    protected void onResume() {
        super.onResume();
        float density = getResources().getDisplayMetrics().density;
        int size = Math.round(PREVIEW_DP * density);
        ImageView preview = findViewById(R.id.preview);
        preview.setImageBitmap(BloomPainter.paint(Day.today(this), size, size, density));
        TextView status = findViewById(R.id.status);
        status.setText(
                Day.isConnected(this) ? R.string.status_connected : R.string.status_waiting);
        BloomWidget.updateAll(this);
    }

    private void pin() {
        AppWidgetManager manager = getSystemService(AppWidgetManager.class);
        boolean isAsked =
                manager.isRequestPinAppWidgetSupported()
                        && manager.requestPinAppWidget(
                                new ComponentName(this, BloomWidget.class), null, null);
        if (!isAsked) ((TextView) findViewById(R.id.status)).setText(R.string.pin_by_hand);
    }
}
