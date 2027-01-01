# PoseLab artist workspaces
Cris requested a new-year artistic development session on 1 January 2027. Both independent workspaces live in this repository, rather than touching BoxLab or the native project.

## Handoff
Body Studio Workspace sends an explicit snapshot of the current canonical GNM surface (37,105 Float32 xyz vertices in metres) to Skin Studio or ClothLab. Head Studio sends its current fitted/expression preview (17,821 vertices). Snapshot keys are independent, local-only and manually imported; they never include photos or Face/Body capture data, user project changes or uploads. Clear removes the saved snapshot only. Reopen a normal PoseLab project and resend if storage was cleared. The initial integration deliberately refuses Own and fitted-head Body assemblies; hair is not a collision surface. The original morph/rig and all source projects remain authoritative.

## Intended workflow
- Skin Studio: proof anatomically mapped CC0 MakeHuman skins on original GNM topology, separate Body and Head skin atlases, proper eye/oral surface handling. Preview and export actual selected baked maps/geometry; no MetaHuman raw-map redistribution. Preserve UV selection for Nomad. Add real skin shading and more presets after inspection.
- ClothLab: use a genuine local Muslin MIT Rust/WASM solver with original posed GNM collision meshes in true metres. Start with simple sewn garments and real seam/penetration checks, not a shader-only drape. Test actual iPad speed/quality, then improve fit and pattern tools, layered garments and cloth material authoring. Export geometry preserving pattern UVs. Material interoperability can reuse the existing BoxLab PBR maps rather than rewriting BoxLab.

## Source audit
- Muslin: https://github.com/opencodepers/muslin — permissive MIT, actual published WebAssembly and worker; particle proximity self-collision is not proof of robust continuous cloth/cloth collision.
- GarmentCode: https://github.com/maria-korosteleva/GarmentCode — MIT pattern mathematics; desktop simulation not a direct iPad dependency.
- Google GNM Body and Head: https://github.com/google/GNM — Apache 2.0; canonical models have UVs but no photographic skin maps.
- MakeHuman official graphics assets: https://static.makehumancommunity.org/about/license.html — CC0 core assets; check any third-party skin asset individually.
- MetaHuman: https://www.metahuman.com/license — other engines permitted, but not evidence of unrestricted redistribution of raw texture packs.
- HairLab photo-guided Auto Groom remains its own optional future milestone, not a dependency for these workspaces.

Actual asset/license details, test commands and limitations are maintained in each workspace. The tests distinguish cloud/browser proof from physical iPad/Nomad acceptance.
