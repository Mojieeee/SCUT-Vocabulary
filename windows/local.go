package main

import (
	"bytes"
	"net/url"
	"os"
	"path/filepath"
	"strings"
)

// 地址中可能有中文、空格、井号或百分号，按文件网址规则转义。
func fileURL(path string) string {
	s := strings.ReplaceAll(path, "\\", "/")
	if strings.HasPrefix(s, "//") {
		host, rest, _ := strings.Cut(s[2:], "/")
		return (&url.URL{Scheme: "file", Host: host, Path: "/" + rest}).String()
	}
	return (&url.URL{Scheme: "file", Path: "/" + strings.TrimPrefix(s, "/")}).String()
}

func bounds(left, top, right, bottom, dpi int32) (x, y, w, h int32) {
	w = min(1240*dpi/96, (right-left)*96/100)
	h = min(860*dpi/96, (bottom-top)*96/100)
	return left + (right-left-w)/2, top + (bottom-top-h)/2, w, h
}

func minTrackSize(dpi int32) (w, h int32) {
	dpi = max(96, dpi)
	return 360 * dpi / 96, 440 * dpi / 96
}

// 内容不变时跳过磁盘写入。先写同目录临时文件，再整体替换，防止中断后留下半个页面。
func install(path string, data []byte) error {
	if old, err := os.ReadFile(path); err == nil && bytes.Equal(old, data) {
		return nil
	}
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	f, err := os.CreateTemp(dir, ".update-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(data)
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return os.Rename(f.Name(), path)
}
