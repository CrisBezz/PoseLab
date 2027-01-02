## Skin S6.0 / ClothLab C11
- [ ] Skin Studio Body → Import baked maps ZIP → private Man03-GNM-Body-Head-Skin.zip; check shared face/neck transition, Apply, export NOM. Body and head topology unchanged. Original Man03 normal unavailable. Alternatively local donor body.fbx, tile 1002, saved body calibration, matching body PNG + converted Head ZIP, optional verified normal PNG/convention → Bake/Review/Apply. Wrong atlas refused.
- [ ] ClothLab choose Elbow-sleeve top, Sleeveless tunic or Flared skirt, Fine drape, inspect seams, optional Fine Contact; try on posed body. Import BoxLab baked material ZIP, review, select seamless repeat and resolution, adjust normal/roughness, Apply; inspect and export NOM/GLB. 1× exact maps; repeating bakes textures not geometry.

## Blender acceptance
- [x] Cris gave Blender sidequest PASS on 2 Jan 2027 at 21:25 AEST, after P66.1. Individual unchecked steps below remain historical test references, not additional acceptance requests.

## P66.1 maintenance
- [ ] Workspace → Device performance → export report; release is P66.1. BL5 direct native rigged BLEND unchanged.

## BL5 P66.0 direct native Blender export
- [ ] Body Studio select a physique, expression, pose and/or root translation → Export → BLEND · editable GNM rig. One .blend download (optional retry link), no ZIP or add-on. Open in native Blender 4.3+ or iPad beta File → Open. Verify original quads/UVs, packed sample skin with Material Preview, visible FK controls and separate Physique/Expression shape keys. In Pose Mode rotate left_arm; mesh continues deforming using original weights. Do not raise a separate BODY POSE sculpt layer: pose already on armature. Own and attached head/hair require existing Bridge.
- [ ] Existing NOM, GLB, rigged GLB and project export remain independent. Actual native Blender and browser tests passed; physical iPad pending.

## BL1–BL4 device acceptance
- [ ] Body Studio P65.0 → pose + physique changes → Export with editable POSE and PHYSIQUE selected, Original UVs → Blender package. Head Studio P52.0 → fitted/expressed head → Blender package. Check shape keys at 0/1 using Blender companion. On iPad beta, try attached native sample first; companion Python/add-on support is not assumed.
- [ ] Blender Bridge: choose layered combined character NOM, optionally already aligned garment/hair NOM, matching baked body/head Skin Studio ZIP and optional rig GLB/curve JSON. Save package → Blender File > Import > PoseLab Package, then save .blend with packed maps. Wrong/repacked UV atlas refuses; rig alternative hidden when layered mesh exists.
- [ ] HairLab H54.0 Export → Fibres → Blender UV fibre NOM and/or curves JSON; test Blender materials, taper, longitudinal UV, native point radii. Authored aligned roots can bind, static curves don't automatically pose.
- [ ] ClothLab import garment OBJ/GLB, units/placement Apply/Cancel, bounded fit and optional neutral-aligned pose follow, Undo/Grab, NOM/GLB. OBJ quads and corners remain; GLB arrives as triangles. Test C10 posed pattern drape remains.

## S5.1 iPad Files
- [ ] Extract Conform ZIP in Files, open Skin Studio Head → Transfer MetaHuman head skin, choose Browse and select head.fbx (not the ZIP). Verify 48,004-triangle skin material. Open private calibration JSON, select matching 4K colour PNG; confirm and bake. Wrong file types must refuse after selection.

## S5 local donor head calibration beta
- [ ] Head → Transfer MetaHuman head skin; load actual licensed neutral head FBX (or OBJ), matching colour PNG, select skin material/UV tile. Verify orientation. Tap 8+ paired points across views, register and inspect. Save/reopen calibration against same donor; wrong mesh hash refuses. Bake to 2K, review coverage, preview and Apply/Cancel, native NOM/ZIP. Real MetaHuman files not yet available; local GNM alternate-UV FBX and separate CC0 MakeHuman geometry proof passed. Body transfer and tangent normals not implemented.
- [x] Cloth C10 user iPad PASS (2027-01-02 15:04 AEST).

