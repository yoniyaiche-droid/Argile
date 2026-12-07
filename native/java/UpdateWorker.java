package com.yoniyaiche.argile;

import android.content.Context;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.File;

/** Tâche de fond : télécharge et installe la nouvelle version sans ouvrir l'appli. */
public class UpdateWorker extends Worker {
    public UpdateWorker(@NonNull Context c, @NonNull WorkerParameters p) {
        super(c, p);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        try {
            String[] l = Updater.latest();
            if (l == null || !Updater.newer(l[0], Updater.current(c))) return Result.success();
            File f = Updater.download(c, l[1], l[0]);
            if (Build.VERSION.SDK_INT >= 31 && Updater.canInstall(c) && !MainActivity.visible) Updater.install(c, f);
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }
}
