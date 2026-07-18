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
badging="$("$build_tools/aapt" dump badging "$apk_path")"
printf '%s\n' "$badging"
grep -q "package: name='com.keluoluo.sanguobaye' versionCode='3' versionName='3.0.0'" <<< "$badging"

permissions="$("$build_tools/aapt" dump permissions "$apk_path")"
if grep -q 'android.permission.INTERNET' <<< "$permissions"; then
  echo "unexpected INTERNET permission" >&2
  exit 1
fi

archive_entries="$(unzip -Z1 "$apk_path")"
for asset in \
  assets/game/app.html \
  assets/game/js/baye.v2.js \
  assets/game/js/baye.v2.wasm \
  assets/game/libs/dat-mod.lib \
  assets/game/libs/dat-v2-mod.lib \
  assets/game/js/remaster.js \
  assets/game/js/remaster-game.js \
  assets/game/css/remaster.css \
  assets/game/css/remaster-game.css; do
  grep -Fxq "$asset" <<< "$archive_entries"
done

echo "APK verification passed: $apk_path"
