package io.github.leonwwimmo.bluete.widget;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/** Unsichtbar: speichert die Tageswerte, zeichnet das Widget neu und gibt sofort zurück. */
public class ReceiveActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri uri = getIntent().getData();
        if (Day.parse(uri) != null) {
            Day.save(this, uri);
            BloomWidget.updateAll(this);
            // Nur beim ersten Verbinden, sonst stört es bei jeder Mahlzeit.
            if ("1".equals(uri.getQueryParameter("neu"))) {
                Toast.makeText(this, R.string.received, Toast.LENGTH_SHORT).show();
                // Eigener Stapel, sonst käme diese Ansicht bei jeder Übergabe wieder nach vorne.
                startActivity(
                        new Intent(this, MainActivity.class)
                                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        }
        finish();
    }
}