# C10 device acceptance
- [ ] Body Studio: choose Wave or Overhead reach. Workspace → Send to ClothLab. ClothLab → Use latest Body Studio character → fitted T-shirt → Run drape. Confirm pose-aware fit, sleeve tracks arm, inspect front/side, check welded result and export NOM.
- [ ] Choose Seated in Body Studio, send to ClothLab, choose Pleated skirt and Run drape. Confirm dress follows seated legs and waist, inspect clearance, try Extra settle and Pencil grab if all seams closed. Difficult folded poses can still need review.
- [ ] Neutral GNM → fitted shirt → existing C8/C9 controls, pattern edits, material, replay, native export remain unchanged.

# C9 / S4 device acceptance
- [ ] ClothLab → Pattern → Design your own pattern: Customize copy or New blank; select placement; add rectangle, draw points or symmetric half; mirror/copy second panel, tap edges, Sew pair. In 2D Pattern enable Symmetry and Link lengths, drag a matched point or set exact mm. Check both seam lengths and any intended ease, then Undo; Match opposite explicitly equalizes. Save/Open .muslin, Run drape and export; standing Fine first.
- [ ] Skin Studio → select Body or Head → Transfer from MakeHuman → Use genuine CC0 donor example, confirm exact donor UV layout → Transfer → Review → Preview on model → Apply/Cancel. Inspect actual model and export NOM; optional scalar roughness, flat or compatible target normal. 4K donor results in 2K baked GNM maps; same-atlas GNM custom imports can still be 4K.
- [ ] Skin Studio Inspect maps → UV overlay, Save Body/Head UV guide PNG; open transparent texture file in painting app. Turn off overlay and re-export original maps/native to prove no change. Repeat for 4K Vitruvian if desired.

# S3 / C8 device acceptance
- [x] 2 Jan 11:40 AEST: S2.2 texture repair PASS.
- [ ] ClothLab C8: Fitted T-shirt → Fine → Run drape. Inspect underarms and sleeves, verify no hanging flaps, seam closure and actual viewport not just counters. Try jersey, cuff size +5% and Extra settle; check Pencil grab/export. Draft/coarse and non-neutral cases still beta.
- [ ] ClothLab Material maps: after drape, import a BoxLab baked material ZIP; inspect supported channels and review, Apply then export NOM/GLB. Cancel/reset must preserve/recover previous fabric.
- [ ] Skin Studio S3: import/reopen a same-atlas Skin Studio ZIP or local matching PNG maps; select roughness paint, paint a small patch, Undo/Redo. Save editable material ZIP then reopen and continue adjusting both channels. Native NOM and baked ZIP. Original preset restore; wrong atlas refusal. Try 2K first then Vitruvian 4K if desired.

# S2.2 / C7 device acceptance
- [x] 2 Jan 11:22 AEST: S2.1 repairs PASS; C5/C6 Grab cloth beta PASS. iPad screenshot reports 61 local particles, 4.8 ms/step, 10 closed/0 open seams but visible sleeve fold. Preserve accepted paint/exports/grab.
- [ ] Vitruvian Body and Head: inspect actual nose wings, lip border and ear closeups. Colour should transition more naturally with lip/nostril pigment preserved, no changes to existing normal/roughness/height maps. Previous paint files from S2.0 or S2.1 should reopen on matching corrected atlas, with source migration notice.
- [ ] Fine neutral T-shirt: weld, zoom into both shoulders from three-quarter and side, compare actual sleeve-to-body transition rather than seam counter. Orbit, turn wire on/off, grab + release and export with fabric; verify independently editable mesh and matching UVs. Strong pose/fabric and device-dependent limits still apply.

