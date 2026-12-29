# HairLab H34.1 · persistent symmetry
- [ ] In Guides, Hair, Cards and Render, find Symmetry: Off in the bottom viewport toolbar. Turn On, plant an off-centre guide and check two guides; Undo removes both. Turn Off and plant one only. Scalp masks and region fill use the same switch. It is disabled during active transactional previews. Existing guide edit/comb is not automatically mirrored.

# HairLab H34.0 · H31–H34 artist bundle acceptance
- [ ] Start a hairstyle, Render → Colour → pick layer in left rail. Give Crown red hair and Back blue hair, choose differing roughness and reset/inherit one field. Preview actual fibres (turn Card core off to inspect pure fibres). Save/reopen, Undo. Export coloured fibre NOM and GLB; inspect local colour and roughness in Nomad/GLB viewer. Shared card atlas remains global.
- [ ] Hair → Stack → select layer. Add Length, Frizz and Smooth, drag amounts, toggle, reorder, compare Source and Result. Try second layer, other layers stay unchanged. Pencil edits original source; export always uses evaluated shape. Save/reopen, Bake active layer, Undo; Body handoff uses evaluated card guide geometry.
- [ ] Guides → Gravity → select a single guide or small layer, Start interactive gravity. Pencil grab moving control dot, release and watch gravity/anti-gravity. Change damping/friction and pause/resume; Apply or Cancel; root pinned, Undo restores. Real bounded maximum 24 guides / 360 moving controls; use original static Settle for complete dense groom. Preview is guide lines, not dense fibre physics.
- [ ] Cards → Cards → Visual texture bands: choose actual atlas thumbnail for Selected/new, Active layer or All visible. Toggle View cards explicitly; test Auto, Undo, hidden group unaffected and export card GLB/NOM. Empty atlas bands need rebake.
- [ ] Combine layer stack + colour with live gravity edit, save/reopen, export actual coloured fibres. H30 2.2M quad cap and six-map ZIP unchanged.

# HairLab H30.0 · colourful dense exports and texture pack
Cris confirmed all H30 iPad PASS 29 Dec 15:51 AEST; described fibre export as exquisite.
- [ ] Load a dense hairstyle (e.g. tight coils), Export → Fibres. Choose Fine, 32 sections, 2.2M quad cap; check requested/exported counts (up to 16,384 fibres, 2,129,920 quads) and estimated file sizes. Save groom first; test smaller caps first on iPad. A larger export may exceed device memory even if Nomad can accept the geometry.
- [ ] With Bake hair colour on, choose a contrasting base and highlight in Render → Colour and export NOM and GLB. Inspect hair colour/root variation in Nomad/viewer, not a baked studio-lit pixel match. Turn off for neutral geometry. Vary diameter and cap; original groom, card/lock exports and Undo remain unchanged.
- [ ] Cards → Texture → Bake colour + detail maps → Save all texture maps · ZIP. Open ZIP in Files; six matching PNGs (atlas, opacity, cutout, depth, normal, occlusion) are included. Existing individual downloads work; after changing the guide/strand/atlas width, rebake to enable the matching ZIP.
- [ ] Repeat H29 multi-guide, Pencil and retained fibre render tests. Report actual iPad max export and import result; cloud validation does not prove device memory.

