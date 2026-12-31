package io.github.leonwwimmo.bluete.widget;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import java.time.LocalDate;

/** Die Tageswerte, wie sie src/services/widget.ts schickt. Alles in Prozent, ausser wo es steht. */
final class Day {
    static final int PETALS = 12;
    private static final String STORE = "tag";
    private static final int MAX_AMOUNT = 20000;

    final String date;
    final int[] shares;
    final int energy;
    /** Noch offene Kalorien, negativ über dem Ziel. */
    final int openKcal;
    final int protein;
    final int proteinTarget;

    private Day(String date, int[] shares, int energy, int openKcal, int protein, int target) {
        this.date = date;
        this.shares = shares;
        this.energy = energy;
        this.openKcal = openKcal;
        this.protein = protein;
        this.proteinTarget = target;
    }

    /** Jede Website kann diese Adresse aufrufen. Darum gilt nur, was genau passt. */
    static Day parse(Uri uri) {
        if (uri == null || !uri.isHierarchical()) return null;
        try {
            String date = LocalDate.parse(uri.getQueryParameter("d")).toString();
            String[] parts = uri.getQueryParameter("s").split(",");
            if (parts.length != PETALS) return null;
            int[] shares = new int[PETALS];
            for (int i = 0; i < PETALS; i++) shares[i] = clamp(Integer.parseInt(parts[i]), 0, 100);
            return new Day(
                    date,
                    shares,
                    clamp(number(uri, "e"), 0, 999),
                    clamp(number(uri, "o"), -MAX_AMOUNT, MAX_AMOUNT),
                    clamp(number(uri, "p"), 0, MAX_AMOUNT),
                    clamp(number(uri, "z"), 0, MAX_AMOUNT));
        } catch (RuntimeException broken) {
            return null;
        }
    }

    private static int number(Uri uri, String key) {
        return Integer.parseInt(uri.getQueryParameter(key));
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    static void save(Context context, Uri uri) {
        store(context).edit().putString("adresse", uri.toString()).apply();
    }

    static boolean isConnected(Context context) {
        return store(context).contains("adresse");
    }

    /** Nach Mitternacht beginnt die Blüte von vorne, auch wenn die App noch nicht offen war. */
    static Day today(Context context) {
        String saved = store(context).getString("adresse", null);
        Day day = saved == null ? null : parse(Uri.parse(saved));
        if (day != null && day.date.equals(LocalDate.now().toString())) return day;
        int target = day == null ? 0 : day.proteinTarget;
        return new Day(LocalDate.now().toString(), new int[PETALS], 0, 0, 0, target);
    }

    boolean isEmpty() {
        return energy == 0;
    }

    String headline() {
        if (isEmpty()) return "Noch nichts eingetragen";
        return openKcal >= 0
                ? "Noch " + thousands(openKcal) + " kcal offen"
                : thousands(-openKcal) + " kcal über dem Ziel";
    }

    String detail() {
        return isEmpty() || proteinTarget == 0
                ? ""
                : "Eiweiss " + protein + " von " + proteinTarget + " g";
    }

    private static String thousands(int value) {
        return value < 1000
                ? String.valueOf(value)
                : value / 1000 + "’" + String.format(java.util.Locale.ROOT, "%03d", value % 1000);
    }

    private static SharedPreferences store(Context context) {
        return context.getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }
}
