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

    /** The call card lives eight seconds and then takes itself away. */
    private static final long CARD_MS = 8000L;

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
            // High, not default: the card has to be over the call screen before
            // the phone rings, not sitting quietly in the shade afterwards.
            NotificationChannel ch = new NotificationChannel(CH_CALLS,
                    c.getString(R.string.calls_title), NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription(c.getString(R.string.calls_hint));
            ch.setShowBadge(false);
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
        if (CH_CALLS.equals(channel) && Build.VERSION.SDK_INT >= 26) {
            b.setTimeoutAfter(CARD_MS);
        }
        return b;
    }

    private static void show(Context c, int id, Notification n) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(id, n);
    }

    /**
     * The call card: the number first, then who it is, then the verdict and the
     * one reason that decided it. Eight seconds, then it is gone; the shade
     * closes it by hand with the same gesture as any other notification.
     */
    private static void showCard(Context c, int id, Notification n) {
        final NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        nm.notify(id, n);
        if (Build.VERSION.SDK_INT < 26) {
            // No setTimeoutAfter before Android 8: take it down ourselves.
            new Thread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Thread.sleep(CARD_MS);
                    } catch (InterruptedException ignored) {
                        return;
                    }
                    try {
                        nm.cancel(id);
                    } catch (Throwable ignored) {
                    }
                }
            }, "card-timeout").start();
        }
    }

    private static String who(Guard.Decision d) {
        if (d.name != null && !d.name.isEmpty()) return d.e164 + " · " + d.name;
        return d.e164 == null ? "" : d.e164;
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
        String title = from.isEmpty() ? word : from + " · " + word;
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
        String verdict = Words.verdict(c, "dangerous");
        String reason = c.getString(R.string.blocked_reason, d.category, d.severity, d.e164);
        if (d.devices > 0) reason = reason + " · " + d.devices + " / " + d.reports;
        Notification n = builder(c, CH_CALLS)
                .setColor(COLOR_DANGER)
                .setContentTitle(who(d))
                .setContentText(verdict)
                .setStyle(new Notification.BigTextStyle().bigText(verdict + "\n" + reason))
                .build();
        showCard(c, ("b" + d.e164).hashCode(), n);
    }

    /** A number the list only warns about: the call rings, and this says why. */
    public static void warned(Context c, Guard.Decision d) {
        ensureChannels(c);
        String verdict = Words.verdict(c, "suspicious");
        String reason = c.getString(R.string.blocked_reason, d.category, d.severity, d.e164);
        Notification n = builder(c, CH_CALLS)
                .setColor(COLOR_WARN)
                .setContentTitle(who(d))
                .setContentText(verdict)
                .setStyle(new Notification.BigTextStyle().bigText(verdict + "\n" + reason))
                .build();
        showCard(c, ("w" + d.e164).hashCode(), n);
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
                .setContentTitle(who(d))
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .build();
        showCard(c, ("n" + d.e164).hashCode(), n);
    }

    /** A call from outside Morocco: one true sentence, and no colour at all. */
    public static void outside(Context c, Guard.Decision d) {
        ensureChannels(c);
        String text = Network.outside(c, d.e164);
        Notification n = builder(c, CH_CALLS)
                .setColor(COLOR_UNKNOWN)
                .setContentTitle(who(d))
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .build();
        showCard(c, ("o" + d.e164).hashCode(), n);
    }

    /**
     * A number people have reported. Orange, never the danger red: a list of
     * reports is not the same claim as the engine's verdict, and the card says
     * how many reports there are so nobody reads it as proof.
     */
    public static void spam(Context c, String e164, String name, Spam.Registry r) {
        ensureChannels(c);
        // The tested rule decides whether a card exists at all: no active entry, no
        // card, and the word is always "spam" - never the engine's "dangerous".
        if (!"spam".equals(Spam.cardVerdict(r))) return;
        String head = c.getString(R.string.calls_calls__spamTitle);
        String reports = c.getString(R.string.calls_calls__spamReports, String.valueOf(r.reportCount));
        String reason = reasonLabel(c, r.category);
        StringBuilder big = new StringBuilder(head).append(" \u00b7 ").append(reports);
        if (!reason.isEmpty()) big.append(" \u00b7 ").append(reason);
        if (Spam.showsMultiple(r)) {
            big.append('\n').append(c.getString(R.string.calls_calls__spamMultiple));
        }
        if (Spam.showsSpoof(r)) {
            big.append('\n').append(c.getString(R.string.calls_calls__spamSpoof));
        }
        String title = name != null && !name.isEmpty() ? e164 + " \u00b7 " + name : e164;
        Notification n = builder(c, CH_CALLS)
                .setColor(COLOR_WARN)
                .setContentTitle(title)
                .setContentText(head + " \u00b7 " + reports)
                .setStyle(new Notification.BigTextStyle().bigText(big.toString()))
                .build();
        showCard(c, ("s" + e164).hashCode(), n);
    }

    /** The registry's reason in the product's own words, or nothing when the app has none yet. */
    private static String reasonLabel(Context c, String reason) {
        if (reason == null) return "";
        if ("asked_money".equals(reason)) return c.getString(R.string.calls_calls__reasonAskedMoney);
        if ("fake_seller".equals(reason)) return c.getString(R.string.calls_calls__reasonFakeSeller);
        if ("fake_buyer".equals(reason)) return c.getString(R.string.calls_calls__reasonFakeBuyer);
        if ("fake_job".equals(reason)) return c.getString(R.string.calls_calls__reasonFakeJob);
        if ("family_emergency".equals(reason)) return c.getString(R.string.calls_calls__reasonFamilyEmergency);
        if ("other".equals(reason)) return c.getString(R.string.calls_calls__reasonOther);
        return "";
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
