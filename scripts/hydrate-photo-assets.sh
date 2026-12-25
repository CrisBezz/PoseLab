#!/usr/bin/env bash
# Reproduce the exact same-origin P2 detector assets. No user data.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p Studio/vendor/mediapipe/wasm Studio/assets
root='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21'
curl -fsSL --retry 3 "$root/vision_bundle.mjs" -o Studio/vendor/mediapipe/vision_bundle.mjs
for f in vision_wasm_internal.js vision_wasm_internal.wasm vision_wasm_nosimd_internal.js vision_wasm_nosimd_internal.wasm; do
  curl -fsSL --retry 3 "$root/wasm/$f" -o "Studio/vendor/mediapipe/wasm/$f"
done
curl -fsSL --retry 3 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task' -o Studio/assets/pose_landmarker_full.task
curl -fsSL --retry 3 'https://raw.githubusercontent.com/google-ai-edge/mediapipe/v0.10.21/LICENSE' -o Studio/vendor/mediapipe/LICENSE.txt
for n in face hand; do
  curl -fsSL --retry 3 "https://storage.googleapis.com/mediapipe-models/${n}_landmarker/${n}_landmarker/float16/1/${n}_landmarker.task" -o "Studio/assets/${n}_landmarker.task"
done
sha256sum -c scripts/photo-assets.sha256
