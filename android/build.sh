#!/usr/bin/env bash
# Builds the APK with the Android SDK tools directly: no Gradle, so the same
# script runs on a laptop and on a GitHub runner and produces the same file.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
[ -n "$SDK" ] || { echo "ANDROID_SDK_ROOT is not set" >&2; exit 1; }
BT="$(ls -d "$SDK"/build-tools/*/ 2>/dev/null | sort -V | tail -1)"
PLATFORM="$SDK/platforms/android-34/android.jar"
[ -f "$PLATFORM" ] || { echo "android-34 platform missing in $SDK" >&2; exit 1; }
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}"
JAVA="$JAVA_HOME/bin/java"
JAVAC="$JAVA_HOME/bin/javac"
KEYTOOL="$JAVA_HOME/bin/keytool"

VERSION_CODE="${VERSION_CODE:-1}"
VERSION_NAME="${VERSION_NAME:-1.0.0}"

LIBS="$ROOT/libs"
mkdir -p "$LIBS"
AAR="$LIBS/libphonenumber-android.aar"
AAR_URL="https://repo1.maven.org/maven2/io/michaelrocks/libphonenumber-android/8.13.28/libphonenumber-android-8.13.28.aar"
AAR_SHA="9118f48d1afa5b6e6647498f548cdd7e467dfaa301c3e0f71504f20e6f516b57"
if [ ! -f "$AAR" ]; then
  curl -sSL -o "$AAR" "$AAR_URL"
fi
echo "$AAR_SHA  $AAR" | sha256sum -c - >/dev/null

BUILD="$ROOT/build"
rm -rf "$BUILD"
mkdir -p "$BUILD/gen" "$BUILD/classes" "$BUILD/dex"

echo "== dependencies"
mkdir -p "$BUILD/lpn"
unzip -o -q "$AAR" classes.jar -d "$BUILD/lpn"
unzip -o -q "$AAR" 'assets/*' -d "$BUILD/lpn"
LPN="$BUILD/lpn/classes.jar"
mkdir -p "$BUILD/assets"
cp -r "$ROOT/app/assets/." "$BUILD/assets/"
cp -r "$BUILD/lpn/assets/." "$BUILD/assets/"

echo "== resources"
"$BT/aapt2" compile --dir "$ROOT/app/res" -o "$BUILD/res.zip"

echo "== link"
# aapt2 ignores --version-code and --version-name when the manifest already sets
# them, so the numbers go into a copy of the manifest here: a build that says
# 1.9.1 in its manifest and 2.0.0 in its filename is a build nobody can tell
# apart on a phone.
MANIFEST="$BUILD/AndroidManifest.xml"
sed -e "s/android:versionCode=\"[0-9]*\"/android:versionCode=\"$VERSION_CODE\"/" \
    -e "s/android:versionName=\"[^\"]*\"/android:versionName=\"$VERSION_NAME\"/" \
    "$ROOT/app/AndroidManifest.xml" > "$MANIFEST"
"$BT/aapt2" link \
  -o "$BUILD/app-unsigned.apk" \
  -I "$PLATFORM" \
  --manifest "$MANIFEST" \
  -R "$BUILD/res.zip" \
  -A "$BUILD/assets" \
  --java "$BUILD/gen" \
  --auto-add-overlay \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME"

echo "== javac"
find "$ROOT/app/java" "$BUILD/gen" -name '*.java' > "$BUILD/sources.txt"
"$JAVAC" -encoding UTF-8 --release 8 -nowarn -Xlint:-options \
  -cp "$PLATFORM:$LPN" -d "$BUILD/classes" @"$BUILD/sources.txt"

echo "== d8"
find "$BUILD/classes" -name '*.class' > "$BUILD/classes.txt"
"$BT/d8" --release --min-api 24 --lib "$PLATFORM" \
  --output "$BUILD/dex" @"$BUILD/classes.txt" "$LPN"

echo "== package"
python3 - "$BUILD/app-unsigned.apk" "$BUILD/dex/classes.dex" <<'PY'
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(apk, 'a', zipfile.ZIP_DEFLATED)
z.write(dex, 'classes.dex')
z.close()
PY
"$BT/zipalign" -f 4 "$BUILD/app-unsigned.apk" "$BUILD/app-aligned.apk"

echo "== sign"
# The key is never in the tree. It comes from KEYSTORE_PATH (a file the runner
# wrote from a secret) or from KEYSTORE_BASE64; with neither, the build stops
# instead of signing with something that is not the app's identity.
KS="${KEYSTORE_PATH:-$ROOT/keystore/release.jks}"
if [ -n "${KEYSTORE_BASE64:-}" ]; then
  mkdir -p "$(dirname "$KS")"
  printf '%s' "$KEYSTORE_BASE64" | base64 -d > "$KS"
fi
KS_PASS="${KEYSTORE_PASSWORD:-}"
KEY_ALIAS="${KEY_ALIAS:?set KEY_ALIAS to the key alias, tersok}"
KEY_PASS="${KEY_PASSWORD:-$KS_PASS}"
if [ ! -f "$KS" ]; then
  echo "no keystore at $KS: the APK cannot be signed for updates" >&2
  exit 1
fi
if [ -z "$KS_PASS" ]; then
  echo "KEYSTORE_PASSWORD is not set: the APK cannot be signed" >&2
  exit 1
fi
"$BT/apksigner" sign \
  --ks "$KS" --ks-pass "pass:$KS_PASS" \
  --ks-key-alias "$KEY_ALIAS" --key-pass "pass:$KEY_PASS" \
  --out "$BUILD/tersok-$VERSION_NAME.apk" "$BUILD/app-aligned.apk"
"$BT/apksigner" verify --print-certs "$BUILD/tersok-$VERSION_NAME.apk" | head -5
echo "APK: $BUILD/tersok-$VERSION_NAME.apk"
