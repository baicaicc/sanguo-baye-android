#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "usage: $0 path/to/app.apk" >&2
  exit 2
fi

apk_path="$1"
sdk_root="${ANDROID_SDK_ROOT:-/Users/keluoluo/Library/Android/sdk}"
build_tools="$sdk_root/build-tools/35.0.0"
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"

test -f "$apk_path"
test -x "$build_tools/apksigner"
test -x "$build_tools/aapt"

"$build_tools/apksigner" verify --verbose --print-certs "$apk_path"
"$build_tools/aapt" dump badging "$apk_path"

if unzip -p "$apk_path" AndroidManifest.xml | strings | grep -q 'android.permission.INTERNET'; then
  echo "unexpected INTERNET permission" >&2
  exit 1
fi

for asset in \
  assets/game/app.html \
  assets/game/js/baye.v2.js \
  assets/game/js/baye.v2.wasm \
  assets/game/libs/dat-mod.lib; do
  unzip -l "$apk_path" "$asset" | grep -q "$asset"
done

echo "APK verification passed: $apk_path"