# S2.1 / C5/C6 iPad acceptance
- [ ] Vitruvian Body and Head: zoom to same side jaw/ear, inner thighs and knees as the S2.0 reports. Check normal 100%, Relief and grazing light. Side jaw boundary should be substantially improved; extreme-close thigh transfer traces may remain. Original geometry and 4K maps unchanged in resolution. Existing S2 saved paint layer opens on matching corrected atlas, with migration notice; colour tint, stroke Undo/Redo and baked native/ZIP still work.
- [ ] ClothLab Fine T-shirt: Run drape, Weld safely matched seams, check 10/10 closed neutral (shoulder cosmetic folds may remain); uncheck to restore original raw. Inspect other bodies and previous garments; conservative finish/refusal protects unsafe seams.
- [ ] Finish & export → Grab cloth beta (automatically enables safely welded finish if all seams closed). Pencil/mouse pull a small crease, finger orbit; try 10–20 cm radius, release to settle, Hold pulled point option, Undo/Reset/Cancel; then export edited NOM with fabric maps. Verify visible clipping and responsiveness on iPad. Only bounded local editing/static body collision is claimed.
- [x] S2.0 tint, paint and baked maps; C3/C4 iPad PASS, 11:05 AEST. New fixes pending device acceptance.

# New artist workspaces · S2 and C3/C4
- [x] Skin Studio S1.0 and NOM export, ClothLab C1/C2 initial iPad PASS (Cris, 2 Jan 10:23 AEST).
- [ ] Skin Studio: choose Vitruvian HD on Body then Head, Face/Hand/Side, compare normal relief at 0%, 100%, and higher under grazing light; return to colour; inspect skin, lip/eye and hand registration. Original shape unaffected.
- [x] **S2.0 tint, paint and baked maps PASS (Cris 2 Jan 11:05 AEST).** Preserve. Skin colour & paint: change Tint strength, paint cheek using Pencil, orbit with finger, adjust brush/layer opacity, Undo/Redo, Save layer, Clear and Open same skin layer. Switch eyes without losing paint. Switching skin/body-head with edits warns rather than silently discards. Export actual textured NOM and texture ZIP; height is separate 16-bit reference (not applied displacement).
- [x] **C3/C4 PASS (Cris 2 Jan 11:05 AEST), with further seam accuracy requested.** ClothLab: choose Sleeveless top and Fine run drape. Enable optional Weld safely matched seams; inspect closure and explicit remaining open seam count. Try the original T-shirt/skirt too. Select a woven fabric preview or import compatible colour/normal/roughness maps. Export NOM/GLB and check textures, UVs and mesh in Nomad; revert to flat/unwelded if preferred.
- [ ] Original Body/Head, HairLab and BoxLab builds are unchanged. New S2/C3/C4 iPad acceptance pending.

# New artist workspaces · P64/P51.2
- [ ] Body Studio → choose physique and pose → Workspace → Send current GNM body to ClothLab. Open ClothLab and **Use latest Body Studio character**. Run T-shirt or skirt, orbit, change fabric, inspect clearance and try Fine drape. The current original Body project remains unchanged. On strong poses, report clipping or seam openings rather than accepting an unrealistic fit.
- [ ] In ClothLab open 2D Pattern, drag a panel point, change a seam, Undo, Save/Open pattern, run drape again. Export garment NOM to Files and open in Nomad; independent triangle geometry and UVs should be retained. First physical iPad/Nomad acceptance pending.
- [ ] Send current GNM body or current Head Studio preview to Skin Studio. Compare the two starter skins, inspect eyes, lips, hands, and front/back atlas attachment; check matching exported maps/mesh in Nomad. No changed source pose, topology or implicit overwrite.
- [ ] HairLab H53.2 grouped live Tube export **Cris PASS 1 Jan 20:47 AEST** (no changes in this release). BoxLab final 1518 remains frozen.

# H53.2 grouped Tube acceptance
- Export a multi-region style at 128 live Tubes; open in Nomad. Confirm Fringe/Sides/Crown/Back groups only where exported, expand/collapse, hide/select group and edit a single child Tube without validating it. Confirm no movement, no taper change, existing baked export and unchanged saved groom. H53.1 live Tube test PASS 1 Jan 19:33 AEST.

# H53 live Tube iPad acceptance
- HairLab Export → Fibres → Live Nomad Tubes beta: choose 128 for first test. Export through Files to Nomad; verify individually editable native Tubes, curve and radius controls, pointed ends and correct dimensions. Edit one path/control radius, verify other fibres unchanged and tip stays tapered. Try 512/1,024 only once the small file works; 2,048 cap is not a physical device capacity claim. Existing baked NOM/GLB remains high-density option. Preserve hairstyle Save/Open.

