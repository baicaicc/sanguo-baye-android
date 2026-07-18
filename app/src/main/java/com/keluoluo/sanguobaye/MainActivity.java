package com.keluoluo.sanguobaye;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Iterator;

public final class MainActivity extends Activity {
    private static final String GAME_URL = "file:///android_asset/game/app.html";
    private static final long EXIT_WINDOW_MS = 900L;

    private WebView webView;
    private long lastBackPressedAt;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        webView = buildWebView();
        setContentView(webView);
        configureImmersiveMode();
        webView.loadUrl(GAME_URL);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private WebView buildWebView() {
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        WebView view = new WebView(this);
        view.setBackgroundColor(Color.rgb(5, 7, 6));
        view.setLongClickable(false);
        view.setOnLongClickListener(ignored -> true);

        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }

        view.addJavascriptInterface(new ProgressBridge(this), "AndroidProgress");
        view.setWebChromeClient(new WebChromeClient());
        view.setWebViewClient(new LocalOnlyWebViewClient());
        return view;
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        configureImmersiveMode();
        webView.evaluateJavascript(
                "if (window.BayeRemaster) { window.BayeRemaster.layout(); }",
                null
        );
    }

    @Override
    protected void onResume() {
        super.onResume();
        configureImmersiveMode();
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.evaluateJavascript(
                    "if (window.bayePocketBackupNow) { window.bayePocketBackupNow(); }",
                    null
            );
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidProgress");
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (event.getRepeatCount() > 0) {
            return super.onKeyDown(keyCode, event);
        }

        if (keyCode == KeyEvent.KEYCODE_BACK) {
            long now = System.currentTimeMillis();
            if (now - lastBackPressedAt <= EXIT_WINDOW_MS) {
                finish();
            } else {
                lastBackPressedAt = now;
                sendGameKey(0x28);
                Toast.makeText(this, "再按一次退出", Toast.LENGTH_SHORT).show();
            }
            return true;
        }

        Integer gameKey = mapPhysicalKey(keyCode);
        if (gameKey != null) {
            sendGameKey(gameKey);
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    private Integer mapPhysicalKey(int androidKey) {
        switch (androidKey) {
            case KeyEvent.KEYCODE_DPAD_UP:
                return 0x22;
            case KeyEvent.KEYCODE_DPAD_DOWN:
                return 0x23;
            case KeyEvent.KEYCODE_DPAD_LEFT:
                return 0x24;
            case KeyEvent.KEYCODE_DPAD_RIGHT:
                return 0x25;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_SPACE:
                return 0x27;
            case KeyEvent.KEYCODE_PAGE_UP:
                return 0x20;
            case KeyEvent.KEYCODE_PAGE_DOWN:
                return 0x21;
            default:
                return null;
        }
    }

    private void sendGameKey(int gameKey) {
        if (webView == null) {
            return;
        }
        webView.evaluateJavascript(
                "if (typeof _bayeSendKey === 'function') { _bayeSendKey(" + gameKey + "); }",
                null
        );
    }

    private void configureImmersiveMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            );
        }
    }

    private final class LocalOnlyWebViewClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return shouldBlock(request.getUrl());
        }

        @SuppressWarnings("deprecation")
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return shouldBlock(Uri.parse(url));
        }

        private boolean shouldBlock(Uri uri) {
            String value = uri.toString();
            return !value.startsWith("file:///android_asset/game/");
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }
    }

    public static final class ProgressBridge {
        private static final String PREFS_NAME = "progress_backup";
        private static final String BACKUP_KEY = "save_json";
        private static final int MAX_BACKUP_LENGTH = 4 * 1024 * 1024;

        private final SharedPreferences preferences;
        private final Context context;

        ProgressBridge(Context context) {
            this.context = context;
            preferences = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        }

        @JavascriptInterface
        public boolean isPortrait() {
            return context.getResources().getDisplayMetrics().heightPixels
                    >= context.getResources().getDisplayMetrics().widthPixels;
        }

        @JavascriptInterface
        public String loadBackup() {
            return preferences.getString(BACKUP_KEY, "");
        }

        @JavascriptInterface
        public void saveBackup(String rawJson) {
            if (rawJson == null || rawJson.length() > MAX_BACKUP_LENGTH) {
                return;
            }
            try {
                JSONObject input = new JSONObject(rawJson);
                JSONObject filtered = new JSONObject();
                Iterator<String> keys = input.keys();
                while (keys.hasNext()) {
                    String key = keys.next();
                    if (ProgressKeys.isAllowed(key)) {
                        filtered.put(key, input.optString(key, ""));
                    }
                }
                preferences.edit().putString(BACKUP_KEY, filtered.toString()).apply();
            } catch (JSONException ignored) {
                // Keep the last known-good backup if malformed data is received.
            }
        }
    }
}
