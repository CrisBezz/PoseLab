# Attribution and provenance
- Google LLC, GNM, Apache-2.0: https://github.com/google/GNM/tree/69a73d4e70c0daacdb2af9e71cc8e52260868781. Extracted GNM Body browser solver and pose mappings from docs/body/assets/sec4_widget.js; changed neutral FK initialization and extracted from demo UI. The interactive model is GNM Body v4, 42 identity and 16 expression parameters, no pose correctives, five skin influences, 88 deformation joints. Full model topology comes from https://huggingface.co/google/gnm-v4, SHA-256 verified. See included Apache license and upstream documentation.
- Three.js r160.1, MIT, https://github.com/mrdoob/three.js: OrbitControls and TransformControls adapted only to relative module paths. Core hydrated from pinned version.
- CrisBezz/MorphLab, nomad-export.mjs and nomad-geometry.mjs: baked v7 raw editable NOM profile adapted for canonical GNM quads and UVs; no sculpt layer. CrisBezz/BoxLab: native share MIME and fallback pattern, adapted without copying its modelling kernel.
- IK uses an independent analytical two-segment solution; fullik (MIT) was audited but not copied. Webcam puppet and Kalidokit audited for later capture/retargeting, not bundled.

The included Google LICENSE also preserves Salvador Medina’s 2022 MIT tongue-mesh attribution.
