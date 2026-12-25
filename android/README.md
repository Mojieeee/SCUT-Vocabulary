# Android 离线版

适用于 Android 8.0 以上设备，请保持 Android System WebView 为较新版本。应用没有联网权限。练习记录保存在应用内部，清除数据或卸载前请先从设置导出 JSON 备份。

## 构建

在 macOS 或 Linux 上准备 JDK 17 及以上版本、Android SDK Platform 35、Build Tools 35.0.1、ImageMagick 7、OpenSSL、zip 和 unzip。配置 JAVA_HOME 和 ANDROID_HOME 后运行

```sh
bash build.sh ../app.html ../icon.png ./SCUT-Android.apk
```

脚本会检查 APK 签名、资源对齐和内嵌 HTML。首次构建在 signing/ 中生成本地开发密钥，应妥善保管该目录，勿公开提交。后续构建沿用相同密钥即可覆盖安装。使用其他密钥构建时，先导出练习数据，再卸载旧版并重新安装。

## 页面接口

- 调用 `window.NativeBridge.setDarkTheme(isDark)` 同步状态栏和导航栏的明暗。
- 通过系统文件选择器为 HTML 文件输入框提供数据。
- 调用 `window.NativeBridge.saveJSON(filename, jsonText)` 打开系统保存对话框。
- 系统返回时调用 `window.handleBack()`。返回 true 表示已在页面内处理，否则应用退至后台。
