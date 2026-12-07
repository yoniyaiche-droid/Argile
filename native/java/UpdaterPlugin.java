package com.yoniyaiche.argile;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/** Pont entre la page Argile et les mises à jour automatiques. */
@CapacitorPlugin(name = "ArgileUpdater")
public class UpdaterPlugin extends Plugin {
    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("canInstall", Updater.canInstall(getContext()));
        r.put("silent", Build.VERSION.SDK_INT >= 31);
        r.put("version", Updater.current(getContext()));
        File f = Updater.readyFile(getContext());
        r.put("ready", f != null ? Updater.prefs(getContext()).getString("ready", "") : "");
        call.resolve(r);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            Intent i = Build.VERSION.SDK_INT >= 26
                ? new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()))
                : new Intent(Settings.ACTION_SECURITY_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Réglage introuvable");
        }
    }

    @PluginMethod
    public void prepare(PluginCall call) {
        String url = call.getString("url", "");
        String version = call.getString("version", "");
        new Thread(() -> {
            try {
                Updater.download(getContext(), url, version);
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    @PluginMethod
    public void install(PluginCall call) {
        new Thread(() -> {
            try {
                File f = Updater.readyFile(getContext());
                if (f == null) {
                    call.reject("Aucune mise à jour prête");
                    return;
                }
                Updater.install(getContext(), f);
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    @PluginMethod
    public void schedule(PluginCall call) {
        try {
            Updater.schedule(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }
}
