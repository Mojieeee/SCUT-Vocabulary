#!/bin/bash
set -euo pipefail
if [[ $# != 2 || ! -s "$1" || ! -s "$2" ]]; then
  echo "用法：bash build.sh <离线 HTML 路径> <1024×1024 PNG 路径>" >&2
  exit 2
fi
src="$(cd "$(dirname "$0")" && pwd)"
out="$src/build"
app="$out/SCUT 词汇练习.app"
icondir="$out/AppIcon.iconset"
mkdir -p "$out"
export TMPDIR="$out/"
# 只清理本脚本在构建目录中创建的旧应用和图标。
rm -rf "$app" "$icondir"
mkdir -p "$icondir" "$app/Contents/MacOS" "$app/Contents/Resources"
cp "$src/Info.plist" "$app/Contents/Info.plist"
cp "$1" "$app/Contents/Resources/app.html"
for size in 16 32 128 256 512; do
  sips -s format png -z "$size" "$size" "$2" --out "$icondir/icon_${size}x${size}.png" >/dev/null
  double=$(($size * 2))
  sips -s format png -z "$double" "$double" "$2" --out "$icondir/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$icondir" -o "$app/Contents/Resources/AppIcon.icns"
xcrun clang -O2 -fobjc-arc -Wall -Wextra -Wno-unused-parameter -arch arm64 -arch x86_64 -mmacosx-version-min=11.0 \
  -framework Cocoa -framework WebKit -framework UniformTypeIdentifiers -framework QuartzCore \
  "$src/App.m" "$src/Glass.m" -o "$app/Contents/MacOS/SCUTVocabulary"
plutil -lint "$app/Contents/Info.plist"
for arch in arm64 x86_64; do
  xcrun lipo "$app/Contents/MacOS/SCUTVocabulary" -verify_arch "$arch"
done
codesign --force --timestamp=none --sign - "$app"
codesign --verify --strict --deep --verbose=2 "$app"
cmp "$1" "$app/Contents/Resources/app.html"
python3 -m zipfile -c "$out/SCUT-macOS.zip" "$app"
echo "$out/SCUT-macOS.zip"