# HairLab H29.0 · H24–H29 bundled acceptance
Cris confirmed iPad PASS 29 Dec 15:23 AEST.
- [ ] Export → Bake fibres: vary quality, diameter and path detail; note actual counts and budget. Import real tapered NOM in Nomad, GLB in another viewer. Separate closed tubes, no texture; original guide project unchanged. Existing textured cards and solid locks still export.
- [ ] Guides → Edit nodes → Soft selection: Active layer or All visible, radius + falloff. Select a free node and drag the group. All roots stay anchored; finger orbit; one Undo/Redo. Selected guide/Off retain previous edit and merge behaviour. Pencil strokes and menu interaction should not select browser text or bring up viewport callouts; native pickers/inputs still work.
- [ ] Hair → Strands → Active layer: vary Crown curl and Back density separately; global defaults inherit except explicit overrides; reset layer; save/reopen, Undo. Check render and fibre export.
- [ ] Guides → Gravity: Bundle contact on, choose active layer / all visible and spacing, Settle. Compare control separation; roots remain attached. Off original settling. No continuous hair collision.
- [ ] Cards → Texture: Bake colour + detail maps; inspect Depth, Normal and AO overlap PNG, export each. Colour/opacity remains embedded with textured NOM/GLB; detail maps are separate PNGs. Modify guides to invalidate stale maps.
- [ ] Guides → Extras: pre-baked .sirbake GUID beta only, aligned same-head metres/Y-up, visible guides imported, other chunks reported skipped. No .sir import. Real Sisir file still needs device proof.
- [ ] Render → Fibres: Measure viewport speed at Draft/Studio/Fine on iPad, orbit while measuring, report FPS and p95. This is actual device timing, not a guarantee of GPU headroom. No automatic quality setting change.

# HairLab H23.0 · guide soft selection
- [ ] Guides → Start → Edit nodes. Select or plant a guide with at least three nodes. Slide Soft selection from Off to 100%; hover Pencil or press a free node, see the coloured falloff, drag it. Nearby nodes follow progressively, root stays attached and other guides do not move.
- [ ] Reduce falloff and repeat. Undo/Redo each complete drag; Off restores single-node edits and orange adjacent-node merge. Finger orbit and optional surface snap unchanged.
- [ ] Exercise H22 region fill, gravity, Render and textured NOM. Fibre Render remains visual only; actual card/solid-lock exports unchanged.

# HairLab H22.0 · guide-first acceptance
- [ ] Fresh launch: blank head, four tabs (Guides / Hair / Cards / Render), layers on left, compact right inspector. Guide Start: choose Crown or Fringe, show region, Pencil tap scalp to plant, free draw to the side with Surface snap OFF. Finger orbits; toggling Surface snap makes subsequent hits follow head. Edit selected length; drag an adjacent free node onto another until orange, release to merge. Root stays anchored; Undo/Redo.
- [ ] Guides → Gravity: Select a guide or layer → Settle guides. Try Gravity, Anti-gravity, Stiffness, Head collision and Lock tips. Confirm shape settles, root remains pinned; Undo. This is bounded guide-centreline contact, not continuous hair/hair collision.
- [ ] Guides → Next: fill with hair or Hair → Fill. Choose Fringe, Crown, Left/Right side, Back or Full scalp; count/spacing, Shape source (Nearby visible, Selected guide, Active layer), optionally active layer and symmetry. Fill creates new editable roots, leaves originals exact. Paint custom → paint scalp density with Pencil → Fill painted area → Fill region. Ensure correct coverage and available guide slots; adjust spacing/add again if needed.
- [ ] Hair → Strands/Style; Cards → Cards/Shape/Bake/Texture; Render → Lighting/Fibres/Colour. Existing hair render retained across Comb/Smooth/Paint; explicit Guides only restores chosen view. Try textured NOM/GLB, Save/Open, Send to Body. Guides → Library holds 14 artist gallery and three quick starters.
- [ ] Portrait and landscape: layer list/strip, right inspector pages, no long scroll for Guide Start and Hair Fill in landscape; sticky Apply/Cancel even if changing pages during a static preview. All tools → Workflow returns to compact view without losing data. H22 iPad PASS 29 Dec 13:18 AEST. For older tests, All tools provides the original complete inspector.

# HairLab H20.0 · starter gallery
- [ ] Hairstyle → Starter gallery. Verify 14 artist tiles including eight new cuts; 3 quick starters remain. Select each new hairstyle, orbit and try Render. Coils, twin tails and wrapped bun use the increased guide budget.
- [ ] Select a long style and then a short one; Undo/Redo restores exact guide geometry, and Save/Open restores both style and strand settings. Modify guides in Comb with Render active. Export textured NOM into Nomad or use Send hairstyle to Body Studio P60.3. No automatic collision or guaranteed clothing clearance.
- [ ] Continue earlier H19 and H18 acceptance below.

