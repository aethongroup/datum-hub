// The install leg the phone never had.
//
// Until 2026-12-17 the hub's Android build could only open the APK's address in a browser: update.check()
// returned {android: true} without comparing anything, update.apply() refused, and updateSelf() handed the URL
// to Capacitor's Browser. So "every app updates itself from inside" was false on the phone by design, and the
// comment in bridge-android.js ("a side-loaded app cannot install itself") was wrong: an app can download a
// package, hand it to the system installer and let Android ask. That is what this file does, and the only step
// left to the person is Android's own confirmation.
//
// It is written by android-apply.mjs into the generated Capacitor project with the app's package, so the
// scaffold stays uncommitted. The manifest needs REQUEST_INSTALL_PACKAGES and a FileProvider with the cache
// path this class writes to; android-apply.mjs adds both in the same run, so the three cannot drift.
package PACKAGE;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

@CapacitorPlugin(name = "HubInstall")
public class InstallPlugin extends Plugin {

    private static final String DIR = "updates";

    @PluginMethod
    public void install(final PluginCall call) {
        final String url = call.getString("url");
        final String want = call.getString("sha256");
        String name = call.getString("file", "update.apk");
        if (url == null || url.length() == 0) { refuse(call, "no url"); return; }
        if (want == null || want.length() == 0) { refuse(call, "no checksum published"); return; }
        final String safe = name == null ? "update.apk" : name.replaceAll("[^A-Za-z0-9._-]", "_");

        final Context ctx = getContext();
        final File dir = new File(ctx.getCacheDir(), DIR);
        if (!dir.exists() && !dir.mkdirs()) { refuse(call, "could not make a place for the download"); return; }
        final File out = new File(dir, safe);

        new Thread(new Runnable() {
            public void run() {
                try {
                    download(url, out);
                    String got = sha256(out);
                    if (!want.equalsIgnoreCase(got)) {
                        // An unverified package is not handed to the OS. The same rule the desktop updater keeps.
                        out.delete();
                        refuse(call, "checksum");
                        return;
                    }
                    handToInstaller(out, call);
                } catch (Exception e) {
                    refuse(call, String.valueOf(e.getMessage()));
                }
            }
        }).start();
    }

    private void download(String url, File out) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(true);
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setRequestProperty("User-Agent", "aethon-updater");
        int code = c.getResponseCode();
        if (code < 200 || code >= 300) throw new Exception("HTTP " + code);
        InputStream in = c.getInputStream();
        FileOutputStream os = new FileOutputStream(out);
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
        os.flush();
        os.close();
        in.close();
        c.disconnect();
    }

    private String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        InputStream in = new java.io.FileInputStream(f);
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
        in.close();
        StringBuilder sb = new StringBuilder();
        for (byte b : md.digest()) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    // Android always asks before it installs a package, and the first time it also asks the person to allow
    // installs from this app. Both are the OS's, not ours: the app's part is to have the package, prove its
    // digest and fire the intent.
    private void handToInstaller(final File apk, final PluginCall call) {
        final Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ctx.getPackageManager().canRequestPackageInstalls()) {
            JSObject r = new JSObject();
            r.put("ok", false);
            r.put("needsPermission", true);
            r.put("reason", "this app is not allowed to install packages yet - Android asks once");
            try {
                Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()));
                s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(s);
            } catch (Exception ignored) { /* the sentence above still tells the person what to do */ }
            call.resolve(r);
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
            final Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            if (getActivity() != null) {
                getActivity().runOnUiThread(new Runnable() { public void run() { ctx.startActivity(i); } });
            } else {
                ctx.startActivity(i);
            }
            JSObject r = new JSObject();
            r.put("ok", true);
            r.put("installer", true);
            call.resolve(r);
        } catch (Exception e) {
            refuse(call, String.valueOf(e.getMessage()));
        }
    }

    private void refuse(PluginCall call, String why) {
        JSObject r = new JSObject();
        r.put("ok", false);
        r.put("reason", why);
        call.resolve(r);
    }
}