# HairLab H52.0 · reusable Make-a-Style recipes
- [ ] Guides → Make → Start a combination. Try Paris bob, Undercut quiff, Long curtains, Coiled top, Asymmetric sweep and Sleek ponytail. Preview, select a zone, refine sliders, Apply.
- [ ] Edit last applied recipe; original sliders and zone choices remain. After manual grooming re-edit and Cancel to keep those edits. Apply a revised recipe, then Undo to restore the groom and prior recipe.
- [ ] Save .posehair, reopen and confirm guide edits persist and last recipe can still be edited. Optionally save in My hairstyles. Prepare offline HairLab H52.0, reopen offline and try a saved recipe. iPad acceptance pending.

# HairLab H51.0 · Make-a-Style acceptance (Cris iPad PASS 31 Dec 12:34 AEST)
- [ ] Guides → Make → Compose hairstyle. Pick a fringe, crown, different left/right sides and back. Preview live; drag length, volume and extra curl, change blend, orbit. Try Shaved on one side, Copy to other side.
- [ ] Cancel preserves original hairstyle. Apply makes real editable guides; Undo/Redo restores the pre/post composition. Groom, Save/Open and export native NOM normally.
- [ ] Optional Prepare offline HairLab; once Prepared H51.0, reopen in airplane mode and compose/export. No AI or subscription.

# PoseLab P63.0 · artist starter poses
- [ ] Body Studio → Pose → Browse starter poses: 36 visual presets, search Cross-legged / Kneeling / Yoga; select and Apply or Blend. Check chair crossed legs, meditation and tree balance. Undo/Redo, edit individual joints, and confirm shape/expression remain unchanged. Optional prepare P63 offline.

# PoseLab P62.0 · final performance and artist acceptance (iPad / Nomad)
- [ ] Repeat the same four-view reference fit as P61 (10.017s from the supplied report) with the same pose, focus and camera settings. Workspace → Device performance collection, Save performance report. Compare the fit preview and coverage. Fit output must remain unchanged at identical starting parameters; timing varies with cache and device state.
- [ ] Choose a real turnaround or artist sculpt, calibrate and fit. Check 3D preview strength, apply, pose, expressive head attachment and HairLab hairstyle transfer. Save and reopen the complete character. Cancel/Undo/Redo must restore the prior state.
- [ ] Export editable NOM. In Nomad check topology/UVs, PHYSIQUE and BODY POSE, HEAD FIT/EXPRESSION and HAIR POSE for compatible separate objects when requested. Test original-to-posed endpoints, texture maps and current open/share handoff.
- [ ] Prepare offline P62.0; open and fit from the sealed copy in airplane mode. Optional existing Level 3 sculpt round trip, not Level 4. Report only genuine defects. Physical acceptance pending; then freeze and return to BoxLab.

# PoseLab P61.0 · final artist workflow and device performance
- [ ] On iPad Body Studio → Workspace → Device performance → Measure viewport with normal GNM. Wait a few seconds, reopen Workspace. Confirm real FPS/95th percentile and startup; Cancel should leave character unchanged. Keep collection switched on.
- [ ] Shape/pose a character, Match Physique using two real reference views or sample (include confidence bands/pose reference if needed), apply/Undo/Redo, save and open, prepare and export NOM. In Workspace inspect timings and Save performance report; share the JSON with Boxie. No source photos, model or name in report.
- [ ] Optional existing Level 3 sculpt: bring back a Nomad subdivided compatible sculpt, pose lightweight preview and prepare full-detail NOM. Measure viewport and test export layer on Nomad; save performance report. Don't intentionally test Level 4.
- [ ] Verify integrated Body/Head/Hair assembly with native layers, project reopening and current HairLab handoff. Test Prepare offline, airplane mode launch of P61.0, local profile/fit and NOM/GLB. Compare steady iPad experience before optimization.
- Physical acceptance pending; P61 focuses on measurement/quality, then repair actual issues before returning to BoxLab.

