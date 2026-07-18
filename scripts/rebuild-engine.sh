#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "$0")/.." && pwd)"
upstream_commit="ca3eef74d46778e91befce19d0bf41625696ff83"
required_emcc_version="4.0.12"
patch_file="$project_root/third_party/patches/baye-modern-ui.patch"
temporary_root=""

if ! command -v emcc >/dev/null 2>&1; then
  echo "emcc $required_emcc_version is required; activate the matching emsdk first" >&2
  exit 1
fi

actual_emcc_version="$(emcc --version | sed -n '1s/^.*) \([0-9][0-9.]*\) .*/\1/p')"
if [[ "$actual_emcc_version" != "$required_emcc_version" ]]; then
  echo "emcc $required_emcc_version is required (found ${actual_emcc_version:-unknown})" >&2
  exit 1
fi

if [[ $# -gt 1 ]]; then
  echo "usage: $0 [path-to-baye-fmj-app]" >&2
  exit 2
fi

if [[ $# -eq 1 ]]; then
  source_root="$(cd "$1" && pwd)"
else
  temporary_root="$(mktemp -d -t sanguo-baye-engine.XXXXXX)"
  trap 'test -n "$temporary_root" && rm -rf "$temporary_root"' EXIT
  git clone https://gitee.com/bgwp/baye-fmj-app "$temporary_root/source"
  source_root="$temporary_root/source"
  git -C "$source_root" checkout "$upstream_commit"
fi

git -C "$source_root" apply --check "$patch_file"
git -C "$source_root" apply "$patch_file"

engine_root="$source_root/Baye/baye_c"
build_root="$engine_root/build-remaster-$required_emcc_version"
mkdir -p "$build_root"

emcmake cmake -S "$engine_root/src" -B "$build_root" -DCMAKE_BUILD_TYPE=Release
cmake --build "$build_root" --parallel

cp "$build_root/baye.v2.js" "$project_root/app/src/main/assets/game/js/baye.v2.js"
cp "$build_root/baye.v2.wasm" "$project_root/app/src/main/assets/game/js/baye.v2.wasm"

echo "Engine rebuilt from $upstream_commit with Emscripten $required_emcc_version"