# HairLab H19.0 · device feedback acceptance
H18 iPad PASS 29 Dec 10:47 AEST. Prioritize these checks:
- [ ] Load Long layered waves. Turn Render on (Draft/Studio/Fine). Enter Comb, Smooth and Paint scalp → Density, keep Render highlighted and fibres visible, Pencil edits and finger orbits. Use Inspect bare scalp only when desired; Done returns to hair without changing the selected renderer.
- [ ] Paint high density at a thin patch, Apply masks. Repeat on another patch, check guides climb above 240 and the remaining slots counter. Strong density seeds closer; no guide removal unless deliberately enabled. Fine still uses bounded visual fibre budget; compare Draft if sluggish.
- [ ] Drag Gravity & groom slider; scroll/open sections above and below it. Sticky Apply/Cancel stays visible; tap View to cancel and recover every panel. Repeat card/local preview, use Apply/Cancel, switch tools then orbit.
- [ ] Save/reopen dense .posehair, export textured NOM in Nomad; send to Body Studio P60.3 → Shape → HairLab / attach → Use latest hairstyle. Pose head, export NOM with HAIR POSE, save/reopen. Prepare P60.3 workspace anew for large styles offline.

## H18.0 regression checks (H10–H18)
H9 iPad PASS 28 Dec 22:32 AEST; one cumulative morning release.
- [ ] Start Side-part sweep or Long layered waves in Hairstyle → Starter gallery. Scalp paint → Paint scalp: density or length, red/grey/green (Low/Neutral/High), brush size/strength, Pencil painting and finger orbit. Paint, save/reopen mask before applying. Apply masks: adds in high-density areas if cap permits; Low density removes only with Allow density removal enabled. Length changes preserve roots. Undo restores guides/masks. Done turns off mask overlay. Try direct Trim/Grow brush on active group.
- [ ] Card shaping: select card (Pencil) or active group; ridge/sink, position/reach, Lock tip, Avoid head surface, Preview/Apply or Cancel; surface comb option in Groom brush. Confirm old root/tip and unchanged other guides. Select one card, Mark first; select nearby second, bridge 1–3 guides, optional mirror when uncrowded; Undo.
- [ ] Local styling: Clump, Frizz, Part towards sides with strength/offset/reach. Preview full active group and Cancel/Apply. Pencil local styling brush applies falloff locally; finger orbits. Undo restores exact original. Clump/frizz/parts are static, not physical simulation.
- [ ] Strands & bake: adjust density/curl, then Bake texture from groom; Appearance atlas changes, existing geometry stays. Inspect actual colour/cutout preview in Export, textured NOM in Nomad. Undo/Redo. Bake groom to editable cards separately if needed. Re-bake texture after changing tile assignments or adding a style; unused tiles are transparent.
- [ ] Render: change root blend, scattering, contact shading and adaptive antialiasing, toggle card volume and shadows, try Studio environment Softbox/Warm/Cool and strength. Draft/Studio/Fine, orbit, Save render PNG; save/reopen .posehair preserves render and environment settings. Off original studio. Render-only changes must not affect NOM bytes.
- [ ] Special styles: choose Long layered waves → Back group; Gather hair tie or Braid with 1–5 turns, orbit rear/side; Undo. Export Sisir guide PLY, clear hair (Undo if needed), import aligned PLY from same head; guide count and paths restored, current card defaults applied.
- [ ] Special styles → Facial hair: eyebrows, moustache, beard, goatee. Test additive with Short crop (H19 capacity 720) and optional explicit Replace to view individual styles. Fine preview with Card volume OFF and thin fibre diameter (~0.12–0.18mm) for facial hair; not photoreal stubble. Undo, rebake atlas and export NOM.
- [ ] Send a finished textured style to Body Studio → Shape → HairLab/attach → Use latest hairstyle. Rotate head; Native NOM includes separate textured hair and HAIR POSE. Save/reopen and offline export. Existing Body P60.2 unchanged. Check portrait and two-/three-finger history.

Earlier accepted and pending regression checklists, including Body and Head, remain at [H9 and earlier checklists](docs/archive/TEST_CHECKLIST-through-H9.md).