# HairLab H50.0 · H46–H50 Artist Finish acceptance — PASS 29 Dec 21:43 AEST
- [ ] **Gravity:** draw a few long, wide locks. Guides → Gravity → Head collision + Precision drape (card width), Settle. Compare Off/On on the same source via Undo. Inspect head penetration from several angles; sampled width-aware improvement, not perfect collision elimination or live simulation. Max 64 guides, separate bundle-spacing, root and optional tip pinned.
- [ ] **Multiple guides:** Guides → Start → Select multiple guides. Pencil Add/Remove, Add layer, Isolate/Show all. Select and Edit (soft falloff optional), Comb/Smooth/Trim or length on marked set. Unmarked unchanged, roots pinned, full visible-layer export unchanged by isolation, Done restores original controls. Check Undo and symmetry.
- [ ] **Transfer:** Guides → Library → Transfer current hairstyle, Match anatomical landmarks before target load. Mark five source/target points in framed views, Update preview; check refusal until complete. Inspect direction/roots, Apply or Cancel; undo/redo and v3 save/reopen. H42 alignment still works with option off.
- [ ] **Finish appearance:** Render → Fibres → Artist finish 0–100%; turn card core off to inspect fibres, rotate lighting and examine sheen/root coverage. Zero restores existing rendering. Save/reopen, export native card/fibre and GLB; this slider changes preview, not intrinsic colour/geometry or fibre density.
- [ ] **Full artist workflow:** begin blank, Pencil draw a few guides, settle, Hair → Fill the region. Render → Finish reviews geometry count and hidden layers, Review entire hairstyle, My hairstyles / Save portable project. Open saved groom, export textured NOM and send visible GNM hair to Body. Open Body Studio (new tab), Shape → HairLab/attach → Use latest hairstyle; turn head and export combined NOM. In Nomad verify separate hair UV/cutout and HAIR POSE slider. Own head/export separately; static Sisir separate. Test portrait and normal H45 native/GLB.
- Cris confirmed H50 PASS and HairLab DONE. Body P60.4 and Head P51.1 unchanged.

# HairLab H45.0 · H41–H45 artist bundle acceptance — PASS 29 Dec 20:32 AEST
- [ ] Cards → Sisir: Load interchange sample, or open a supported published .sirbake CARD file, raw or smooth; match referenced local colour and mask PNG/JPEG, inspect visible layers and Frame. Export native textured NOM, GLB, and OBJ geometry; no unproven editable guide reconstruction. Original .posehair and guides are untouched. Clear the static temporary cards before Body handoff.
- [ ] Guides → Library → Transfer current hairstyle: load a different upright isolated head, choose cm height/quarter-turn and adjust XYZ scalp registration, Update preview. Check Front/Side. Cancel exactly retains original; Apply transfers all valid guides and retains widths/lengths/materials/UV/stacks. Source masks clear on Apply; Undo restores original head/masks. Save/open target v3; return to GNM via same transfer. Refuse inappropriate source/target. This is guarded nearest-surface alignment, not guaranteed likeness.
- [ ] On compatible GNM, Cards → Cards: give Crown and Back different custom tints/roughness/cutoff and custom atlas rectangle; Cards → Bake → Send to Body. In Body P60.4 Shape → HairLab/attach → Use latest hairstyle. Inspect posed head, export combined NOM and separate hair-only GLB. Nomad must show real separate editable hair layers with HAIR POSE and texture/UV; combined Body+hair GLB remains unavailable. Own sculpt reference and static baked cards cannot attach.
- [ ] Guides → Library → My hairstyles: name and save a groom, rename, switch to another hairstyle, open saved exact original head and groom. Refresh, repeat with custom head and stack. Save individual file and backup all, re-import duplicates under new names without overwriting, explicitly delete one saved item (current model unchanged). Keep Files backup since device storage may clear.
- [ ] Cards → Cards: assign identical rectangles to a layer and a separate non-overlapping rectangle to another (or compatible unused atlas band). Cards → Texture: Bake colour + detail maps, inspect the actual result and save six-map ZIP; native NOM/GLB must retain current UVs/colour/cutout. Shift rectangle to intersect another occupied region; stale ZIP disables, conflicting bake refuses without replacing previous atlas. Undo/refine, rebake. Up to 64 assigned regions; different overlapping regions need separate space.
- [ ] H40 live contacts, own-head native companion, optional Auto detail; H37 guide symmetry, Gaps, card style; H30 coloured fibre export; Body prior pose, NOM, offline and saved project. Physical acceptance pending.

