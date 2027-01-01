# Skin Studio · S1.0 beta (S1/S2 proof)

A separate PoseLab artist workspace for GNM-compatible skin materials.

1. Choose Body or Head, then select one of two natural skin presets. Choose Brown, Blue or Green eyes. Inspect Face, Hand (Body), Side, Back and Clay comparison; adjust micro relief, roughness and studio lighting.
2. To use your own canonical GNM pose or physique, Body Studio → Workspace → Send current GNM body to Skin Studio. For a fitted face or expression, use Head Studio → Send current head to Skin Studio. Return to Skin Studio, select the corresponding model and tap Use latest Body Studio character / Use latest Head Studio result. Source projects are never edited.
3. Inspect the actual 2K colour, normal and roughness maps. The natural CC0 donor textures were registered to original GNM regions, not applied as generic tiled skin. Head and Body skin atlases are separate.
4. Save NOM or GLB as baked current geometry with distinct skin, eye, cornea, teeth/gum and tongue materials. NOM preserves original quads. Save a texture ZIP with the compatible maps and manifest. Legacy GNM regional UVs overlap, so do not apply a skin map to the entire stacked mesh. No editable pose or morph layers in this beta export.

The starting skin diffuse maps are derived from the licensed MakeHuman artwork; micro relief and roughness are generated artistic approximations, not measured scan data. Some anatomical placements and extreme morphs can need manual refinement. The material workflow is independent of the Head Studio predictor, requires no AI service, and does not upload character or photo data.

See [source licences, exact provenance and transfer details](NOTICE.md). Run `node SkinStudio/test.mjs` and `python SkinStudio/smoke.py` from the repository root (requires Python Playwright and Chromium). Actual iPad and Nomad application approval pending.
