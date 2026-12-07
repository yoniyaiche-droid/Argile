package com.yoniyaiche.argile;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.os.Build;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/** Mises à jour automatiques d'Argile depuis les Releases GitHub. */
public class Updater {
    static final String REPO = "__ARGILE_REPO__";

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("argile_update", Context.MODE_PRIVATE);
    }

    static String current(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "0";
        }
    }

    static int num(String s) {
        try {
            return Integer.parseInt(s.replaceAll("\\D", ""));
        } catch (Exception e) {
            return 0;
        }
    }

    static boolean newer(String a, String b) {
        String[] x = a.replaceFirst("^v", "").split("\\.");
        String[] y = (b == null ? "0" : b).split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? num(x[i]) : 0;
            int q = i < y.length ? num(y[i]) : 0;
            if (p != q) return p > q;
        }
        return false;
    }

    static boolean canInstall(Context c) {
        return Build.VERSION.SDK_INT < 26 || c.getPackageManager().canRequestPackageInstalls();
    }

    static String read(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return out.toString("UTF-8");
    }

    /** Renvoie {version, url de l'APK} de la dernière version publiée, ou null. */
    static String[] latest() throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL("https://api.github.com/repos/" + REPO + "/releases/latest").openConnection();
        h.setRequestProperty("Accept", "application/vnd.github+json");
        h.setConnectTimeout(15000);
        h.setReadTimeout(20000);
        if (h.getResponseCode() != 200) return null;
        JSONObject j = new JSONObject(read(h.getInputStream()));
        String tag = j.optString("tag_name").replaceFirst("^v", "");
        JSONArray as = j.optJSONArray("assets");
        if (as == null) return null;
        for (int i = 0; i < as.length(); i++) {
            JSONObject a = as.getJSONObject(i);
            if (a.optString("name").endsWith(".apk")) return new String[] { tag, a.optString("browser_download_url") };
        }
        return null;
    }

    static File dir(Context c) {
        File d = new File(c.getCacheDir(), "update");
        d.mkdirs();
        return d;
    }

    /** Télécharge l'APK (une seule fois par version) et le garde prêt à installer. */
    static File download(Context c, String url, String version) throws Exception {
        if (!url.startsWith("https://github.com/")) throw new Exception("Adresse de mise à jour refusée");
        File f = new File(dir(c), "Argile-" + version + ".apk");
        if (f.exists() && version.equals(prefs(c).getString("ready", ""))) return f;
        File[] old = dir(c).listFiles();
        if (old != null) for (File o : old) o.delete();
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setInstanceFollowRedirects(true);
        h.setConnectTimeout(20000);
        h.setReadTimeout(60000);
        if (h.getResponseCode() != 200) throw new Exception("Téléchargement impossible (" + h.getResponseCode() + ")");
        File tmp = new File(dir(c), "download.tmp");
        try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(tmp)) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        }
        if (!tmp.renameTo(f)) throw new Exception("Enregistrement impossible");
        prefs(c).edit().putString("ready", version).apply();
        return f;
    }

    static File readyFile(Context c) {
        String v = prefs(c).getString("ready", "");
        if (v.isEmpty() || !newer(v, current(c))) return null;
        File f = new File(dir(c), "Argile-" + v + ".apk");
        return f.exists() ? f : null;
    }

    /** Installe l'APK : sans confirmation quand Android le permet (Android 12 et plus). */
    static void install(Context c, File f) throws Exception {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pi.createSession(p);
        PackageInstaller.Session s = pi.openSession(id);
        try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("argile", 0, f.length())) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            s.fsync(out);
        }
        Intent i = new Intent(c, InstallReceiver.class).setAction("com.yoniyaiche.argile.INSTALL_STATUS");
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        PendingIntent pend = PendingIntent.getBroadcast(c, id, i, flags);
        s.commit(pend.getIntentSender());
        s.close();
    }

    /** Vérifie les mises à jour en arrière-plan toutes les 6 heures, même appli fermée. */
    static void schedule(Context c) {
        PeriodicWorkRequest r = new PeriodicWorkRequest.Builder(UpdateWorker.class, 6, TimeUnit.HOURS)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("argile-update", ExistingPeriodicWorkPolicy.KEEP, r);
    }
}
