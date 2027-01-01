# PoseLab · iPad-first character artist suite

Shape, pose, groom, texture and dress the genuine Google GNM models in separate touch-first workspaces. All runtime work stays local to the browser; Head Studio downloads its verified predictor assets only when explicitly opened.

| Workspace | Open | Purpose |
|---|---|---|
| Body Studio P64.0 | [Open Body Studio](https://crisbezz.github.io/PoseLab/Studio/) | GNM physique, pose, photo/camera capture, custom mesh binding, layered NOM export |
| Head Studio P51.2 | [Open Head Studio](https://crisbezz.github.io/PoseLab/HeadStudio/) | Photo-matched faces and expressions, separate body attachment |
| HairLab H53.2 | [Open HairLab](https://crisbezz.github.io/PoseLab/HairLab/) | Pencil-first guides, cards, fibres and independently editable tapered Nomad Tubes |
| ClothLab C1/C2 beta | [Open ClothLab](https://crisbezz.github.io/PoseLab/ClothLab/) | Genuine cloth simulation, pattern and seams, UV-preserving garment export |
| Skin Studio S1.0 beta | [Open Skin Studio](https://crisbezz.github.io/PoseLab/SkinStudio/) | GNM-compatible skin preview and texture export |

Start with Body Studio → Workspace to send the current evaluated canonical GNM body to the artist workspaces. Head Studio can send its current head preview to Skin Studio. These are explicit, device-local snapshots, not live rig transfers. Keep original projects in Files. See [artist workspace design](docs/artist-workspaces-design.md), [ClothLab scope](ClothLab/README.md), [Skin Studio scope](SkinStudio/README.md), [Body Studio setup](Studio/README.md), [GNM attribution](Studio/NOTICE.md), and the [HairLab Sisir audit](docs/hairlab-sisir-audit.md). Cloud tests are not physical iPad acceptance.

## Native capture — preserved
The original `PoseLab.swiftpm` ARKit body tracking, iPhone Camera and iPad Monitor project is unchanged. [Original documentation](docs/native-2026-10.md).

## Development
Read AGENTS.md, AI_WORKFLOW.md, AI_HANDOFF.md, ROADMAP.md, TEST_CHECKLIST.md and the latest DEV_HISTORY.md. Protect accepted workflows. Level 3 multiresolution sculpt posing is supported for verified topology; Level 4 remains memory-gated.
