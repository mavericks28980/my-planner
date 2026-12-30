package app.myplanner;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** Hosts the planner page and gives it storage, sharing, saving and printing. */
public class MainActivity extends Activity {
    private static final int PICK = 1, SAVE = 2;
    private static final int MAX_IMPORT = 20 * 1024 * 1024;
    private WebView web, printer;
    private ValueCallback<Uri[]> picking;
    private File pendingSave;
    private boolean ready;
    private Uri incoming;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK);
                } catch (Exception e) { picking = null; toast("No file picker found"); return false; }
                return true;
            }
        });
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.bg));
        root.addView(web);
        root.setOnApplyWindowInsetsListener((v, in) -> { pad(v, in); return in; });
        setContentView(root);
        if (getResources().getBoolean(R.bool.light))
            root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if (state == null) incoming = fileFrom(getIntent());
        else if (state.getString("save") != null) pendingSave = new File(state.getString("save"));
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Keeps the page clear of the status bar, camera cut-out, navigation bar and keyboard. */
    private void pad(View v, WindowInsets in) {
        if (Build.VERSION.SDK_INT >= 30) {
            Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
        } else v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (pendingSave != null) out.putString("save", pendingSave.getPath());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); incoming = fileFrom(i); openIncoming(); }

    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.planner && planner.onBack())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @SuppressWarnings("deprecation")
    private static Uri fileFrom(Intent i) {
        Uri u = i == null ? null : Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
        return u != null && "content".equals(u.getScheme()) ? u : null;
    }

    private void openIncoming() {
        if (!ready || incoming == null) return;
        Uri u = incoming; incoming = null;
        new Thread(() -> {
            try (InputStream in = getContentResolver().openInputStream(u)) {
                String text = new String(readAll(in), StandardCharsets.UTF_8);
                runOnUiThread(() -> web.evaluateJavascript("planner.importText(" + JSONObject.quote(text) + ")", null));
            } catch (Exception e) { toast("Could not read that file"); }
        }).start();
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        Uri u = res == RESULT_OK && data != null ? data.getData() : null;
        if (req == PICK && picking != null) { picking.onReceiveValue(u == null ? null : new Uri[] {u}); picking = null; }
        if (req == SAVE && pendingSave != null) {
            File f = pendingSave; pendingSave = null;
            if (u == null) return;
            new Thread(() -> {
                try (InputStream in = new FileInputStream(f); OutputStream out = getContentResolver().openOutputStream(u, "wt")) {
                    out.write(readAll(in)); toast("Saved");
                } catch (Exception e) { toast("Could not save the file"); }
            }).start();
        }
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) > 0; ) { b.write(buf, 0, n); if (b.size() > MAX_IMPORT) throw new IOException("too large"); }
        return b.toByteArray();
    }

    private static void write(File f, byte[] data) throws IOException {
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(data); o.getFD().sync(); }
    }

    private void toast(String s) { runOnUiThread(() -> Toast.makeText(this, s, Toast.LENGTH_SHORT).show()); }

    /** Puts an exported file in the cache folder that ShareProvider can hand out. */
    private File stage(String name, String b64) throws IOException {
        File dir = new File(getCacheDir(), "share");
        dir.mkdirs();
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) if (f.lastModified() < System.currentTimeMillis() - 86400000L) f.delete();
        File f = new File(dir, name.replaceAll("[\\\\/:*?\"<>|]", "_"));
        write(f, Base64.decode(b64, Base64.DEFAULT));
        return f;
    }

    private class Bridge {
        private File data(String n) { return new File(getFilesDir(), n); }

        @JavascriptInterface public String load(boolean backup) {
            File f = data(backup ? "plans.bak" : "plans.json");
            if (!f.exists()) return "";
            try (InputStream in = new FileInputStream(f)) {
                ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[16384];
                for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
                return b.toString("UTF-8");
            } catch (IOException e) { return ""; }
        }

        /** Writes to a new file first, then swaps, so a crash can never leave half a file. */
        @JavascriptInterface public synchronized boolean save(String s) {
            try {
                File tmp = data("plans.tmp"), cur = data("plans.json");
                write(tmp, s.getBytes(StandardCharsets.UTF_8));
                if (cur.exists()) cur.renameTo(data("plans.bak"));
                return tmp.renameTo(cur);
            } catch (IOException e) { return false; }
        }

        @JavascriptInterface public void ready() { runOnUiThread(() -> { ready = true; openIncoming(); }); }

        @JavascriptInterface public void share(String name, String mime, String b64) {
            try {
                File f = stage(name, b64);
                Uri u = new Uri.Builder().scheme("content").authority("app.myplanner.share").appendPath(f.getName()).build();
                Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).putExtra(Intent.EXTRA_SUBJECT, f.getName()).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri(f.getName(), u));
                runOnUiThread(() -> startActivity(Intent.createChooser(i, null)));
            } catch (Exception e) { toast("Could not share the file"); }
        }

        @JavascriptInterface public void shareText(String text) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(i, null)));
        }

        @JavascriptInterface public void saveAs(String name, String mime, String b64) {
            try {
                File f = stage(name, b64);
                runOnUiThread(() -> {
                    pendingSave = f;
                    try {
                        startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, f.getName()), SAVE);
                    } catch (Exception e) { pendingSave = null; toast("No place to save files was found"); }
                });
            } catch (Exception e) { toast("Could not save the file"); }
        }

        @JavascriptInterface public void print(String title, String html) {
            runOnUiThread(() -> {
                printer = new WebView(MainActivity.this); // kept in a field so it survives until printing ends
                printer.setWebViewClient(new WebViewClient() {
                    private boolean started;
                    @Override public void onPageFinished(WebView v, String url) {
                        if (started) return;
                        started = true;
                        ((PrintManager) getSystemService(PRINT_SERVICE)).print(title, v.createPrintDocumentAdapter(title),
                            new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                    }
                });
                printer.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
            });
        }
    }
}
