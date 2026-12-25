# macOS 版

这是 Apple Silicon 和 Intel 通用应用，最低部署版本为 macOS 11。在 macOS 26 及更高版本，宽屏窗口使用 AppKit 的 NSGlassEffectView 绘制导航和工具按钮，并将背景延伸至透明标题栏。窗口自动为系统按钮预留空间。macOS 27 起启用玻璃的原生交互反馈。较早系统和窄窗口显示网页导航。

在装有 Xcode 命令行工具及 Python 3 的 Mac 上进入本目录，运行以下命令。建议使用 macOS 27 或更新的 SDK，使用 macOS 14 至 15 SDK 也能编译，但不包含原生玻璃。

```bash
bash build.sh ../app.html ../icon.png
bash check.sh
```

成品为 `build/SCUT-macOS.zip`。解压后双击应用。它使用本地签名（ad hoc），未经 Apple 公证。若系统拦截，核实来源后可在「系统设置 → 隐私与安全性」中选择「仍要打开」。

应用内置离线页面和完整题库。进度保存在 WebKit 的本地存储。升级时请保留应用名称和安装位置，跨设备迁移前请在设置中导出学习备份。

构建脚本会检查两个架构、签名和内嵌 HTML。检查脚本会另开独立的临时 WebKit 会话，检查页面、存储、导出接口及脚本异常，不会修改已有进度。
