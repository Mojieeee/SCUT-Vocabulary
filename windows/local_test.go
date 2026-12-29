package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestFileURL(t *testing.T) {
	cases := map[string]string{
		"C:\\Users\\Test 1\\SCUT#1\\app.html": "file:///C:/Users/Test%201/SCUT%231/app.html",
		"C:\\练习\\a%b.html":                    "file:///C:/%E7%BB%83%E4%B9%A0/a%25b.html",
		"\\\\server\\share\\app.html":         "file://server/share/app.html",
	}
	for path, want := range cases {
		if got := fileURL(path); got != want {
			t.Errorf("%s 转换为 %s，应为 %s", path, got, want)
		}
	}
}

func TestLocalUpdate(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "测试目录")
	path := filepath.Join(dir, "app.html")
	for _, text := range []string{"原版", "新版", "新版"} {
		if err := install(path, []byte(text)); err != nil {
			t.Fatal(err)
		}
		b, err := os.ReadFile(path)
		if err != nil || string(b) != text {
			t.Fatalf("更新不完整，%s，%v", b, err)
		}
	}
	if ls, err := os.ReadDir(dir); err != nil || len(ls) != 1 {
		t.Fatalf("残留临时文件，%v，%v", ls, err)
	}
}

func TestBounds(t *testing.T) {
	for _, display := range [][5]int32{
		{0, 0, 1366, 720, 96}, {0, 0, 1920, 1040, 120}, {0, 0, 3840, 2080, 192}, {-1280, 20, 0, 980, 96},
	} {
		left, top, right, bottom, dpi := display[0], display[1], display[2], display[3], display[4]
		x, y, w, h := bounds(left, top, right, bottom, dpi)
		if x < left || y < top || x+w > right || y+h > bottom || w > 1240*dpi/96 || h > 860*dpi/96 {
			t.Fatalf("窗口越界，%v，%v", display, []int32{x, y, w, h})
		}
	}
}

func TestMinTrackSize(t *testing.T) {
	cases := [][3]int32{
		{0, 360, 440},
		{96, 360, 440},
		{120, 450, 550},
		{144, 540, 660},
		{192, 720, 880},
	}
	for _, tc := range cases {
		if w, h := minTrackSize(tc[0]); w != tc[1] || h != tc[2] {
			t.Fatalf("DPI %d 最小尺寸为 %dx%d，应为 %dx%d", tc[0], w, h, tc[1], tc[2])
		}
	}
}
