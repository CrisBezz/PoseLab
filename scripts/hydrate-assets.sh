#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p Studio/assets Studio/vendor
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl --retry 3 -fsSL 'https://github.com/google/GNM/releases/download/website-assets/gnm-website-media.tar.gz' -o "$tmp/media.tar.gz"
echo "824167e4d7c7bad215e1e32dea1453e6fa331ec7abffc93c59157fc7809bcca0  $tmp/media.tar.gz" | sha256sum -c -
tar -xOzf "$tmp/media.tar.gz" body/assets/model/gnm_body_data.js > Studio/assets/gnm_body_data.js
echo '34e16a846e3aa5ed3ea1dce156a1cedd27ea0ef09a991142304697ccffea2691  Studio/assets/gnm_body_data.js' | sha256sum -c -
curl --retry 3 -fsSL 'https://huggingface.co/google/gnm-v4/resolve/main/v4_0/gnm_body.npz' -o "$tmp/body.npz"
python scripts/prepare-assets.py "$tmp/body.npz"
curl --retry 3 -fsSL 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js' -o Studio/vendor/three.module.js
echo '76dea8151bc9352aef3528b4262e249b2604f62543828328db978d060d61a495  Studio/vendor/three.module.js' | sha256sum -c -
gzip -n -c Studio/assets/gnm_body_data.js > "$tmp/body.gz"
rm -f Studio/assets/model-*.bin
split -b 960000 -d -a 2 "$tmp/body.gz" "$tmp/model-"
for f in "$tmp"/model-*; do mv "$f" "Studio/assets/$(basename "$f").bin"; done
test "$(find Studio/assets -name 'model-*.bin' | wc -l)" -eq 9
