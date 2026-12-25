#!/bin/bash
set -euo pipefail
src="$(cd "$(dirname "$0")" && pwd)"
out="$src/build"
mkdir -p "$out"
export TMPDIR="$out/"
html="$out/SCUT 词汇练习.app/Contents/Resources/app.html"
test -s "$html"
xcrun clang -O2 -fobjc-arc -mmacosx-version-min=11.0 -framework Cocoa -framework WebKit -framework UniformTypeIdentifiers -framework QuartzCore "$src/Check.m" "$src/Glass.m" -o "$out/Check"
"$out/Check" "$html"
