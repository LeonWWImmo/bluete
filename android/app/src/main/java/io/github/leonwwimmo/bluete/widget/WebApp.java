package io.github.leonwwimmo.bluete.widget;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;

/** Findet die installierte Web-App. Fehlt sie, öffnet der Browser dieselbe Seite. */
final class WebApp {
    static final String TODAY = "#/heute";
    static final String CAMERA = "#/aufnehmen";
    private static final String URL = "https://leonwwimmo.github.io/bluete/";

    private WebApp() {}

    static Intent intent(Context context, String page) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(URL + page));
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        for (ResolveInfo found :
                context.getPackageManager()
                        .queryIntentActivities(intent, PackageManager.MATCH_ALL)) {
            ActivityInfo activity = found.activityInfo;
            // So heissen die Pakete, die Chrome und Samsung Internet beim Installieren anlegen.
            if (activity.exported && activity.packageName.contains(".webapk")) {
                intent.setComponent(new ComponentName(activity.packageName, activity.name));
                break;
            }
        }
        return intent;
    }
}
