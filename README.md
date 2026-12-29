# SCUT 学术英语词汇练习 2.1.0

**[在线刷题](https://mojieeee.github.io/SCUT-Vocabulary/)** · 无需安装，练习进度仅保存在当前浏览器。

在手机、电脑或浏览器上离线练习学术英语词汇。内置 10 个单元、570 道四选一题，支持组合抽题、错题重练、收藏和进度备份。

## 下载

[查看最新版本](https://github.com/Mojieeee/SCUT-Vocabulary/releases/latest) · [校验文件](https://github.com/Mojieeee/SCUT-Vocabulary/releases/download/v2.1.0/SHA256SUMS.txt)

| 平台 | 下载 | 使用方法 |
| --- | --- | --- |
| Android 8+ | [SCUT-Android.apk](https://github.com/Mojieeee/SCUT-Vocabulary/releases/download/v2.1.0/SCUT-Android.apk) | 下载后安装，建议更新系统 WebView |
| macOS 11+ | [SCUT-macOS.zip](https://github.com/Mojieeee/SCUT-Vocabulary/releases/download/v2.1.0/SCUT-macOS.zip) | 解压后拖入「应用程序」，支持 Apple Silicon 和 Intel |
| Windows 10 / 11 x64 | [SCUT-Windows-x64.exe](https://github.com/Mojieeee/SCUT-Vocabulary/releases/download/v2.1.0/SCUT-Windows-x64.exe) | 双击运行 |
| 浏览器 | [SCUT-Web.html](https://github.com/Mojieeee/SCUT-Vocabulary/releases/download/v2.1.0/SCUT-Web.html) | 下载到本地，用浏览器打开 |

![Mac 版练习界面](docs/desktop.png)

[深色模式](docs/dark.png) · [手机版](docs/mobile.png)

题库沿用 [SCUT-Word-Exercise](https://github.com/Xiaoxiauwu/SCUT-Word-Exercise) v1.0.2 随附的 10 份 JSON，题干、选项和答案均保持原样。本项目为独立实现。

## 开始练习

打开后直接进入 Unit 1。点击「切换练习」可多选单元、指定题数、切换顺序或随机抽题，也能单独设置选项乱序。原版的 10 份 JSON 均为只读，共 570 题。自建题单可以在设置中编辑或单独导入、导出。

- 选择选项后自动判题。关闭「自动判题」即可改选，再一次判定所有待判答案。结束练习时只用已作答题目计算正确率。
- 错题默认自动收录。进入「错题本」重练，答对即移出。点击星标可以单独收藏。想接着做之前的练习，打开「练习记录」。
- 桌面端按 A–D 或 1–4 作答，左右方向键切题，Enter 判题或前进，S 收藏，Esc 关闭弹窗或退出专注。手机点击下方「答题卡」跳题或结束练习。
- 在设置中选择跟随系统、浅色或深色外观，也能放大题目文字。

## 保存与迁移

数据仅保存在当前应用或浏览器。更换设备、移动网页、清理浏览器数据或卸载前，请到设置里「导出学习备份」。在另一端选择「导入学习备份」并确认，当前设备的练习记录、收藏、错题、设置和自建题单会被备份内容替换。内置题库不受影响。备份格式是新版 JSON，不读取旧版 Windows 存档。

## 运行与构建

安装包和网页直接打开即可。若要从源码重建，先在本目录用 Node.js 20 或更高版本运行以下命令。网页构建和核心测试仅依赖 Node.js 内置模块。

```sh
node --test web/test.mjs
node web/build.mjs
```

得到单文件 `app.html` 后，根据目标平台选择命令。工具链、系统权限和签名说明见各平台的 README.md。

```sh
bash mac/build.sh app.html icon.png
bash mac/check.sh
python3 windows/build.py app.html icon.png SCUT-Windows-x64.exe
bash android/build.sh app.html icon.png SCUT-Android.apk
```

- macOS 11 或更高版本，支持 Intel 和 Apple Silicon，建议使用更新后的系统 WebKit。应用使用本地签名，未经 Apple 公证。
- Windows 10 或 11 x64。使用 WebView2，组件不可用时会打开默认浏览器。EXE 未做商业代码签名。
- Android 8 或更高版本，需要较新的 Android System WebView。源码包不包含签名私钥。自行构建的 APK 采用新密钥，覆盖安装前请留意签名要求。
- 网页建议用较新的 Safari、Chrome、Edge 或 Firefox。部分浏览器对本地文件存储有限制，请保留备份。

## 代码结构

题库保存在 `web/problemSet`。构建时，用 `web/manifest.sha256` 核对每个文件，再按原始字节编码进页面。题目与选项可在练习中随机排列，判题始终使用原始选项下标。核心逻辑及测试位于 `web/core.mjs` 和 `web/test.mjs`，主界面在 `web/app.js` 和 `web/app.css`，自建题单在 `web/custom.js` 和 `web/custom.css`。

## 液态玻璃主题

macOS 26 以上的宽窗口使用 AppKit 原生玻璃导航和工具栏，由 `mac/Glass.m` 实现。小于 950 点的窗口、较旧系统及其他平台使用 `web/glass.css` 和 `web/glass.js` 呈现适配效果。主界面和原生导航共享页面状态。用户开启减少动态效果或降低透明度后，受支持的系统会相应简化视觉效果。

校园日景和夜景均由内置 imagegen 生成，为艺术想象。原图、WebP 和完整提示词放在 `web/assets` 中，文件名为 `day.png`、`night.png`、`day.webp`、`night.webp` 和 `illustration.md`。

### 设计参考

- [Apple 材质设计规范](https://developer.apple.com/design/human-interface-guidelines/materials) 和 [WWDC25 讲解](https://developer.apple.com/videos/play/wwdc2025/219/) 介绍了玻璃的层次、对比度和交互。
- [Kube 的浏览器折射实验](https://kube.io/blog/liquid-glass-css-svg/) 介绍了如何用位移贴图表现曲面边缘。
- [liquidGL 浮动菜单](https://liquidgl.naughtyduk.com/demos/menu-bar.html) 展示了玻璃在风景背景上的表现。
- [Liquid Glass React](https://github.com/rdev/liquid-glass-react) 记录了浏览器对 SVG 背景滤镜的支持差异。
