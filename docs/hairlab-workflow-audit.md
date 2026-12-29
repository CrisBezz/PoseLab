# HairLab H21–H22 · Sisir workflow and screen-layout audit
29 December 2026. Scope: workflow and touch ergonomics, not a copy of Sisir's proprietary Windows engine.
Reference: [Sisir official modules and features](https://sisir.sisir-hairtool.workers.dev/), [Sisir card workflow demonstration](https://www.youtube.com/watch?v=f7J3qkOfNVE), [public MIT plug-in interchange documentation](https://github.com/Rick-Barber/Sisir-Plugins/blob/main/docs/HOW_IT_WORKS.md), and Cris's 29 Dec video screenshot of Sisir's Guides workspace. The screenshot shows separate Guides / Hair / Cards / Render tabs across the top, persistent layers on the left, a large central viewport with fine curves and sparse selected nodes, and context-specific guide settings, bridge, surface comb, hair tie and simulation inspector sections on the right. No claim of having tested the Sisir Windows executable.

## What was wrong with H20
The underlying functions were present but their layout was organized by development history: 12 consecutive sections for head, hairstyles, paint, gravity, strands, appearance, studio, card controls, card shaping, local styles, ties and brushes. Starting a groom required scrolling between unrelated actions. Render quality, guide placement, UV baking and material controls were mixed. Default Draw projected every sample to the scalp when a ray hit it, so a designer could not deliberately draw a floating path over the head.

## New workflow
- **Guides**: start with a clean head and visible lightweight guide-only mode; select a color-coded anatomical region, Pencil tap to plant a root-anchored guide or draw a free screen-parallel 3D path, switch to Edit and move sparse nodes, merge adjacent nodes, change actual length, optionally snap free points to the head. Existing symmetry, brushes, starter gallery and advanced guide operations remain. An independent Gravity page contains bounded settling and the previous static shaping tools.
- **Hair**: fill a selected scalp region or paint a custom density area, then use real neighboring guide paths, a selected guide, or the active layer as source. The canonical indexed fringe/crown/left/right/back selection follows compatible fitted heads. Existing guides remain byte-exact; roots are spaced with farthest-first selection and projected onto the actual head. Adjust strands and local styling with their own subpages. An explicit guide-only toggle hides hair for editing without losing the selected render mode. Hair/Render restore the retained chosen view.
- **Cards**: card geometry, local shaping, bridge/UV texture and bake controls in separate inspector pages. Existing native textured NOM, GLB, solid lock and Body transfer paths unchanged.
- **Render**: actual dense fibre preview with independent lighting, fibres, and colour pages. Existing BoxLab-inspired studio renderer, shadows and environment controls retained.
- Persistent active layer and visibility on the left; on portrait iPad it becomes a small horizontal layer strip, while the first guide setup uses two columns below the viewport. Contextual inspector shows relevant pages only. **All tools** switches to the previous full-inspector arrangement, with the same actual controls, no duplicate geometry solvers, and a Workflow button to return. Old project schema unchanged; ?tools=all restores the earlier workspace and starter crop on a fresh load for legacy testing.
- Guide settling uses fixed-step position constraints, exact root and free-chain segment lengths, iterative sampled GNM head centreline collision, signed gravity and stiffness and optional tip lock. Finite conservative fallback retains constrained guides that do not improve safely. The user explicitly applies the result and can Undo. Not continuous collision, hair-hair or ribbon-width collision, or a real-time physics timer.
- Limits remain 720 editable guides and 16,384 render-only fibres, with explicit count/free slots and bounded processing. No automatic arbitrary mesh scalp segmentation: anatomical regions are defined on the GNM indexed head.

## Remaining Sisir gaps identified at H22
1. Per-hair-set procedural modifier/material stacks and per-layer controls; existing strand settings are shared.
2. Continuous dynamic grabs/settling, guide-guide/card-width collisions and full friction/damping controls. H21 does a bounded static result from actual time-stepped constraints, not an interactive continuous sim.
3. Fine hair-card layout editor with per-card texture bands and custom normal/depth/AO maps.
4. Hair transplantation across unrelated meshes with verified marker alignment; existing GNM topology handoff is intentionally restricted.
5. Distance-based GPU detail/capacity on actual iPad, not raising caps without device measurements.
6. Production interchange extensions (pre-baked compatible .sirbake, not direct .sir); existing published MIT plugins do not include the proprietary Sisir generator.

Prioritize Cris's test of an original from-scratch groom over adding more sliders.


## H29 follow-up: what is now implemented
1. Per-layer inheritable strand controls (density, clump, length, curl, flyaways, spread, seed) with actual generated geometry, portable sparse overrides and Undo. Full material/modifier stack still open.
2. Multi-guide soft edit with world-space neighbour falloff; optional discrete bundle-control spacing in settling. Continuous friction and full strand/ribbon collisions still open.
3. True tapered closed fibre-tube geometry NOM/GLB alongside cards/locks, and auxiliary actual groom depth/relief normals/overlap AO PNGs. No embedded auxiliary maps yet, shared atlas remains.
4. Arbitrary-head marker transplant remains open until target head support and correspondence are proven.
5. Opt-in actual viewport frame profiling on device; automatic GPU LOD and larger capacity remain gated on measurements.
6. Experimental strictly checked v1 .sirbake GUIDE-only import with published Sisir MIT format; actual proprietary bake output not yet independently available. No full native scene/material loading or .sir generation.

## H30 export follow-up
- Device H29 accepted; reported 60 FPS but exact p95 value uncertain. Raised only export geometry budget, not the real-time preview limit. Selectable cap up to 2.2M quads and preflight actual counts/file sizes. Intrinsic vertex colour matches material base/highlight/root variation, not viewport lighting; no texture UV on independent closed fibres. All six shared texture PNGs downloadable as one ZIP. Remaining full material-stack/dynamic physics/transplant gaps unchanged.

## H31–H34 follow-up
H30 accepted on iPad. The next bundle includes: (1) real per-layer fibre material colours/highlights/roughness, applied in dense render and actual native/GLB paint; ordered non-destructive six-operation guide modifier stack, source and evaluated portability; (2) bounded interactive gravity and direct Pencil grab with damping and sampled head friction; no swept full-width collision; (3) visual shared atlas-band chooser per card/layer/all, not arbitrary custom UV regions. Remaining: unrelated-head marker transplant, full per-set card material stack/UV custom bands, full continuous contact, short fibre coverage, measured LOD and more baked-interchange data. H34 device testing pending.

## H35–H37 follow-up
Full H34 checklist and H34.1 passed on iPad 29 Dec 17:41 AEST. Persistent symmetry now includes safe matched-guide edits and brush operations. Root-coverage inspection/repair improves short groom spacing without deleting existing guides or filling protected painted low-density areas; measured support, not visual opacity. Independent per-layer card tint/roughness/cutout and arbitrary per-card rectangle UV with actual NOM/GLB; separate native layer objects when local materials used. Body card handoff and existing four-band bake deliberately reject unsupported custom metadata; standard workflows unchanged. Remaining H38 continuous contacts, H39 unrelated-head alignment/transfer, H40 measured adaptive LOD, H41 additional baked interchange.

## H38–H40 follow-up
H37 passed on iPad. Optional live inter-guide segment spacing and detailed adaptive scalp/swept-control checks now go further than H33 but do not simulate every strand/card. Own reference heads can be imported, aligned and groomed on actual surface, preserving a standalone v3 project and aligned geometry companion; no unverified cross-head transplant or Body attachment. Auto viewport detail reduces actual rendered ribbons by distance and measured active cadence without allocating/rebuilding new meshes or changing exported files. H41 additional published pre-baked interoperability remains. Full continuous fibre/card contact, true marker-based transplant, and Body handling customised card layers remain open.

## H41–H44 follow-up
H40 iPad PASS. Published static CARD raw/smooth geometry/material and local assets now supported separately; no proprietary reverse generator or unsupported native scene claim. Guarded unrelated-head hairstyle transfer previews actual target and matches actual roots after normalized alignment and explicit shifts; users inspect then Apply, not guaranteed fully automatic anatomical match. Body compatible GNM receives local card materials/UV through actual pose layer export. Personal style library enables reusable complete groom snapshots and validated portable backups. Remaining practical focus is artist quality and reliability, measured iPad performance and any advanced contact/landmark gaps with real fixtures.

H45 closes H37’s former four-band-only texture baking limitation for disjoint assigned UV rectangles. Actual projected fibres respect output region bounds; identical rectangles share a representative texture, different overlapping regions refuse; same six-map archive and native colour/cutout. No automatically packed unique per-card atlas.


## H46–H50 artist finishing
H45 accepted on iPad. Optional finite-width card envelope drape improves actual sampled penetration without promising full physics; manual five-point anatomical pairing adds controlled landmark registration for unrelated head transfer. Temporary guide-set isolation and a scope shared by existing direct/soft/brush/length controls improve precision with no export visibility mutation. Artist Finish render control changes optical appearance only. Compact Finish page and actual scratch-groom → library → Body → posed native NOM verification complete this stage. Cris wants to return to PoseLab after H50; proprietary native .sir and full continuous fibre collisions remain outside this scope.
