# HairLab artist workflow audit — 28 Dec 2026

The public Sisir application is the reference for an artist-first workflow, not a source for its proprietary generation or render engine. This audit uses the developer's published feature overview and demonstrations; the Windows executable was not independently exercised. Existing HairLab H8 and H9 are original browser implementations.

| Area | Published Sisir features | HairLab gap / priority |
|---|---|---|
| Guides and grooming | Draw, extend, trim, physics drape/grab/brush, partings, ties, mirror; stackable clumps, subclumps, frizz/flyaways, length/thickness profiles, push-out and distance-based resolution | H5–H7 provide static gravity, guide drawing, comb/smooth, basic clump/variation/curl/flyaways and card conversion. Need local scalp paint masks, adjustable rooted guides, trim/grow, per-group and local clump controls, collision-conscious surface grooming. |
| Distribution and material sets | Painted distribution/length, erase individual strands, named layers/hair-set materials, marker-based transplant | H8 anchored broadened preview roots, four guide groups and one shared atlas. Need editable root masks and group material/length/density, later transplant. |
| Cards | Lock tips, brush/free drawing, cross subdivision, ridge/sink, different card types, twist, surface comb, bridge, push/pull, collision, UV edit and tile cycle, focus/smooth and bidirectional conversion | Existing ribbon shape/taper/twist, editable spine, atlas tile and H7 envelope bake are foundation. Prioritize robust surface-conforming placement, local shaping and reversible card↔guide workflow. |
| Texture | Dedicated texture workflow; developer shows texture demo. Third-party coverage reports tile colour and AO baking/strand tracing | H3/H4 generated/imported atlas with embedded native colour/opacity; H7 bake fits strand core to existing atlas. Need actual groom-specific map rasterization from generated paths. Verify actual map specifications before implementation. |
| Render | HDR/lighting, melanin/dual scatter, root-to-scalp blend, contact shadows, voxel AO, soft shadows, skin SSS, TAA/ACES/AgX | H8 real 3D tapered fibres, directional lobes, light-facing depth shadows and card core. Improve root blending, realistic optical shading, environment illumination, AO/contact and edge antialiasing; adaptive quality based on measured iPad budget. |
| Specialist workflows | Braids, ties, eyebrows/lashes, transplant | H9 starter ponytail and other cuts use guides, not a hair-tie tool. Later routines, placement, facial hair. |
| Interchange | OBJ, PLY curves, Alembic, proprietary scene files and DCC plug-ins | Existing local .posehair and OBJ/GLB/NOM with GNM attachment. Optional PLY and already-baked .sirbake import are plausible using published specifications; do not misrepresent .sir as an independently generated mesh. |

## Proposed build order (after H9)

- **H10** scalp painting density/length/erase, parting and local trim/grow; precise Pencil interaction, editable groups and mask persistence.
- **H11** card authoring: robust surface comb and placement, collision-aware constraints, cross-section/ridge/sink, reversible guide/card operations and UV tools.
- **H12** real groom-specific Texture Studio: bake actual coloured strands to UV tiles and opacity (then normal/depth/AO after verifying target format). Preserve native NOM cutout compatibility; do not silently alter original guide files.
- **H13** render refinements: root/scalp blend, HDR/environment lighting, realistic directional scattering, AO/contact, adaptive detail and measured iPad performance.
- **H14** ties/braids/facial hair and optional interoperability (PLY guide exchange, .sirbake+assets reader). Keep HairLab's iPad-first/Pencil workflow.

License: public Sisir plug-ins and documented interchange are MIT; retain copyright and notices when reusing code. The native .sir is parametric, and the published plug-ins call the closed Sisir.exe to bake the actual hair/cards/material data. No proprietary renderer or generator source is embedded. Already-baked geometry may be imported with user-authorized files, without claiming support for native .sir generation.

Primary sources:
- [Sisir official overview](https://sisir.sisir-hairtool.workers.dev/)
- [Official Cards demonstration](https://www.youtube.com/watch?v=f7J3qkOfNVE)
- [Official Render demonstration](https://www.youtube.com/watch?v=uS_TYDOQi2o)
- [Official Braid demonstration](https://www.youtube.com/watch?v=nBZ-wyxMKvw)
- [Official Texture demonstration](https://www.youtube.com/watch?v=lUqernSnqhg)
- [Plug-in bake contract and guide PLY](https://github.com/Rick-Barber/Sisir-Plugins/blob/main/docs/HOW_IT_WORKS.md), [MIT license](https://github.com/Rick-Barber/Sisir-Plugins/blob/main/LICENSE)
- Third-party context: [CG Channel November updates](https://www.cgchannel.com/2026/11/new-cg-software-you-may-have-missed-15-november-2026/) reports some texture-baker specifics; not firsthand verification.