# HairLab H40.0 · H38–H40 artist bundle acceptance — PASS 29 Dec 19:14 AEST
- [ ] Guides → Gravity: select a small group or a pair of crossing guides; switch on Head collision and Detailed segment contact, Separate guide bundles and spacing. Start live gravity, try Pencil grab, pause/resume and Apply/Cancel. Check pinned roots and Undo/Redo. Off retains simple original live gravity. Bounded centreline contacts, not all fibres, and max 24 guides / 360 controls.
- [ ] Guides → Library → Head: import an isolated head OBJ, GLB or editable NOM. Choose appropriate height in cm, rotate X/Y/Z by 90° and check front/side before adding guides. Draw/Paint/Fill/Gaps on actual scalp; verify no GNM anatomical facial presets/Body send. Save/reopen .posehair; export aligned head OBJ/NOM and separate hair NOM/GLB, import together in Nomad (geometry-only head companion). Return to neutral GNM. Original head/groom transfer is not automatic in H40; save before switching. Orientation/height locked when guides exist.
- [ ] Render → Fibres: select quality, enable Auto viewport detail, pinch far out and zoom back in. Check active drawn fibre count, unchanged renderer and max selected quality. Turn Auto Off for full-detail; use Measure viewport speed at identical view/quality with Auto Off/On. Save/existing fibre bake and textured card export stay independent of Auto. No change to 16k export capacity.
- [ ] Prior H37 symmetry, Gaps, material and UV; H30 fibre and six-map ZIP; original compact workflow. Physical acceptance pending.

# HairLab H37.0 · H35–H37 artist bundle acceptance — PASS 29 Dec 18:44 AEST
- [ ] Symmetry: On, plant off-centre guide in front view, Edit nodes and drag free point. Both paired guides respond, roots fixed. Try multi-soft, comb/smooth/trim, selected length and root replant; Undo and cancel. Off edits only one side. Already asymmetric, hidden, ambiguous or unmatched roots are not auto-paired.
- [ ] Hair → Gaps: load a short style, choose Crown/other scalp region. Inspect gaps, adjust radius 4–14mm and maximum guide count, Repair gaps. Look for more teal root-supported areas, fresh local guides and retained existing shape. Test custom painted density, deliberate low-density parting, symmetry, Undo and restore original fibre preview. Root-support percentage is not hair-opacity coverage.
- [ ] Cards → Cards → Card layer material: choose a visible layer, set its tint, roughness and cutoff; compare another layer and Reset/inherit. View cards (or fibre card core); H31 individual fibres retain independent palette. Export textured NOM and GLB, examine separate objects/materials and cutouts. No local override retains original single-mesh native export.
- [ ] Cards → Cards → Custom atlas region: drag an arbitrary box over actual atlas, refine numeric pixel edges; Apply to selected/new, active layer or all visible. Use an existing four-band tile/reset to return to default. Save/reopen, Undo, hidden layers unaffected. Export textured NOM/GLB for UV proof. Custom UVs not accepted by existing four-band detail/atlas bake; reset regions first or export existing texture.
- [ ] Combine symmetric editing, ordered modifiers, area gap repair and custom card look/UV. Native export separate from Body attachment: shared-card Body handoff refuses unsupported customised card metadata rather than dropping it. Save the .posehair before resetting. H30 fibre export/texture ZIP and original H34 workflow remain protected.

# HairLab H34.1 · persistent symmetry — PASS 29 Dec 17:41 AEST
- [ ] In Guides, Hair, Cards and Render, find Symmetry: Off in the bottom viewport toolbar. Turn On, plant an off-centre guide and check two guides; Undo removes both. Turn Off and plant one only. Scalp masks and region fill use the same switch. It is disabled during active transactional previews. Existing guide edit/comb is not automatically mirrored.

# HairLab H34.0 · H31–H34 artist bundle acceptance — all PASS 29 Dec 17:41 AEST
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
