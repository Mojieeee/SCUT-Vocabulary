package main

import (
	_ "embed"
	"os"
	"path/filepath"
	"unsafe"

	"github.com/lxn/win"
	"github.com/wailsapp/go-webview2/pkg/edge"
	"github.com/wailsapp/go-webview2/webviewloader"
	"golang.org/x/sys/windows"
)

const (
	appTitle  = "SCUT 词汇练习"
	className = "SCUT.Vocabulary.Offline"
)

//go:embed app.html
var page []byte

//go:embed LICENSES.txt
var licenses []byte

var (
	view                *edge.Chromium
	user32              = windows.NewLazySystemDLL("user32.dll")
	procGetDpiForWindow = user32.NewProc("GetDpiForWindow")
)

func windowDPI(hwnd win.HWND) int32 {
	if hwnd != 0 && procGetDpiForWindow.Find() == nil {
		if dpi, _, _ := procGetDpiForWindow.Call(uintptr(hwnd)); dpi > 0 {
			return max(96, int32(dpi))
		}
	}
	dc := win.GetDC(0)
	if dc == 0 {
		return 96
	}
	defer win.ReleaseDC(0, dc)
	return max(96, win.GetDeviceCaps(dc, win.LOGPIXELSX))
}

func wide(text string) *uint16 {
	p, err := windows.UTF16PtrFromString(text)
	if err != nil {
		panic(err)
	}
	return p
}

func alert(text string) {
	_, _ = windows.MessageBox(0, wide(text), wide(appTitle), windows.MB_OK|windows.MB_ICONERROR)
}

func useBrowser(path string) {
	if err := windows.ShellExecute(0, wide("open"), wide(path), nil, nil, win.SW_SHOWNORMAL); err != nil {
		alert("未能启动 WebView2 或默认浏览器。请用浏览器打开以下文件。\n\n" + path)
	}
}

// 以系统建议的尺寸跟随不同显示器的缩放比例。
func windowProc(hwnd win.HWND, message uint32, wp, lp uintptr) uintptr {
	switch message {
	case win.WM_DESTROY:
		if view != nil {
			view.ShuttingDown()
		}
		win.PostQuitMessage(0)
		return 0
	case win.WM_DPICHANGED:
		r := (*win.RECT)(unsafe.Pointer(lp))
		win.SetWindowPos(hwnd, 0, r.Left, r.Top, r.Right-r.Left, r.Bottom-r.Top, win.SWP_NOACTIVATE|win.SWP_NOZORDER)
		return 0
	case win.WM_GETMINMAXINFO:
		info := (*win.MINMAXINFO)(unsafe.Pointer(lp))
		w, h := minTrackSize(windowDPI(hwnd))
		info.PtMinTrackSize = win.POINT{X: w, Y: h}
		return 0
	case win.WM_SIZE:
		if view != nil && wp != 1 {
			view.Resize()
		}
	case win.WM_MOVE:
		if view != nil {
			_ = view.NotifyParentWindowPositionChanged()
		}
	case win.WM_SETFOCUS:
		if view != nil && view.GetController() != nil {
			_ = view.GetController().MoveFocus(edge.COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)
		}
	}
	return win.DefWindowProc(hwnd, message, wp, lp)
}

