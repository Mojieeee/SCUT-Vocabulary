package app.scut.vocabulary;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class QuizActivity extends Activity {
    private static final int IMPORT = 41, EXPORT = 42;
    private static final String ORIGIN = "https://scut-vocab.invalid/";
    private final ExecutorService files = Executors.newSingleThreadExecutor();
    private WebView browser;
    private FrameLayout surface;
    private ValueCallback<Uri[]> chooseFile;
    private File pendingExport;
    private boolean backPending;
    private Boolean darkBars;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null && state.getString("out") != null) {
            pendingExport = new File(getCacheDir(), state.getString("out"));
        }
        surface = new FrameLayout(this);
        browser = new WebView(this);
        surface.addView(browser);
        setContentView(surface);
        if (Build.VERSION.SDK_INT >= 30) applyInsets(surface);
        int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        updateBars(mode == Configuration.UI_MODE_NIGHT_YES);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }

        WebSettings prefs = browser.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        prefs.setAllowFileAccess(false);
        prefs.setAllowContentAccess(false);
        prefs.setBlockNetworkLoads(true);
        prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        browser.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                // 允许页面从应用包重新载入自身，屏蔽所有外部跳转。
                if (req.isForMainFrame() && ORIGIN.equals(req.getUrl().toString())) {
                    view.post(QuizActivity.this::loadPage);
                }
                return true;
            }
        });
        browser.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result,
                                                       FileChooserParams params) {
                if (chooseFile != null) chooseFile.onReceiveValue(null);
                chooseFile = result;
                // 部分系统文件管理器将 JSON 识别成普通文本，实际格式由页面校验。
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try {
                    startActivityForResult(picker, IMPORT);
                } catch (ActivityNotFoundException e) {
                    chooseFile.onReceiveValue(null);
                    chooseFile = null;
                    message("没有可用的文件选择器");
                }
                return true;
            }
        });
        browser.addJavascriptInterface(new BackupBridge(), "NativeBridge");
        loadPage();
    }

    private void loadPage() {
        if (isDestroyed()) return;
        // 固定本地域名使应用升级后仍能访问原进度。清单不申请网络权限。
        try (InputStream in = getAssets().open("app.html");
             ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[32768];
            for (int n; (n = in.read(buffer)) >= 0;) bytes.write(buffer, 0, n);
            browser.loadDataWithBaseURL(ORIGIN, bytes.toString("UTF-8"),
                                        "text/html", "UTF-8", ORIGIN);
        } catch (IOException e) {
            message("练习页面加载失败，请重新安装应用");
            finish();
        }
    }

    // 适配全面屏、刘海、横屏和软键盘，避免遮住题目与底部按钮。
    private void applyInsets(FrameLayout surface) {
        getWindow().setDecorFitsSystemWindows(false);
        surface.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets pad = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(pad.left, pad.top, pad.right, pad.bottom);
            return WindowInsets.CONSUMED;
        });
        surface.requestApplyInsets();
    }

    @Override public void onBackPressed() {
        navigateBack();
    }

    private void navigateBack() {
        if (backPending) return;
        backPending = true;
        browser.evaluateJavascript(
            "typeof window.handleBack === 'function' && window.handleBack() === true",
            result -> {
                backPending = false;
                if (!"true".equals(result) && !moveTaskToBack(true)) finish();
            });
    }

    // 根据页面的实际主题更新系统栏底色和图标对比度。
    private void updateBars(boolean dark) {
        if (isDestroyed() || (darkBars != null && darkBars == dark)) return;
        darkBars = dark;
        int sky = dark ? 0xff101e53 : 0xffaadaff;
        int lake = dark ? 0xff081632 : 0xff2a9bd6;
        // Android 15 起状态栏强制透明，直接在安全区下方延续页面的天空与湖面。
        surface.setBackground(new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM, new int[]{sky, lake}));
        browser.setBackgroundColor(sky);
        if (Build.VERSION.SDK_INT < 35) {
            getWindow().setStatusBarColor(sky);
            getWindow().setNavigationBarColor(lake);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            int appearance = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsAppearance(dark ? 0 : appearance, appearance);
            } else {
                // 首次附着窗口前可能还拿不到控制器，页面就绪后会再次同步。
                darkBars = null;
            }
        } else {
            View decor = getWindow().getDecorView();
            int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            decor.setSystemUiVisibility(dark ? 0 : flags);
        }
    }

    private final class BackupBridge {
        @JavascriptInterface public void setDarkTheme(boolean dark) {
            runOnUiThread(() -> updateBars(dark));
        }

        @JavascriptInterface public void saveJSON(String filename, String text) {
            if (text == null || text.isEmpty()) return;
            String safeName = filename == null ? "SCUT.json" : filename.replaceAll("[^\\p{L}0-9_. -]", "_");
            if (!safeName.endsWith(".json")) safeName += ".json";
            String name = safeName;
            // 在系统选择保存位置期间，将待写内容暂存在应用私有缓存。
            try {
                File file = File.createTempFile("backup-", ".json", getCacheDir());
                Files.write(file.toPath(), text.getBytes(StandardCharsets.UTF_8));
                runOnUiThread(() -> startExport(file, name));
            } catch (IOException e) {
                message("无法准备备份，请检查设备剩余空间");
            }
        }
    }

    private void startExport(File file, String name) {
        if (isDestroyed() || pendingExport != null) {
            file.delete();
            return;
        }
        pendingExport = file;
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(picker, EXPORT);
        } catch (ActivityNotFoundException e) {
            pendingExport = null;
            file.delete();
            message("没有可用的文件保存工具");
        }
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        if (pendingExport != null) state.putString("out", pendingExport.getName());
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        boolean valid = uri != null && "content".equals(uri.getScheme());
        if (code == IMPORT) {
            if (chooseFile != null) chooseFile.onReceiveValue(valid ? new Uri[]{uri} : null);
            else if (valid) message("系统已重载页面，请重新选择文件");
            chooseFile = null;
        } else if (code == EXPORT && pendingExport != null) {
            File file = pendingExport;
            pendingExport = null;
            if (!valid) {
                file.delete();
                return;
            }
            files.execute(() -> {
                try {
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new IOException();
                        Files.copy(file.toPath(), out);
                    }
                    message("文件已保存");
                } catch (IOException | SecurityException e) {
                    message("文件保存失败，请重试");
                } finally {
                    file.delete();
                }
            });
        }
    }

    private void message(String text) {
        runOnUiThread(() -> Toast.makeText(getApplicationContext(), text, Toast.LENGTH_SHORT).show());
    }

    @Override protected void onDestroy() {
        if (chooseFile != null) chooseFile.onReceiveValue(null);
        browser.destroy();
        files.shutdown();
        super.onDestroy();
    }
}
