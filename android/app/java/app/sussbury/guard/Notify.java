package app.sussbury.guard;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;

/** One place for what the phone shows, with the product's own colours. */
public final class Notify {

    static final String CH_VERDICT = "verdict";
    static final String CH_CALLS = "calls";

    private static final int COLOR_SAFE = 0xFF4FDDA0;
    private static final int COLOR_WARN = 0xFFF0B24A;
    private static final int COLOR_DANGER = 0xFFFF7A6B;
    private static final int COLOR_UNKNOWN = 0xFFAEB7B3;

    private Notify() {}

    static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CH_VERDICT) == null) {
            NotificationChannel ch = new NotificationChannel(CH_VERDICT,
                    c.getString(R.string.sms_title), NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription(c.getString(R.string.sms_hint));
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_CALLS) == null) {
            NotificationChannel ch = new NotificationChannel(CH_CALLS,
                    c.getString(R.string.calls_title), NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription(c.getString(R.string.calls_hint));
            nm.createNotificationChannel(ch);
        }
    }

    private static int colorFor(String verdict) {
        if ("dangerous".equals(verdict)) return COLOR_DANGER;
        if ("suspicious".equals(verdict)) return COLOR_WARN;
        if ("safe".equals(verdict)) return COLOR_SAFE;
        return COLOR_UNKNOWN;
    }

    private static PendingIntent open(Context c) {
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Notification.Builder builder(Context c, String channel) {
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            b = new Notification.Builder(c, channel);
        } else {
            b = new Notification.Builder(c);
            b.setPriority(CH_VERDICT.equals(channel) ? Notification.PRIORITY_HIGH : Notification.PRIORITY_DEFAULT);
        }
        b.setSmallIcon(R.drawable.ic_shield);
        b.setAutoCancel(true);
        b.setContentIntent(open(c));
        return b;
    }

    private static void show(Context c, int id, Notification n) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(id, n);
    }

    /** The answer to one message, in the engine's words. */
    public static void verdict(Context c, String from, String text, Api.Scan scan) {
        ensureChannels(c);
        String word = Words.verdict(c, scan.verdict);
        List<String> reasons = Words.reasons(c, scan.signals, 3);
        StringBuilder body = new StringBuilder();
        if (reasons.isEmpty()) {
            body.append(c.getString(R.string.unknown_reason));
        } else {
            for (int i = 0; i < reasons.size(); i++) {
                if (i > 0) body.append('\n');
                body.append(reasons.get(i));
            }
        }
        String snippet = text.length() > 140 ? text.substring(0, 140) + "…" : text;
        String title = from.isEmpty() ? word : word + " · " + from;
        Notification n = builder(c, CH_VERDICT)
                .setColor(colorFor(scan.verdict))
                .setContentTitle(title)
                .setContentText(reasons.isEmpty() ? body.toString() : reasons.get(0))
                .setStyle(new Notification.BigTextStyle().bigText(body.toString() + "\n\n" + snippet))
                .setSubText(snippet)
                .build();
        show(c, ("v" + from + text).hashCode(), n);
    }

    /** A call that was stopped before it rang. */
    public static void blocked(Context c, Guard.Decision d) {
        ensureChannels(c);
        String reason;
        if (d.devices > 0) {
            reason = c.getString(R.string.blocked_reason, d.category, d.severity, d.e164)
                    + " · " + d.devices + " / " + d.reports;
        } else {
            reason = c.getString(R.string.blocked_reason, d.category, d.severity, d.e164);
        }
        Notification n = builder(c, CH_CALLS)
                .setColor(COLOR_DANGER)
                .setContentTitle(c.getString(R.string.blocked_title))
                .setContentText(d.e164)
                .setStyle(new Notification.BigTextStyle().bigText(reason))
                .build();
        show(c, ("b" + d.e164).hashCode(), n);
    }

    /** A number the list only warns about: the call rings, and this says why. */
    public static void warned(Context c, Guard.Decision d) {
        ensureChannels(c);
        Notification n = builder(c, CH_CALLS)
                .setColor(COLOR_WARN)
                .setContentTitle(Words.verdict(c, "suspicious") + " · " + d.e164)
                .setContentText(c.getString(R.string.blocked_reason_short))
                .setStyle(new Notification.BigTextStyle().bigText(
                        c.getString(R.string.blocked_reason, d.category, d.severity, d.e164)))
                .build();
        show(c, ("w" + d.e164).hashCode(), n);
    }

    /**
     * A call that rings: the number, and who carries it. The colour is the
     * neutral one on purpose. An operator says nothing about honesty, and a
     * green card here would read as a verdict the app has not reached.
     */
    public static void network(Context c, Guard.Decision d) {
        ensureChannels(c);
        String text = Network.sentence(c, d.e164, d.label);
        Notification n = builder(c, CH_CALLS)
                .setColor(COLOR_UNKNOWN)
                .setContentTitle(d.e164)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .build();
        show(c, ("n" + d.e164).hashCode(), n);
    }

    /** A call from outside Morocco: one true sentence, and no colour at all. */
    public static void outside(Context c, Guard.Decision d) {
        ensureChannels(c);
        String text = Network.outside(c, d.e164);
        Notification n = builder(c, CH_CALLS)
                .setColor(COLOR_UNKNOWN)
                .setContentTitle(d.e164)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .build();
        show(c, ("o" + d.e164).hashCode(), n);
    }

    public static void simple(Context c, String message) {
        ensureChannels(c);
        Notification n = builder(c, CH_VERDICT)
                .setColor(COLOR_UNKNOWN)
                .setContentTitle(c.getString(R.string.app_name))
                .setContentText(message)
                .setStyle(new Notification.BigTextStyle().bigText(message))
                .build();
        show(c, "simple".hashCode(), n);
    }

    /** A sample warning, so a new install can see what a real one looks like. */
    public static void demo(Context c) {
        Api.Scan scan = new Api.Scan();
        scan.ok = true;
        scan.verdict = "suspicious";
        try {
            JSONArray signals = new JSONArray();
            signals.put(new JSONObject().put("code", "MSG_OTP_ASK").put("severity", "high"));
            signals.put(new JSONObject().put("code", "MSG_SECRECY").put("severity", "medium"));
            scan.signals = signals;
        } catch (Exception ignored) {
        }
        verdict(c, "+212600000000", c.getString(R.string.test_body), scan);
    }
}
