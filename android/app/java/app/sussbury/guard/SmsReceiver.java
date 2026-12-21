package app.sussbury.guard;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;

/**
 * Reads an arriving message, sends it to the Sussbury engine, and puts the
 * answer on screen as a notification.
 *
 * Android does not let an app stop a message unless it becomes the default SMS
 * app, which this app does not do. So the message arrives, and the warning
 * arrives with it.
 */
public class SmsReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
        SmsMessage[] parts;
        try {
            parts = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        } catch (Exception e) {
            return;
        }
        if (parts == null || parts.length == 0) return;

        StringBuilder body = new StringBuilder();
        String sender = null;
        for (SmsMessage m : parts) {
            if (m == null) continue;
            if (m.getMessageBody() != null) body.append(m.getMessageBody());
            if (sender == null) sender = m.getOriginatingAddress();
        }
        final String text = body.toString().trim();
        final String from = sender == null ? "" : sender;
        if (text.isEmpty()) return;

        final PendingResult pending = goAsync();
        final Context app = context.getApplicationContext();
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    handle(app, from, text);
                } catch (Throwable ignored) {
                } finally {
                    pending.finish();
                }
            }
        }).start();
    }

    private void handle(Context c, String from, String text) {
        if (Prefs.token(c) == null) {
            if (!Prefs.seen(c, "signin")) {
                Prefs.markSeen(c, "signin");
                Notify.simple(c, c.getString(R.string.signin_needed));
            }
            return;
        }
        String key = "m" + Integer.toHexString((from + "|" + text).hashCode());
        if (Prefs.seen(c, key)) return;
        Prefs.markSeen(c, key);

        Api.Scan scan = Api.scanMessage(c, from + ": " + text, Words.languageName(c));
        if (!scan.ok) {
            if ("no_token".equals(scan.error)) {
                Prefs.clearSession(c);
                Notify.simple(c, c.getString(R.string.signin_needed));
            }
            return;
        }
        Notify.verdict(c, from, text, scan);
    }
}
