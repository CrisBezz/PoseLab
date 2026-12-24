# PoseLab P1 — Character & Posing Studio
Static iPad-first web studio. Existing Swift app remains untouched.
Build: assets are checked in; run node scripts/test-studio.mjs; python -m http.server 8765; open /Studio/. For reproducible asset regeneration use bash scripts/hydrate-assets.sh (requires NumPy). The official browser model is 14.3 MiB; full NPZ used only for canonical topology. Runtime needs WebGL2; no cloud inference.
P1 uses the reduced interactive GNM body basis (42 identity, 16 expression), not all 352/383 modes. No anatomical joint limits, collision or foot locking yet. Analytical IK preserves limb lengths, clamps unreachable targets and uses current bend plane. Export includes the full quad mesh and UVs, including interior components. Studio rendering uses the official visible triangles. NOM is editable baked mesh without rig/layers. Device acceptance is separate from automated tests. 

Browser smoke: desktop Chromium with software WebGL at simulated iPad landscape and portrait sizes; verify real Safari gestures and Nomad import on device.
