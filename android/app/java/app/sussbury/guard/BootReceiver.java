package app.sussbury.guard;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** After a restart, the list refresh is put back in the queue. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            SyncJob.schedule(context);
        }
    }
}
