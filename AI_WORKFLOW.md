# Wider-build workflow
- /nextbuild means the next coherent milestone, not a stream of micro-releases. Read active docs and inspect current owners; preserve accepted features.
- Develop, test the package locally, correct failures, and publish a single main build. Keep state, solver, renderer, export and capture independent. No duplicate deformation solver.
- Run node scripts/test-studio.mjs, browser smoke, and verify Pages. Report failures honestly; user validates consolidated TEST_CHECKLIST.md on actual iPad/Nomad. Record PASS/FAIL; protect passed behavior.
- Keep changes confined to PoseLab. Keep Swift capture project intact until a milestone specifically integrates it.
- Document only current handoff, active roadmap, checklist and meaningful history. Archive old details when useful.

- P7+ offline build: update Studio/index.html and RELEASE in Studio/offline-ui.js together; regenerate scripts/prepare-offline-manifest.py after every runtime change, check manifest and real offline smoke. Keep old sealed cache roots isolated.
