# Windows 桌面版

支持 Windows 10 / 11 x64。双击 EXE 即可练习，不需要管理员权限。程序从本机加载内嵌网页和题库，在独立的 WebView2 窗口中运行。若系统未安装 WebView2 运行时或初始化失败，程序会用默认浏览器打开同一份本地网页。

练习数据保存在 `%LOCALAPPDATA%\SCUT-Vocabulary\WebView2`。浏览器和桌面窗口各自保存进度，使用页面的导出与导入功能可迁移数据。卸载前请先导出进度，再删除 EXE 和 `%LOCALAPPDATA%\SCUT-Vocabulary` 文件夹。

## 构建

准备 Go 1.23 或更高版本与 Python 3.9 或更高版本。在本目录运行下列命令，将参数替换为网页、正方形 PNG 图标及输出程序的路径。

```sh
python3 build.py ../app.html ../icon.png SCUT-Vocabulary.exe
```

macOS、Linux、Windows 均可编译。首次构建需联网下载 Go 依赖，此后会复用本目录的 `.cache`。构建会运行路径、页面更新和窗口尺寸测试，并检查程序架构、图标、清单、版本信息和内嵌网页原始字节。第三方许可见 `LICENSES.txt`，程序会在首次运行时将其保存到本地数据目录。
