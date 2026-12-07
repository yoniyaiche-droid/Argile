package com.yoniyaiche.argile;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** Reçoit le résultat de l'installation ; affiche la confirmation d'Android si elle est exigée. */
public class InstallReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
        Updater.prefs(c).edit()
            .putInt("status", st)
            .putString("message", String.valueOf(i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)))
            .apply();
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            @SuppressWarnings("deprecation")
            Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    c.startActivity(confirm);
                } catch (Exception ignored) {
                }
            }
        }
    }
}
