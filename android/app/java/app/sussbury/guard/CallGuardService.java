package app.sussbury.guard;

import android.net.Uri;
import android.telecom.Call;
import android.telecom.CallScreeningService;

/** Screens an incoming call before it rings, from what is already on the phone. */
public class CallGuardService extends CallScreeningService {

    @Override
    public void onScreenCall(Call.Details details) {
        CallResponse.Builder response = new CallResponse.Builder();
        try {
            if (details.getCallDirection() == Call.Details.DIRECTION_INCOMING) {
                Uri handle = details.getHandle();
                String number = handle == null ? null : handle.getSchemeSpecificPart();
                Guard.Decision d = Guard.decide(this, number);
                if (d.action == Guard.BLOCK) {
                    response.setDisallowCall(true)
                            .setRejectCall(true)
                            .setSilenceCall(false)
                            .setSkipCallLog(false)
                            .setSkipNotification(false);
                    Notify.blocked(this, d);
                } else if (d.action == Guard.WARN) {
                    Notify.warned(this, d);
                } else if (d.label != null) {
                    // Not blocked and not listed: the call rings, and the card
                    // says who carries the line. Neutral, never a reassurance.
                    Notify.network(this, d);
                } else if (d.outside) {
                    Notify.outside(this, d);
                }
            }
        } catch (Throwable ignored) {
            // A failure here must never cost a call: the default response allows it.
        }
        respondToCall(details, response.build());
    }
}
