# GLR-Small browser inference experiment (not deployed)
Official GNM assets are downloaded on demand into a scratch directory separate from Studio; no model or dependency added to body startup or offline pack. This experiment does not fit 3D geometry or measure iPad performance.

Run from repository root on a computer with Python 3.12+, PIL, Playwright Chromium and Node 22+:
```sh
python research/head-glr/run.py
```
Optional POSELAB_CHROMIUM points to a compatible executable. Proven 26 December in cloud Chromium with LiteRT.js 2.6.0 CPU WASM on four official synthetic samples: init + compile ~0.34s (local network), 0.35–0.49s per 448-square image including tensor I/O, 729 finite (x,y) pairs and positive variances on all four. Not a mobile benchmark or quality guarantee. Crops include the face, manual central square for controlled proof only. Hidden features and out-of-frame points have a range of uncertainty; subsequent fitter needs weights and visibility gating.

Model and metadata from Google GLR-v4 checkpoint e7139c988ea7c1c6f0fc481fc0a5d7198f0f217a (Apache-2.0); upstream sample media pinned to Google/GNM commit 69a73d4e70c0daacdb2af9e71cc8e52260868781. Code here is original proof using official LiteRT. No media uploaded to a server. Read HEAD_STUDIO_PLAN.md before integration.
