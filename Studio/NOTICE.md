# Attribution and provenance
- Google LLC, GNM, Apache-2.0: https://github.com/google/GNM/tree/69a73d4e70c0daacdb2af9e71cc8e52260868781. Extracted GNM Body browser solver and pose mappings from docs/body/assets/sec4_widget.js; changed neutral FK initialization and extracted from demo UI. The interactive model is GNM Body v4, 42 identity and 16 expression parameters, no pose correctives, five skin influences, 88 deformation joints. Full model topology comes from https://huggingface.co/google/gnm-v4, SHA-256 verified. See included Apache license and upstream documentation.
- Three.js r160.1, MIT, https://github.com/mrdoob/three.js: OrbitControls and TransformControls adapted only to relative module paths. Core hydrated from pinned version.
- CrisBezz/MorphLab, nomad-export.mjs and nomad-geometry.mjs: baked v7 raw editable NOM profile adapted for canonical GNM quads and UVs; no sculpt layer. CrisBezz/BoxLab: native share MIME and fallback pattern, adapted without copying its modelling kernel.
- IK uses an independent analytical two-segment solution; fullik (MIT) was audited but not copied. Webcam puppet and Kalidokit audited for later capture/retargeting, not bundled.

The included Google LICENSE also preserves Salvador Medina’s 2022 MIT tongue-mesh attribution.

## P2 photo detection
- Google MediaPipe Tasks Vision 0.10.21 (Apache-2.0), npm distribution, unmodified ES module and SIMD/non-SIMD WebAssembly runtimes. https://github.com/google-ai-edge/mediapipe/tree/v0.10.21 and https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.21; license in vendor/mediapipe/LICENSE.txt.
- Google's unmodified Pose Landmarker Full float16 v1 task bundle: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task. BlazePose GHUM 3D model card (Apache 2.0, estimated depth and single-person limitations): https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf . The model and runtime are self-hosted and lazy-loaded; SHA-256 manifest at scripts/photo-assets.sha256.
- The public Google MediaPipe sample photo https://storage.googleapis.com/mediapipe-assets/pose.jpg is fetched only for automated regression; it is not included in the published repository. Photo retargeting and landmark editor are original PoseLab code, using the existing GNM FK/IK owners. No KalidoKit code copied.
