package app.sussbury.guard;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Keeps the list fresh in the background, without waking the phone for it. */
public class SyncJob extends JobService {

    public static final int JOB_ID = 4101;

    public static void schedule(Context c) {
        try {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (js == null) return;
            JobInfo.Builder b = new JobInfo.Builder(JOB_ID, new ComponentName(c, SyncJob.class));
            b.setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
            b.setPeriodic(6L * 60L * 60L * 1000L);
            b.setPersisted(true);
            js.schedule(b.build());
        } catch (Exception ignored) {
        }
    }

    @Override
    public boolean onStartJob(final JobParameters params) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    Blocklist.sync(SyncJob.this);
                } catch (Throwable ignored) {
                } finally {
                    jobFinished(params, false);
                }
            }
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
