#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
HTML="${1:-$ROOT/../app.html}"
ICON="${2:-$ROOT/../icon.png}"
APK="${3:-$ROOT/SCUT-Android.apk}"

# 兼容标准 Android SDK 目录和本地解压的命令行工具。
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$ROOT/sdk}}"
TOOLS="${BUILD_TOOLS:-$SDK/build-tools/35.0.1}"
PLATFORM="${ANDROID_JAR:-$SDK/platforms/android-35/android.jar}"
if [[ ! -x "$TOOLS/aapt2" ]]; then TOOLS="$SDK/build/android-15"; fi
if [[ ! -f "$PLATFORM" ]]; then PLATFORM="$SDK/platform/android-35/android.jar"; fi
if [[ -z "${JAVA_HOME:-}" ]]; then
    for jdk in "$HOME"/Applications/*.app/Contents/jbr/Contents/Home; do
        if [[ -x "$jdk/bin/javac" ]]; then export JAVA_HOME="$jdk"; break; fi
    done
fi
if [[ -n "${JAVA_HOME:-}" ]]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
for x in "$HTML" "$ICON" "$TOOLS/aapt2" "$PLATFORM"; do
    [[ -f "$x" ]] || { echo "找不到 $x" >&2; exit 1; }
done
STAGE="$(mktemp -d "$ROOT/build-XXXXXXXX")"
trap 'rm -r "$STAGE"' EXIT
mkdir -p "$STAGE"/{assets,classes,dex}
cp -R "$ROOT/res" "$STAGE/res"
cp "$HTML" "$STAGE/assets/app.html"
for pair in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
    folder="$STAGE/res/mipmap-${pair%:*}"
    mkdir -p "$folder"
    magick "$ICON" -resize "${pair#*:}x${pair#*:}" -strip "PNG32:$folder/ic_launcher.png"
done
"$TOOLS/aapt2" compile --dir "$STAGE/res" -o "$STAGE/res.zip"
"$TOOLS/aapt2" link --manifest "$ROOT/AndroidManifest.xml" -I "$PLATFORM" \
    -A "$STAGE/assets" -o "$STAGE/base.apk" "$STAGE/res.zip"
javac --release 8 -encoding UTF-8 -classpath "$PLATFORM" -d "$STAGE/classes" "$ROOT"/src/*.java
"$TOOLS/d8" --release --lib "$PLATFORM" --min-api 26 --output "$STAGE/dex" \
    "$STAGE"/classes/app/scut/vocabulary/*.class
(cd "$STAGE/dex" && zip -q -0 "$STAGE/base.apk" classes.dex)
"$TOOLS/zipalign" -f 4 "$STAGE/base.apk" "$STAGE/aligned.apk"

# 签名只在本机生成一次。后续覆盖安装时必须沿用同一份密钥。
KEYS="${SCUT_SIGNING_DIR:-$ROOT/signing}"
if [[ ! -f "$KEYS/scut.p12" ]]; then
    (umask 077
     mkdir -p "$KEYS"
     openssl rand -hex 32 > "$KEYS/password"
     keytool -genkeypair -noprompt -storetype PKCS12 -keystore "$KEYS/scut.p12" \
        -alias scut -keyalg RSA -keysize 3072 -validity 10000 \
        -storepass:file "$KEYS/password" -dname "CN=SCUT Vocabulary Local Build")
fi
"$TOOLS/apksigner" sign --ks "$KEYS/scut.p12" --ks-key-alias scut \
    --ks-pass "file:$KEYS/password" --v4-signing-enabled false --out "$APK" "$STAGE/aligned.apk"
"$TOOLS/apksigner" verify --verbose "$APK"
"$TOOLS/zipalign" -c 4 "$APK"
unzip -p "$APK" assets/app.html | cmp - "$HTML"
echo "已完成构建、签名校验和内嵌页面比对：$APK"