func newWindow() win.HWND {
	instance := win.GetModuleHandle(nil)
	// Win32 的整数资源 ID 直接按整数传递，避免让 Go 将其当作内存地址。
	loadIcon := func(x, y int32) win.HICON {
		h, _, _ := user32.NewProc("LoadImageW").Call(uintptr(instance), 1, win.IMAGE_ICON,
			uintptr(win.GetSystemMetrics(x)), uintptr(win.GetSystemMetrics(y)), win.LR_SHARED)
		return win.HICON(h)
	}
	cursor, _, _ := user32.NewProc("LoadCursorW").Call(0, win.IDC_ARROW)
	cl := win.WNDCLASSEX{
		LpfnWndProc:   windows.NewCallback(windowProc),
		HInstance:     instance,
		HIcon:         loadIcon(win.SM_CXICON, win.SM_CYICON),
		HIconSm:       loadIcon(win.SM_CXSMICON, win.SM_CYSMICON),
		HCursor:       win.HCURSOR(cursor),
		HbrBackground: win.COLOR_WINDOW + 1,
		LpszClassName: wide(className),
	}
	cl.CbSize = uint32(unsafe.Sizeof(cl))
	if win.RegisterClassEx(&cl) == 0 {
		return 0
	}

	// 先扣除任务栏，再按屏幕缩放调整窗口，避免低分辨率下超出可用范围。
	const getWorkArea = 0x0030
	var area win.RECT
	if !win.SystemParametersInfo(getWorkArea, 0, unsafe.Pointer(&area), 0) {
		area.Right = win.GetSystemMetrics(win.SM_CXSCREEN)
		area.Bottom = win.GetSystemMetrics(win.SM_CYSCREEN)
	}
	dpi := windowDPI(0)
	x, y, w, h := bounds(area.Left, area.Top, area.Right, area.Bottom, dpi)
	return win.CreateWindowEx(0, cl.LpszClassName, wide(appTitle), win.WS_OVERLAPPEDWINDOW|win.WS_CLIPCHILDREN, x, y, w, h, 0, 0, instance, nil)
}

func main() {
	// 同一用户重复启动时聚焦已有窗口，防止两次练习互相覆盖。
	if existing := win.FindWindow(wide(className), nil); existing != 0 {
		if win.IsIconic(existing) {
			win.ShowWindow(existing, win.SW_RESTORE)
		}
		win.SetForegroundWindow(existing)
		return
	}

	base, err := os.UserCacheDir()
	if err != nil {
		alert("无法定位当前用户的本地应用数据目录。")
		return
	}
	root := filepath.Join(base, "SCUT-Vocabulary")
	path := filepath.Join(root, "app.html")
	if err = install(path, page); err != nil {
		alert("无法写入离线练习文件。\n\n" + err.Error())
		return
	}
	_ = install(filepath.Join(root, "LICENSES.txt"), licenses)
	version, err := webviewloader.GetAvailableCoreWebView2BrowserVersionString("")
	if err != nil || version == "" {
		useBrowser(path)
		return
	}
	hwnd := newWindow()
	if hwnd == 0 {
		useBrowser(path)
		return
	}

	// 独立用户目录和稳定的文件地址保证升级或移动程序后仍能读取旧进度。
	view = edge.NewChromium()
	view.DataPath = filepath.Join(root, "WebView2")
	view.SetGlobalPermission(edge.CoreWebView2PermissionStateDeny)
	view.SetErrorCallback(func(error) {
		useBrowser(path)
		os.Exit(0)
	})
	if !view.Embed(uintptr(hwnd)) {
		useBrowser(path)
		return
	}

	if settings, err := view.GetSettings(); err == nil {
		_ = settings.PutIsStatusBarEnabled(false)
		_ = settings.PutAreHostObjectsAllowed(false)
		_ = settings.PutAreDevToolsEnabled(false)
		settings.Release()
	}
	if c := view.GetController().GetICoreWebView2Controller3(); c != nil {
		_ = c.PutShouldDetectMonitorScaleChanges(true)
		c.Vtbl.Release.Call(uintptr(unsafe.Pointer(c)))
	}
	_ = view.AllowExternalDrag(false)
	view.Resize()
	view.Navigate(fileURL(path))
	win.ShowWindow(hwnd, win.SW_SHOWNORMAL)
	win.UpdateWindow(hwnd)
	_ = view.GetController().MoveFocus(edge.COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)
	var msg win.MSG
	for win.GetMessage(&msg, 0, 0, 0) > 0 {
		win.TranslateMessage(&msg)
		win.DispatchMessage(&msg)
	}
}
