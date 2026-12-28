# HairLab H9.0 iPad acceptance
- [ ] Hairstyle → Starter gallery: six real rendered thumbnails. Try Side-part sweep, Centre-part lob, Long layered waves, Slicked-back taper, Tousled curly crop and Gathered ponytail. These are new editable guide sets with tailored strand presets; original Short crop/Bob/Side sweep remain. Loading indicator, Undo/Redo between presets. Note cut silhouettes and natural hairline/parting; no collision guarantee.
- [ ] Select long layered waves and ponytail; Frame fits entire style, Front/Side/Back/3/4 preserve whole-style framing. Tap Render for dense fibre preview; orbit, then Draw/Edit/Comb and save/reopen. Show/hide groups and choose another palette.
- [ ] Export textured NOM; send compatible editable style to Body Studio and rotate head. H8 render controls remain view-only. H9 device acceptance pending.

# HairLab H8.0 iPad test
H7.0 passed 21:37 AEST.
- [ ] Select Bob or Side sweep; tap Render in top viewport controls. Studio opens fibre settings; compare Render OFF to ON. Orbit with finger; tap Render again or a grooming tool to return to normal editing. No card changes in Render; UI hides editing overlays.
- [ ] Studio → Fibre render: compare Draft/Studio/Fine, diameter, gloss, soft light and root coverage. Card volume ON gives dense underlying textured coverage; OFF pure fibres. Enable/disable fibre shadows, change Studio light angle, background, key/fill/rim. Shadows from actual depth pass appear on head/other fibres; not physically exact scattering. Fine is higher memory; if iPad feels heavy choose Draft.
- [ ] Save render PNG and .posehair; reopen same original guide and render settings. Export native textured NOM before and after enabling Render: should remain byte-identical geometry/material; bake H7 remains separate. Test portrait and Pencil Draw exit. H8 acceptance pending.

# HairLab H7.0 iPad test (H5–H7 bundle)
H4.1 HairLab iPad PASS 21:08 AEST.
- [ ] Choose Bob or Side sweep. Gravity & groom → All visible → drag Gravity across zero from downward to anti-gravity, then change Stiffness, Root lift and both Comb sliders. Orbit with finger. Cancel restores old shape; Apply shape commits in one Undo/Redo. Try Selected card/Active group, hidden groups unaffected. Static styling, not collision simulation.
- [ ] Strands toolbar or Strands & bake → preview Individual strands, Cards + strands, Cards. Adjust hairs per guide/clump/length/curl/flyaways/spread/reseed, orbit and use Pencil Draw/Edit/Comb to change actual guides. Try an intense style; max 4096 preview fibres; wire mode pauses strands. Save/reopen .posehair preserves settings, original guides and preview mode. Inspect Studio angle/lighting and clean PNG.
- [ ] Bake groom to editable cards → width scale, root/shape, Undo returns original. Export textured NOM/GLB preserves existing atlas/masks, not exact per-flyaway texture rasterization. Send hairstyle to Body Studio and pose head; existing compatible GNM attachment uses baked editable cards.
- [ ] Preview solid sculpt locks → width scale, orbit, Export → NOM · solid sculpt locks; in Nomad inspect opaque closed quad geometry and sculpt/remesh as desired. Existing cards/guide project still available. OBJ and GLB locks also; separate watertight locks may overlap, not union/remeshed.
- [ ] Finger rotates in every mode, Pencil starts draws on scalp and rotates clear background, no mode change. Two-finger pan/pinch, two/three-finger history. H7 device acceptance pending.

# HairLab H4.1 iPad acceptance
H4.0 HairLab PASS 19:35 AEST.
- [ ] Keep Draw active. One finger starting on scalp or background rotates only; no card created. Pencil starting on scalp draws, then continues beyond silhouette instead of rotating. Pencil starting well outside head rotates, even crossing onto head. Try starting just inside the scalp edge.
- [ ] Select/Edit/Comb/Smooth: one finger rotates without changing selection or grooming; Pencil operates on target and rotates on clear background. Two fingers pan/pinch; quick two/three-finger taps undo/redo. Finger resting while drawing with Pencil should not seize the tool; cancel/interrupt and resume.
- [ ] Mouse still works for desktop grooming; wheel zooms. View button remains optional. Export and Studio look unchanged.

# HairLab H4.0 / Body P60.2 iPad acceptance
- [ ] HairLab Studio ON, Texture ON, Wire OFF. Compare Studio toggle with original grooming preview, light angle/elevation/key/fill/rim and background, orbit and Save render PNG. Export dialog shows RGBA and actual native cutoff previews.
- [ ] Export → NOM · textured quad cards, open in Nomad. Material → color and opacity slots should contain two embedded PNGs; inspect Lit shading and actual hair tips/alpha. Geometry-only NOM remains separate. Textured GLB also unchanged. Native opacity map is a cutoff mask with blending; filtering may differ from GLB MASK.
- [ ] HairLab → Send hairstyle to Body Studio. Body → Shape → HairLab / attach → Use latest hairstyle. Choose head and rotate with gizmo/slider, move root, fit/pose, hair follows scalp; Remove hair and Undo/Redo. Save and reopen full .poselab project, source and pose retained. Can open .posehair directly instead of local handoff.
- [ ] In HairLab load fitted Head Studio result and Send hairstyle. Body requires matching source; Use source fitted head if needed explicitly imports the matching fitted identity while preserving body pose. Test head placement/expression and hair follow. Own/multires requires returning to GNM; incompatible source refuses.
- [ ] Body Export → NOM · character + hair, separate hair material and HAIR POSE layer. In Nomad view POSE/BODY POSE and HAIR POSE together; fitted head separate/unified options retain previous expression layers. Hair layer 0 restores unposed hair at current fitted physique. Hair-only posed textured NOM/GLB from HairLab / attach. Combined OBJ/GLB disabled rather than dropping hair. Verify texture slots and appearance physically.

# HairLab H3.0 iPad acceptance
Cris confirmed PASS 28 Dec 18:58 AEST and requested native NOM texture maps.
- [ ] Open H3.0; default Short crop textured. Appearance → choose Copper, Black, Blonde, Silver etc.; try density, variation, highlights, cutoff, roughness, New strand variation. Orbit and inspect wispy edges. Texture button switches to original opaque cards, Wire reveals real quad layout.
- [ ] Draw/select a card and choose Dense / Flowing / Wispy / Feathered / Auto tile. Geometry and existing grooming unchanged; undo/redo tile and look, save/reopen .posehair. Open old H2 project; it remains solid until Texture ON.
- [ ] Export textured GLB; open in Nomad and inspect Lit mode and material opacity. If alpha is missing enable color texture alpha or assign supplied grayscale opacity PNG in the opacity slot. Hair geometry only, head pose attachment comes H4. Separate PNG atlas and opacity mask; OBJ/NOM retain editable quads and atlas UVs (toggle off for original per-card UV), no embedded material. H3 glTF material verified in actual Blender; physical Nomad import not confirmed.
- [ ] Import a transparent PNG with four equal columns (roots at top) → Appearance, confirm custom atlas and exact portable project reopening; reject fully opaque PNG without altering previous look. Return to procedural atlas.

# HairLab H2.0 iPad acceptance
Cris confirmed PASS 28 Dec 18:24 AEST.
- [ ] Open HairLab via Body Studio → Workspace or Head Studio header. Initial Short crop on original GNM; try Bob/Side sweep, orbit, Side and Wire (true quad edges), hide/show groups.
- [ ] Clear hair, choose Crown or Fringe then Draw. Draw a stroke starting on the scalp, outwards in the viewport. Select card, change width/tip/twist/segments/cross curve; Edit to drag a guide node in screen space, root slides on actual head. Draw symmetry creates opposite guide. Undo/Redo and interrupted touch cancellation.
- [ ] With selected card duplicate/mirror, adjust spread count/radius and Distribute on scalp. Select card/assign group; hide/show. Comb on active group (radius/strength), Smooth; root anchored. Two-finger pan/pinch and portrait panel.
- [ ] Head → Latest fitted head after Head Studio Send fitted head to Body, or Open .poseheadmesh; changing head asks confirmation/clears previous cards. Try a starter on fitted head. Save .posehair; Open restores all guides, groups and exact head. Export visible hair OBJ/NOM/GLB; Nomad import quad geometry with UVs. H2 untextured only, no auto body attachment yet.

# P54–P60.0 integrated device acceptance
One test round, P53 iPad PASS retained; browser results alone are not device PASS.
- [ ] P54 Shape → Match physique from photos → Open references and choose provided PoseLab - P54 Guide Calibration.poserefs. Side → Calibrate this view: crown 5%, sole 5%, centre +6%, confidence override 10/10%. Drag cyan line, reset, compare fit; save/reopen. Front settings should not change. Try own clear references with correct barefoot height and individual calibration.
- [ ] P55 Try local sculpt sample. Refine local body sculpt ON, select Chest only, fit; apply then inspect chest/other local fields and undo. Repeat arms/legs. Ordinary global fit still happens before selected local refinement.
- [ ] P56 Preview fitted physique in 3D: 0% original, 100% full fit; freely orbit, intermediate slider, cancel returns to same reference dialog, apply partial once and Undo/Redo. Save/open and export PHYSIQUE + BODY POSE. Unpin ankles before preview to preserve exact pose.
- [ ] P57/58 Pose → Wave or Stride, Shape → Match physique in current pose · beta. Try sample, edit anatomical markers, fit, inspect actual overlays, apply without changing pose; undo. Try different-pose sample and optional estimate with complete paired marks; inferred reference pose stays separate from character pose. Wrong pose or occluded/contradictory marks should refuse, not invent depth.
- [ ] P59 Head Studio fitted head → Send to Body, attach. Detail → attached face direct zones or expression gallery; adjust face and body independently. Keep photo expression control and exact neck seam. Enable separate HEAD FIT in head attachment settings and native editable layers; in Nomad inspect HEAD FIT / BODY POSE / EXPRESSION / FACE DETAIL and PHYSIQUE as available. Undo/redo and project reopen unified and separate-head assemblies; indexed artist layers retain ownership.
- [ ] P60 Character → Own → Import provided PoseLab - P60 Asymmetric Wave.obj. Auto fit pose + limb lengths · Beta; review guide, then Bind, select A Pose/another pose, export NOM with editable BODY POSE. Undo first fit, redo. Own original and UVs unchanged. Use manual corrections/regular Auto fit if unsupported. No unrestricted nonhumanoid or very dense adaptive fit.

# P53.0 device acceptance — accessory-aware Match Physique and comparison
Cris confirmed P53.0 iPad PASS 28 Dec at 17:09 AEST.
- [ ] Shape → Match physique from photos · beta → Try accessory sample. Body priority turns ON. Drag Hair / headwear and Shoes / feet sliders; amber regions preview live over source. Fit; inspect weighted and full outline residuals and Apply. Turn priority OFF and fit again to compare. Regular samples leave it OFF. Your artwork and original photo masks are never changed.
- [ ] Review full silhouette → Photo + model outline; adjust visibility, select Side, Large fitted view. Toggle back to Coverage maps; full overlap metrics remain visible and body-priority coverage separate.
- [ ] Use own textured front/side turnaround, set actual height, correct mask and select side direction. Enable Body priority and adjust bands to reduce distracting hair/boot widths; full figure and height registration remain necessary. If coverage is poor, the app retains current character. Optional P52 local refinement still requires full-mask proof.
- [ ] Save references, reopen and confirm bands/masks/settings retained. Apply shape to a pre-posed body, confirm pose and expression unchanged, Undo restores. Test offline if available. P52 Nomad multires/artist workflows unchanged.

# P52.0 device acceptance — Nomad sculpt round-trip and photo refinement
Cris confirmed P52.0 iPad PASS 28 Dec at 15:49 AEST.
- [ ] Character → High-resolution GNM sculpt → Export recoverable GNM sculpt base · NOM. Open in Nomad. Follow expandable step-by-step guidance. Keep topology, leave hidden INDEX 0%, save a tagged Level 1 companion before continuing to L3, sculpt on new layers, save intact Multiresolution NOM.
- [ ] Choose previously failing L3 sculpt first. Preflight shows actual 2,368,763 vertices and whether INDEX is present. Verify and bind without companion if original coarse UV/topology survives; if refused, choose matching tagged Level 1 source. No geometry guesses. Invalid companion can be cleared. Original scene preserved if proof fails.
- [ ] Wave or crouch; full-resolution NOM back to Nomad, BODY POSE at 0 restores detail, 100 poses; original UV and sculpt layers retained. Save/reopen .poselab. Keep original Nomad Multiresolution file: exported pose is single dense level. Repeat from Stylised local GNM; Return to GNM restores previous local shape. Level 4 remains unavailable.

- [ ] Shape → Match physique from photos → Try local sculpt sample → Fit physique. Compare local improvement and Review full silhouette. Apply fitted physique enters Stylised with isolated local fields; pose and expression retained. Adjust local chest/waist/hips manually; test Undo/Redo, save and reopen project, Nomad PHYSIQUE and BODY POSE layers.
- [ ] Try your own clear A/T or calibrated standing front/side turnaround; enable Refine with local body sculpt. Compare realistic result vs guarded local refinement; poor or inconsistent references retain the realistic fit. Reopen Match Physique from local result, cancel (unchanged), or apply a new normal fit and Undo (old local shape restored). Existing sample toggles local refinement OFF; attached head stays on normal fit.

# P51.0 device acceptance — local shape and direct hover/drag
Cris confirmed iPad PASS 28 Dec at 12:34 AEST.
- [ ] Fresh standard GNM/previous accepted shape → Shape → Stylised ON. Chest width/projection direct touch/slider changes only the feathered chest region, visibly inspect unchanged waist and hips, then edit hips and narrow waist. Try local arm, leg and face measurements separately. Modest local fields, not unbounded; unsafe combinations stop at last valid shape. Raw advanced PCA and skeletal controls remain genuine global/rig controls.
- [ ] Reset local sculpt only then Undo; Normalize & remove local edits then Undo. Save/open local v4 project and native NOM with PHYSIQUE/BODY POSE, in Nomad verify original quad/UV and independent pose layer. Freepose grounded crouch on locally shaped GNM; existing P49 mode remains.
- [ ] Enable direct mode in each of Body measurements, Skeletal proportions, Facial measurements, advanced Body morphs, skeletal PCA, Face identity, Hand identity, Expression modes. Hover or touch model without preliminary slider selection; actual influence lights, drag horizontally. Auto region pick defaults ON for overlapping PCA groups: pick regions automatically, use mode selector/Auto OFF for a specific overlapping coefficient. No shape changes just by hovering; one drag at a time, exactly one Undo for a drag, cancellation reverts. Done and group changes hide old highlight. Existing semantic facial posing and HeadStudio photo expression controls remain.

# P50.0 device acceptance — Independent Stylised measurements (FAILED)
Cris reported 28 Dec 12:07 AEST that visible surface elements remained linked and exaggerated edits degraded control. Do not treat measurement equality as a surface-isolation test.
- [ ] Shape → Stylised ON → Body measurements: adjust chest width/projection while watching waist and hip dimensions; then increase hips and narrow waist. Other 15 named measurement readouts remain fixed during each edit. Use both standard sliders and direct touch colour zones; some extremes stop with an independent measurement limit notice rather than shifting other dimensions.
- [ ] Try upper arm/forearm/thigh/calf thickness and face dimensions (cheek/jaw/nose/mouth/face height); inspect the actual model. Extreme surfaces may move between landmarks or distort. Raw advanced PCA remains global, and skeletal shoulder/hip widths change associated body outlines.
- [ ] Undo/Redo, save/reopen, layered NOM export actual same quad mesh and UVs. Normal mode remains the existing GNM editing behavior. P49 Feet on ground still works with Stylised model.

# P49.0 device acceptance — Freepose ground contact
- [ ] Pose → A Pose → FREEPOSE → Feet on ground. Lowest sole meets the plane. With both manual ankle pins Free, pull pelvis down to crouch; feet stay planted. Pull knee, drag foot sideways along ground, lift it and bring it down; no sole penetration. Root Y slider follows contact.
- [ ] Pin one ankle manually; ground mode must respect that pin. Extreme unreachable position holds last valid pose. Cancel/Undo/Redo and save/open preserve real pose. Toggle OFF for unrestricted movement, leave Freepose to reset the option; portrait button usable.
- [ ] Repeat on Stylised GNM. Imported Own meshes not supported by this new option; their existing IK/Freepose unchanged. No full-body collision or physics.

# P48.0 device acceptance — Stylised shape + Freepose
Cris confirmed iPad PASS 28 Dec 11:33 AEST.
- [ ] Shape → Stylised mode ON. See explicit warning. Drag coloured skeleton length/measure zones and advanced/body/face/hand sliders past normal limits; try extending limbs, soft/strong body and facial proportions. Geometry may look messy; impossible joint shapes refuse without mutation.
- [ ] Wide coefficient > normal, OFF refuses and offers Normalize to normal range (or reduce manually); Normalize plus Undo/Redo preserves exact prior values. Save/close/open a wide named project and reusable physique, export layered NOM and GLB. Normal project restores OFF. Existing normal sliders and 14/18/22 libraries unchanged.
- [ ] Wide character: Pose → lock feet, IK pull pelvis, Freepose drag knee/elbow/head. Identity remains wide, feet fixed and same bone lengths; touch interruption recovery and Undo/Redo. Normalise if you want Match Physique, Own or head attachment.

# P47.0 device acceptance — pelvis IK / Freepose
Cris confirmed iPad PASS 28 Dec 11:29 AEST.
- [ ] Pose → A Pose, lock both ankles, tap IK, pull pelvis node vertically down into crouch with Pencil/finger. Feet remain planted, joints bend; unreachable targets hold prior valid pose. Try axis gizmo. Pin/unpin one foot and repeat.
- [ ] Freepose button: drag highlighted knee while foot pinned, elbows, wrists, shoulders, head/neck/spine. Confirm independent motion, no stretching, limits hold on unreachable target. Return to normal IK/Rotate for symmetry; fingers/eyes still use FK.
- [ ] Single Undo/Redo per completed gesture, canceled touch reverts, two-finger pan/pinch and mode transitions do not stick. Save/open and native export current pose. Existing Own rig and standard controls preserved where applicable.
- [ ] P46 textured photo mask and sticky side direction unchanged. Stylised shape mode separate upcoming build.

# P46.0 consolidated iPad acceptance — textured turnarounds
- [ ] Shape → Match physique from photos → Sheet · Photos or Files. Crop the complete front and side views of the supplied character sheet with a little unobstructed gray background around each; exclude adjacent figures and text. Choose Background → Textured studio photo for each view. Inspect the overlay around hair, hands, leg gaps and boots; use Edit silhouette larger for remaining shadow/edge defects. No automatic inference of body underneath hair or clothing.
- [ ] Side reference direction stays at top while scrolling in both iPad orientations. Switch Auto, Facing right and Facing left (supplied profile is right-facing), fit in appropriate orientation. Save/reopen reference set, verify mode/direction and exact mask. Existing opaque and transparent modes continue to work as before.
- [ ] Existing P45 Randomise Character and P44 editable crop, match, reference review, pose-preserving Apply and Undo remain available.

# P45.0 device acceptance — Randomise Character
- [ ] Shape → Randomise character several times. Each click changes anatomy, proportions, facial/hand identity and expression while leaving current body pose and root untouched; no broken geometry. Inspect Face/Skeleton/measurement/advanced groups.
- [ ] Undo once restores entire preceding shape+expression, Redo restores random result; native Save/Open and NOM export retain random shape/pose and UVs. Active ankle pin gives unpin guidance without mutation; bound Own or attached head does not randomise.
- [ ] P44 editable crops and low-contrast masks remain unchanged; no regression to Match Physique.

# P44.0 consolidated iPad acceptance — Match Physique
- [ ] Shape → Match physique from photos → Sheet · Photos/Files. Draw, then drag the crop interior to move; resize all edges/corners. Resize a narrow side crop. Reset unassigned crop edit. Assign front/side, tap an assigned rectangle or choose its view and refine/reassign; other views stay unchanged. Apply only assigned edits. Cancel leaves previous references intact.
- [ ] Load softly shaded/low-contrast full-body photo with default Auto tolerance; inspect indicated mask and overlay, including crown/feet/limb gaps. Try explicit method/tolerance; return to Auto. Completely ambiguous photos may still refuse; manual correction remains available.
- [ ] Transparent PNG with actual enclosed background (e.g. hands on hips) retains hole; ordinary reference geometry unaffected. Save reference set, reopen and confirm exact editable masks and settings.
- [ ] Fit multi-view physique, review silhouette against photos, apply shape and preserve pose, undo. Head Studio shared crop and existing photo fit remain available. Test P43 workflow and viewport access.

# P43.0 consolidated iPad acceptance — artist workflow
- [ ] Landscape and portrait: four tabs Character / Shape / Pose / Export, compact right dock; Panel button hides and restores dock. Character name, rig status and subdivision level visible. Freely switch stages without resetting shape or pose.
- [ ] Character: choose GNM physique, try Own import and fit/bind only when needed; locate High-resolution GNM Levels 1–3. Open a previously saved Level 3 project and confirm full detail status and original Nomad export.
- [ ] Shape: try different new physique cards (Powerful, Soft Curvy, Long Legged etc.); select Body, Skeleton, Face, Hands; check direct drag, advanced sliders in expandable groups, Done, Undo/Redo. Find photo physique match and Head Studio/attach.
- [ ] Pose: browse 18 starter poses, select and Apply/Blend; new pose retains physique. Try Body/Hands/Face/Skeleton focus, FK/IK, Photo pose, Capture, 22 facial expressions, intensity and manual adjustments. Leave an active edit and confirm no stuck interaction.
- [ ] Export: inline single-owner export, original toolbar shortcut, NOM/share, editable layers and UV options, file save/open. In Nomad verify pose-layer endpoints; existing high-res source topology and sculpt layers remain intact.
- [ ] Head Studio: try new expressions and Return to photo / neutral; preserve identity and previous matched result. Actual device acceptance pending.

# P1 device acceptance — iPad Safari / Nomad
Cris passed P1 as a milestone on 25 Dec 09:17 AEST; individual subchecks not separately confirmed. Retain these gates.
- [ ] Open Studio, authentic character appears with 37,105 vertices / 37,000 quads; no load errors.
- [ ] Landscape and portrait: one-finger orbit, two-finger pan, pinch zoom, front/side/frame; no viewport jumps.
- [ ] Toggle grid, quad wire and skeleton; verify studio lights and clear silhouette.
- [ ] Tap joint/select from list; Rotate shows local FK rings; rotate shoulder, elbow, head and finger, confirm deformation and correct sides.
- [ ] Select each wrist and ankle, tap IK, drag target along each axis; limb lengths stay stable, unreachable target clamps. Check bend direction.
- [ ] A/T/Wave/Stride presets; root translation; reset joint and reset pose.
- [ ] Shape: shoulder width, spine/limb length, body PCA; skeleton follows proportions; reset shape. Detail: face/hand and expression sliders.
- [ ] Undo/Redo for slider drag, FK/IK drag, preset, reset and project load; no extra or missing step.
- [ ] Save .poselab to Files, modify character, reopen; exact character state restored. Reject invalid file without changing pose.
- [ ] Export OBJ and import into Nomad; full editable canonical quad count, UVs, posed shape. Export NOM, open in Nomad; no invalid affine transform or exploded vertices. Open in Nomad via share sheet or Files fallback.
- [ ] Repeated edits and exports, touch responsiveness, no Safari reload or WebGL context loss. 


# P2 device acceptance — iPad Safari / Nomad
- [ ] Open Photo; choose a clear full-body reference (one person). Actual image landmarks appear with confidence count; initial download may take a moment. Blank image refuses; previous character remains.
- [ ] Choose a physique first; Match pose reproduces pose directions without changing physique or expressions. Orbit and inspect depth/occluded joints; manually refine in Pose as needed.
- [ ] Drag one elbow or knee landmark in the photo preview; green dot and adjusted count appear, Match pose again. Toggle reference overlay/opacity. Undo and Redo each match in one step.
- [ ] Reset to A Pose, pin Left and Right feet; move Root Y down slightly, observe knees bend while ankle positions hold. An unreachable move stays at last valid pose. Undo, unpin and try manual IK/FK.
- [ ] Save .poselab to Files and Open: posed character persists, photo/pins do not persist; export baked NOM and OBJ into Nomad. Confirm same canonical quads and no exploded mesh.
- [ ] Try portrait and landscape, repeat a second photo and no-person photo; no Safari restart/context loss. P1 controls remain working.

# P2.1 enlarged editor
- P2.0 user PASS 25 Dec 09:51 AEST; individual subchecks not separately confirmed.
- [ ] Photo → Edit photo larger. The full image and markers occupy most of the screen, correct aspect ratio. Test portrait and landscape. Drag with Pencil/finger; adjusted count updates. Tap Done; same marker corrections in small preview, no change to model until Match pose. Reopen; edits persist. Match pose, Undo and export still work.

# P3 device acceptance (one consolidated round)
- [ ] Open Capture; Body selected, Start camera and grant permission (or Choose video, e.g. a full-body clip). Stand where entire body is visible, move arms and legs. Check rig/mesh follows; scan rate displayed is measured, target is not guaranteed.
- [ ] Pause/scrub a video, adjust smoothing and Freeze pose / keep snapshot. Camera must stop. Undo restores exact previous pose, Redo restores frozen pose. Cancel capture restores to starting character; switch away ends capture.
- [ ] Hands only: show your palm and curl fingers, rotate wrist. Close framing gives best landmarks. Face only: Head view, look straight and relaxed, Calibrate neutral; smile, blink, turn head, test expression strength. Face motion is approximate, with 13 eye/lower-face PCA channels. No identity reconstruction, tongue capture or exact head depth.
- [ ] Enable Body + Face + Hands together if distance allows. Use lower target scan rate if needed. Occlusion holds prior pose; no jumps to invented landmarks. Permissions refusal leaves original pose.
- [ ] Export frozen NOM to Nomad; sculpt geometry retains original quads, UVs and physique. Save/Open .poselab retains character only. P1/P2 controls still available.

# P3.1 NOM handoff
- [ ] Export → Open in Nomad, inspect iPad app picker. If Nomad not offered, dismiss and tap Alternate share; if still absent, NOM · editable mesh and open from Downloads/Files. Both routes use exactly the same native bytes. Report which browser and which share attempt actually shows Nomad.

# P3.2 hand isolation and timer
- [ ] Capture → Hands ON → Left only (your left). Track curled left palm and operate Freeze with right; right wrist/fingers retain previous local articulation. Repeat Right only and Both. Other body movements occur only if Body enabled.
- [ ] Capture → Body → Start camera → select 10 sec timer and Start countdown. Step back, strike a pose, hold as countdown reaches zero. A fresh confident pose freezes; camera stops with large Captured notice, no second tap. Undo restores pre-session state and Redo the captured statue.
- [ ] Cancel countdown while active, verify camera still tracks. Re-arm; if requested landmark channels are absent, it waits up to five seconds then stays live without committing a stale pose. Cancel capture restores original. Leaving Capture while timed countdown pending cancels it.

# P4 device acceptance — Physique Studio
- P3.2 user PASS 25 Dec 10:42 AEST. Nomad direct chooser unresolved and explicitly parked; use native download / Files.
- [ ] Shape → Neutral, Masculine, Feminine, Lean, Athletic, Stocky. Inspect front and side; the actual mesh morphs and same pose / expression remains. Undo/Redo each start. These are editable starting silhouettes, not separate sex-specific anatomy.
- [ ] Body measurements: slide waist width, chest projection, hip width, arm/thigh thickness; live model changes and neutral landmark cm values update. Skeletal proportions include foot, palm, finger and thumb lengths. Advanced body/face/skeleton PCA are genuinely extra GNM modes. Extreme collapsed skeletal combination should hold previous valid shape.
- [ ] My physiques → name current shape → Save current, change preset, Apply saved. Export .posephysique to Files and Import it; only identity changes. Reload; local preset still available, not cloud backup. Open old .poselab (42/16) unchanged posed mesh; new save/open uses v2 96/43.
- [ ] Detail → Frame head (eye/mouth colours); manual Mouth opening change and Tongue forward/back. Colours are viewport-only. Manual eye pitch/yaw; in Capture → Face with Track gaze/eyes, look straight and Calibrate neutral, then look left/right/up/down and blink. Approximate gaze with occlusion hold; not exact gaze measurement or automatic tongue tracking.
- [ ] Frozen P3 countdown, photo editor, FK/IK and ankle pins remain; export coloured viewport as ordinary clean canonical NOM/OBJ, preserving actual new physique. Check physical iPad memory/startup and Nomad.

# P5 device acceptance — one round
- P4 PASS 25 Dec 11:22 AEST.
- [ ] Own → Try sample. Compare amber guide from Front/Side, optionally Estimate wrist targets, then Auto bind rig. Wait for Rig ready and inspect the actual mesh. Pose → Wave / Stride; rotate elbow, wrist or ankle using FK/IK. Hands/feet with different proportions may need guide refinements; alignment report measures distance only.
- [ ] Own → Inspect bone weights and select an arm bone. Restore source pose returns the unchanged original. Undo returns to posed; save .poselab and reopen to retain rig/pose exactly.
- [ ] Export → NOM editable mesh normally, and check POSE sculpt layer for layered export after a pose change. In Nomad via Files, seek layer 0%, 50%, 100%; source, halfway, posed respectively. Verify quad topology intact. OBJ available. No native phone picker guarantee.
- [ ] Import a different upright static humanoid OBJ, GLB or editable NOM v7. Adjust up axis/yaw/scale/offset, A/T and existing FK/IK/Shape before binding. Reject unsuitable/alignment-poor source; approximate bind explicit. Test Photo / body capture on bound mesh, then Save/Open; return to GNM unchanged. Textures, native layer/paint, existing animation and custom facial expression morphs not transferred.

# P5.1 device acceptance — UV atlas and head capture
- P5.0 user PASS 25 Dec 14:28 AEST.
- [ ] P5.2 default is Original GNM · retain UVs. Choose Single atlas · separated islands to test P5.1 packing. Preview UV layout shows separate 52 charts rather than stacked maps. Save UV guide PNG (2048). Export native NOM in Files, open in Nomad and inspect UVs; verify topology unchanged and paint/texture mapping remains fixed when using separately posed exports.
- [ ] Choose Original GNM · retain UVs and compare original UV preview/export. Existing maps need original layout or remapping. Return to Single atlas; export OBJ and NOM. Both use same chart packing. Own import still exports original UVs and optional POSE layer; partial UV native refusal and tiled source warning.
- [ ] Capture with Body enabled, Face optionally enabled but not calibrated. Face straight ahead, slowly nod down/up, turn left/right and roll side-to-side. Head should not snap ~49° backward when upright; low-confidence landmarks hold or use upright ear fallback. Repeat photo match. Face Calibrate neutral retains P3 facial/eye controls, freeze and Undo. Real monocular depth remains approximate, physical coverage pending.

# P5.2 device acceptance
- [ ] Pose → Symmetry (beside View/Rotate/IK). Toggle on without changing existing pose. Select elbow/shoulder/finger; paired joint highlights pink. Drag a rotation ring or joint slider, both sides mirror live. Undo/Redo one gesture changes both. Reset joint with symmetry on resets both.
- [ ] Select wrist/ankle → IK and drag. Both sides mirror the solved chain. Slight natural mesh/body asymmetry remains; no second independent IK plane. Turn Symmetry OFF; next edit moves only chosen side; toggling itself never jumps pose.
- [ ] With either ankle pinned, mirrored leg/ankle edits held until both unpinned. Arm edits still mirror. Centre joints, Wave/Stride, Photo/Capture and Detail remain independent. Bound own-character mesh follows same symmetry. Save/Open keeps actual pose (mode is session-only).
- [ ] Export defaults to Original GNM · retain UVs for Nomad island separation. Single atlas · separated islands still available, with preview and 2048 PNG guide. Both OBJ/NOM/share honor selection; no UV or pose mutation. Existing imported mesh UVs untouched.

# P5.3 device acceptance — viewport touch history
- [ ] Pose → A Pose, Wave, Stride. Tap two fingers together on empty 3D canvas to Undo exactly one pose; repeat. Tap three fingers together to Redo exactly one. No action when history is empty.
- [ ] Rotate and IK mode: one-finger drag moves selected joint/target, symmetry still mirrors paired edit as one history step. Two/three-finger tap on clear area undoes/redoes.
- [ ] One-finger orbit, two-finger pan/pinch, held/moved/released late chord, incomplete/cancelled or four-finger contact never alters pose history. Photo/panel controls and capture unaffected. Repeat portrait/landscape and bound Own.

# P5.4 device acceptance — grey rotate ring
- [ ] Pose → select elbow or wrist → Rotate. Drag the grey outer circle: rotation happens parallel to the viewport plane. Repeat after Front, Side and one-finger oblique orbit. Grey ring remains camera-facing.
- [ ] RGB rings retain their bone-aligned rotation; small amber centre is intentional free rotation, distinct from outer circle. Symmetry on: grey rotation mirrors the paired joint; one Undo/Redo restores it. P5.3 two/three-finger history taps and IK remain intact.

# P6 device acceptance — Pose Library and Blend Studio
- P5.4 cumulative user PASS 25 Dec 15:07 AEST.
- [ ] Pose → My poses; name/save Wave, select another physique/pose, apply saved Wave. Shape/expression remain unchanged. Preview Blend saved pose, drag 0/50/100, Cancel exact prior state; Apply one Undo/Redo. Save/Export unavailable during live preview. Unpin ankles first for full pose. Export .posepreset, re-import after different session, pose library persists locally.
- [ ] Hand poses → Left only → Fist/Point; opposite hand and wrist stay unchanged, then Both → Open; test with bound Own character. Hand gestures approximate, not physics contact.
- [ ] Export → Editable POSE sculpt layer on GNM after changing pose, import NOM in Nomad and slide factor 0 / 50 / 100; 0 same physique/expression neutral and 100 latest pose. Baked remains default. Original UV default/optional atlas retained. Bound own POSE still source to posed.
- [ ] IK mode: eligible wrists/ankles light purple; select one to turn amber or pin foot green; mirror/pin guard preserved. Logo header shows approved two-person P; browser or Home Screen icon matches.
- [ ] Own → Import mesh: choose original .nom in iPad Files (previously unselectable). Inspect real mesh, UVs and topology and bind if desired. Unsupported file refused with message; OBJ/GLB still selectable. Physical Files selection not proven by Chromium file-input automation.

# P6.1 device acceptance — larger Own meshes
- [ ] Retry previously rejected GLB. Supports up to 500,000 imported vertices, 1,000,000 evaluated triangles, 1,500,000 UVs, 128 MiB source (each independent). If refused, report the new measured accessor/combined-count message. No topology decimation or welding. Dense warning over earlier cap.
- [ ] Align, Estimate wrist targets if useful, Auto bind rig and wave / drag joints. Use Wire only when needed; dense models may be slower or memory intensive on iPad. Save/Open and native NOM/POSE export should retain source topology/UV; test the physical device separately. Previous smaller mesh result unchanged.

# P7 device acceptance — offline and recovery
- P6.1 user PASS 25 Dec 15:34 AEST.
- [ ] Workspace → Prepare offline while connected; wait for 59 verified files / 59.1 MiB. Open prepared studio (separate tab); switch to Airplane Mode, close and reopen PoseLab or prepared link. Genuine GNM should cold load.
- [ ] Pose, Shape, local Photo and Capture (body/face/hands), Own sample → bind → Wave, Save/Open .poselab, native NOM including layer with internet off. iPad camera permissions and actual Nomad share target are device-dependent.
- [ ] Change a pose, wait a few seconds for Workspace recovery status; reload and tap Restore recovery draft. Same pose/physique or moderately sized imported rig returns. Discard removes local draft only. Large projects above 100k vertices/32 MiB require Files; local storage is never a permanent backup.
- [ ] Reconnect; online Studio still opens normally and prepared release stays separate.

# P7.1 device acceptance — touch stability
- [ ] Select elbow/wrist, Rotate, drag repeatedly. Lift, interrupt using another finger, switch View/Rotate/IK, and pan/pinch in Rotate without switching to View. One-finger orbit and two-finger pan/zoom must remain responsive without changing pose.
- [ ] Interrupt a rotation (e.g. app switch or outside touch release). Last visible valid pose stays, one Undo/Redo restores the edit exactly, no stuck ring. Repeat IK and symmetry; two/three-finger taps still Undo/Redo.
- [ ] If using prepared offline P7.0, go online and Workspace → Prepare offline again for P7.1. Existing P7.0 offline release is deliberately unchanged.

# P8.0 device acceptance — stylised Own fitting
- Import stylised A/T character, align source and choose guide pose. Own → Edit fitting nodes (or Fit nodes mode). Tap/select shoulder/elbow/wrist/knee/ankle, drag centre in Front, then Side; use zoom for closely spaced finger joints. Mirror ON moves both paired nodes, OFF allows independent depth/height corrections. Other node positions stay fixed. Reset node/all; two-/three-finger history works.
- Inspect amber warped guide or hide it to see fitted rig only. Fit changes rig, not imported source mesh. Bind when satisfied, inspect quality; approximate fit only after explicit acceptance. Pose and export NOM layer, compare 0% exact source and 100% posed. Save/Open fitted .poselab and Unbind/refit; return to GNM unaffected.
- Offline users prepare P8.0 separately. Disable iPadOS Scribble in Apple Pencil settings if it captures text entry.

# P8.1 device acceptance — whole hands
- Own → Edit fitting nodes: select left hand/wrist, drag with Move whole hand at wrist enabled. All fingers follow together (amber); mirror moves opposite hand (pink) without changing finger spacing. Turn off Mirror and move only one hand.
- Select any finger for independent fine fitting. Uncheck Move whole hand at wrist for wrist-only adjustment. Reset hand position preserves finger spacing; Undo/Redo and Save/Open retain group offsets. Bind and pose as before. Prepare P8.1 again if using offline.

# P8.1 device acceptance — auto fit posed mesh (Beta)
- Import a full-body upright posed character (not A/T). Use Source up / Turn source / Fit scale to align orientation; tap Auto fit posed mesh. Inspect guide from Front and Side, use Edit fitting nodes and whole-hand control as needed. No bind until you choose Auto bind; pose, save and export as usual. A refusal leaves existing guide untouched. Cancel and Undo/Redo preserve exact previous guide. Tested on separate MakeHuman Wave/Stride meshes, not a universal automatic rig.

# P9.0 device acceptance — Own weight correction
- Bind your own mesh, choose Own → Paint weights, select a bone. Add/Subtract/Smooth with radius/strength sliders; paint with Pencil or touch. Heatmap follows actual weights. Use View to orbit and inspect posed result, return to Paint for refinement. Two-/three-finger tap Undo/Redo and header undo/redo should work, including interrupted stroke; no accidental edits from View.
- Save/Open and Restore source pose: original source vertices/UVs unchanged; edited weights and posed output persist. Export POSE NOM and compare original/posed. Paint editing cap 150k imported vertices (dense pose/inspection unchanged). Prepare P9.0 again for offline.
- P8.1 posed mesh refusal on extreme stylisation parked at Cris’s request 25 Dec 18:58 AEST.

# P9.1 device acceptance — bound Own reference photo
- P9.0 Cris PASS bound and poseable 25 Dec 19:27 AEST, but Photo import failure. Open a bound Own project → Photo → Choose photo → select from Photos or Files. The preview should appear immediately and local detection follow. Try same photo again, JPG/PNG, and original device photo if supported. If failure, note exact visible status; HEIC may need JPG conversion on browsers without decode support.
- Match pose, Undo/Redo, save/reopen, export NOM POSE layer: original imported topology, UVs, fitted joints and weight edits stay intact. A bad replacement must preserve previous valid reference. Prepare P9.1 again for offline.

# P9.2 device acceptance — custom Files picker
- Tap Open and select existing .poselab from iPad Files without renaming; source rig, pose, topology and weights should reopen exactly. Then Photo → Choose photo → Match pose to complete P9.1 testing. Unsupported files must produce a clear message and leave current project unchanged. Shape → My physiques → Import physique accepts its custom file extension too. Prepare P9.2 again for offline.

# P9.3 device acceptance — bilateral weight paint
- P9.2 user PASS 25 Dec 21:34 AEST. Bind symmetric mesh, Own → Paint weights, choose left elbow/hand or another paired bone, Mirror brush ON (or bottom Symmetry). Amber selected/pink opposite influence and dashed pink marker show both edits; Add/Subtract/Smooth, one Undo/Redo. Toggle OFF and correct just one side.
- Pose asymmetrically, return to Paint, mirror still uses bind-space pairs rather than reflecting the live pose. Low-confidence asymmetric bind may refuse mirror; unmatched vertices remain independent. Save/Open preserves edits and native NOM; prepare P9.3 for offline.

# P10.0 Pose composition
- P9.3 user PASS 25 Dec 22:20 AEST; protect mirror brush.
- Save Wave in Pose → My poses; select Stride, set Pose region to Right arm + hand, Apply or Blend at 50%. Legs, opposite arm and root stay exactly as before. Undo/Redo and Cancel blend. Try fingers only.
- Pose → Pose editing → Flip pose, then Copy left → right or reverse, then Reset region; opposite side/current root preserved by copy, physique retained. Unpin ankles first. Repeat on a bound Own character.

# P10.1 Baked posed GLB
- Pose a GNM character, Export → GLB · posed triangles; open in another GLB-capable app (Nomad/BoxLab/Blender). Check pose, UVs, shading. Repeat using Single atlas. The quad-preserving workflow remains NOM/OBJ.
- Bind and pose an Own model, export GLB, inspect source-scale geometry and UVs; import it as a new static Own mesh if under the 500k cap. This is baked, no rig.

# P10.2 Rigged GLB
- Pose → Wave; Export → GLB · editable FK rig. In Blender or another skin-capable editor, inspect actual armature. Rotate a named control joint; mesh follows. For Nomad sculpt, continue using NOM/OBJ/baked GLB.
- Toggle Export source bind pose and export; open to see original shape/rig. Toggle 4 weights only for editors that lack support for more than four influences per vertex. Compare current and bind files; viewport remains current pose.
- Bound Own mesh: export current or source bind rig; aligned metres rather than original source units. Test your edited weights. Unbound Own cannot export rig; use regular GLB/NOM.

# P10.3 Artist reference sheet
- Pose a character, Export → Reference sheet · PNG. Inspect four same-scale orthographic views; set light/dark, mesh edges and skeleton. Save PNG; 2048×2560, no changes to model or viewport when Done. Repeat with posed Own character. In prepared offline P10.3, repeat without internet.

# P11.0 Visual pose collection
- P10.3 cumulative user PASS 26 Dec 10:16 AEST.
- Pose → My poses: save Wave and Stride with names. Browse poses visually; search, tap a card, and ensure character is unchanged until Apply or Blend. Test region selection, Undo and bound Own character.
- Rename selected via name field. Backup all poses to Files; Import pose library, confirm identical names/poses are skipped, new poses merge, a conflicting same-name pose refuses without replacing others. Existing individual pose files remain available.
- Prepare P11.0 offline; same gallery and library backup/import without connection.

# P11.1 Starter poses
- Pose → My poses → Browse starter poses before saving any personal pose. Browse eight previews across two pages. Choose Seated, then Apply; confirm rest of character shape remains, Undo/Redo or Blend/Cancel.
- Copy starter to My poses under your own name, rename/delete only personal copies, and backup personal library; built-ins remain available. Try region Apply and prepare offline P11.1.

# P12.0 Head Studio beta / Mitten
- P11.1 user PASS 26 Dec 10:43 AEST, hosted green.
- Online Body Studio → Workspace → Head Studio; or direct HeadStudio/ link. Load Head Studio explicitly (87 MB model data plus WASM; cached if storage allows; no Body startup dependency), choose a well-lit neutral front photo, adjust square crop if needed, Fit shared head. Or Try Google sample photo. Look for actual fitted 3D mesh and confidence-weighted marker overlay; compare Identity strength 0/100, rotate and Side.
- Add one or more same-character 3/4 or side photos (clear/re-select up to 5), fit again; neutral default, optionally preview selected expression. Check exported NOM in Nomad and OBJ; Save fitted head parameters then Open (original photos not persisted). Test carefully on non-AI character references; no exact likeness guarantee or body splice.
- Body Studio: use Full hands to switch to Mitten, wrist nodes alone still selectable in Rotate and IK, full returns all finger controls without altering pose, including own bound characters. Reprepare P12.0 offline for body; Head Studio is separate and first-load online.

# P12.1 Head Studio
- P12.0 user PASS Google sample + quad mesh Nomad; own photo chooser did not work on iPad. Load Head Studio; check visible stages and progress. When cached reopen should show cache reads.
- Use **Choose photo(s) from Photos** (image-specific native picker) or **choose images from Files** (unrestricted provider). Try same image again, generic MIME/JPG/PNG and device HEIC if supported. A bad file gives a specific error, retains previously fitted head. Google demo is replaced by first valid own photo and cannot be mixed with another character.
- Fit shared head, choose Expression reference, toggle preview and adjust independent amount. Save NOM with EXPRESSION layer ON (default), open in Nomad. Layer 0 = fitted neutral head; 100 = full selected photo expression; verify no exploded points, exact quads/UVs. Uncheck to bake current preview. Save/open .posehead; expression reference and slider preserved. Body's ordinary POSE layer stays unchanged. Prepare P12.1 offline Body if desired.

# P13.0 head/body assembly
- Head Studio → Fit shared head → Export head for Body. Body Studio: choose physique and pose, Head attach → select .poseheadmesh. Inspect neck in Front/Side/three-quarter; adjust scale and offsets, preview expression. Change body pose; head follows.
- Export assembled NOM. In Nomad inspect separate body and head objects; BODY POSE and EXPRESSION layers at 0/100; both BODY POSE controls must be adjusted together. Save/open PoseLab project, verify pose, head, placement and expression. Remove head restores normal original body and export options.
- Optional advanced: bind your truly headless Own mesh, confirm headless and attach; adjust manual placement. No automatic cut/weld for arbitrary topology.

# P13.1 single shared-UV body and local handoff
- In Head Studio fit photo(s), tap Send fitted head to Body. In existing Body tab, pose a character and choose Head attach → Use latest Head Studio result. Confirm pose remains. Export → Head and body topology → Single GNM mesh · shared UVs; Original GNM UVs or Single atlas. Nomad: one quad body/head object, BODY POSE 0/100 and EXPRESSION 0/100. Confirm no neck split. Separate body+head still available.
- Clear local handoff in Head Studio then try on Body; current attachment remains, new import refuses, portable .poseheadmesh still works. Save .poselab project for permanent backup.

# P14.0 calibrated physique matching beta
- Body Studio → Shape → Match physique from photos → Try sample turnaround → Fit physique. Inspect amber initial vs green fitted silhouette (sample expected 2.30%→.19% approx). Apply, compare actual body, Undo/Redo; existing body pose unchanged.
- Try two cropped complete front/side same-character standing T- or A-pose views with plain contrasting background, correct direction and desired height. Check silhouette masks, adjust background tolerance, then fit and review. Bad/cropped or out-of-range references must refuse; use closer starting physique/manual controls. Then Photo → Match pose on another posed reference.
- Fit worker cancel leaves existing shape intact. No reference photos are uploaded or saved to project. Save project and export normal NOM; all original topology/UVs retained. Native PHYSIQUE layer is P14.1.

# P14.1 physique + pose + expression native layers
- After sample or own matched physique, add pose (Photo or Wave). Export → Editable PHYSIQUE layer and Editable POSE sculpt layer. Nomad: set both 0% to original GNM; PHYSIQUE 100% = matched neutral physique; BODY POSE 100% = posed matched physique. With pose layer off, PHYSIQUE 0/100 retains same evaluated pose.
- Optional fitted head → Head attach → Use latest Head Studio result. Export → Single GNM mesh · shared UVs and PHYSIQUE (enables BODY POSE + EXPRESSION). Nomad: one GNM mesh, set all three 0% then activate PHYSIQUE, BODY POSE, EXPRESSION in order. Original UVs unchanged or optional atlas. Separate output remains available; adjust paired object sliders together. Native intermediate body-rotation offsets are additive mesh deltas, not live FK. Save project/reopen.
- Prepare P14.1 offline, disconnect, try sample physique and native PHYSIQUE export. Browser origin-disconnected gate passed.

# P14.2 Auto standing reference
- Shape → Match physique from photos → Try relaxed standing sample. Fit: inspect amber/green outline and estimated-reference-stance notice. Expect ~2.78%→.17% silhouette error when starting Neutral. Apply; working pose (e.g. Wave) stays, only physique changes. Undo/Redo, PHYSIQUE + BODY POSE NOM export.
- Try corresponding relaxed upright front/side images using Auto standing. Real extreme stylised proportions may be outside the GNM basis; if poor fit, no Apply. Not arbitrary seated/dynamic image or exact sculpt reconstruction.
- Prepared P14.2 offline: repeat relaxed sample, download native PHYSIQUE.


# P14.3 cutout turnaround acceptance
- Shape → Match physique from photos, start Neutral, load supplied transparent PNG front and side via Photos/Files. Both should show full silhouettes and tightly trimmed transparent PNG ready notice. Auto standing; Side image direction = Facing left; height as desired (170cm test). Fit and compare amber initial/green fitted outline; Apply should enable for supplied pair. Undo/Redo and export PHYSIQUE in Nomad. Actual device visual assessment required.
- Repeat with prior relaxed sample; opaque clipped input still refuses. Reprepare P14.3 offline.


# P14.4 shaded-turnaround device acceptance
- Shape → Match physique from photos, Neutral. Load original grey-background front and side (no cutout). Both Auto, complete head/feet and limb gaps visible. Tap View overlay to inspect actual extracted edges, then View photo or View silhouette. Front/side tolerance and Light/Dark/Plain methods independently edit the appropriate view. For supplied image side facing left, Auto standing, 170cm; Fit and Apply (expected ~1.07% residual).
- Repeat with already accepted tight transparent PNGs: alpha remains authoritative; controls disabled. Try sample and relaxed sample. Existing pose, Undo/Redo and PHYSIQUE native export unchanged. Reprepare P14.4 offline.


# P14.5 enlarged silhouette editor
- Load references, Edit front silhouette larger: Add missing regions, Erase backdrop, brush size and Zoom. Photo / pan hides mask and allows scrolling zoomed image; Show mask resumes painting. Undo/Redo stroke, Reset draft, Cancel should not mutate parent. Use corrected silhouette validates and enables fit only if complete connected mask. Side remains independent. Restore automatic mask recovers original. Fit, Apply, Undo/Redo and native PHYSIQUE; previous JPEG and tight PNG samples still work. Reprepare P14.5 offline.


# P15.0 3/4-view matching
- Shape → Match physique from photos → Try four-view sample. Inspect four masks, angle sliders (42°, −48°), fit progress front/side then refine all views. Per-view residuals expected roughly 0.12–0.20% on controlled sample; Apply and existing pose retained; native PHYSIQUE export.
- Add reference view manually, load a same-stance 3/4 or rear reference, select correct angle, optional other fourth view. Remove view returns to two-view behavior. Fit after editing any mask or angle. Try mismatched reference and check refusal/diagnostic. Reprepare P15.0 offline.


# P15.1 automatic direction and calibrated yaw
- Original supplied left-facing PNG/JPEG pair: Auto direction estimates left; manual override still available. Front image placed in side slot should report uncertain and request choice.
- Try angled camera sample, Refine camera angles on; verify four nominal directions and estimated yaw output, residual ~0.23%. Turn refinement off and fit again (shape residual roughly 1.14% when starting Neutral); actual side direction may be ambiguous. Use exact normal four-view sample with refinement off. Fit applies only physique; original pose and native layers retained. Offline P15.1 reprepare.


# P15.2 end-to-end physique and pose
- Start in Wave; Fit relaxed standing sample. Apply shape + reference stance, observe physique and approximate standing limbs; one Undo restores original shape and pose, Redo restores both. Export NOM with PHYSIQUE and BODY POSE; same original UVs/layer endpoints.
- Repeat, Apply shape → Photo pose. Front source appears in Photo panel automatically, body remains in previous pose until Match pose. Inspect/edit detected landmarks, Match and check shape is unchanged. Separate Undo for pose and shape. Poor detector gives clear message, no false pose. Reprepare offline P15.2.


# P16.0 anatomical intervals
- Load mismatched-physique four-view sample, remove optional views to compare two-view, enable Fit anatomical limb gaps (if enough evidence). Front overlay shows colored intervals, Fit displays anatomical interval error, then Apply. Pose unchanged, Undo/Redo and native PHYSIQUE layer. For original cutouts/shaded pics optional detail fit may improve region correspondence; default off is preserved. Extreme Giant may still refuse, do not force. Reprepare offline P16.0.


# P17.0 artist sculpt round trip
- While a canonical body is posed, Export → NOM · neutral artist sculpt base. Existing working pose should stay. Open base in Nomad; sculpt only (do not remesh, subdivide, reorder vertices or change UVs), save as NOM. Own Import mesh, verify original topology/UV message; alternative Try indexed sculpt sample. Fit indexed skeleton, inspect actual guides and use Undo/Redo / manual edits if needed. Bind exact GNM topology from neutral source. Pose, save/reopen, inspect weights.
- Export → Editable PHYSIQUE and POSE, Nomad layers PHYSIQUE and BODY POSE: both 0 = aligned original neutral GNM; PHYSIQUE 100 = artist sculpt, BODY POSE 100 = posed sculpt. Original 37,105 vertices, 37,000 quads, 38,655 original UVs. Uncheck pose exports artist source shape. Reimport different topology or changed UVs: indexed buttons/artist checkbox absent, normal Own flow remains. Reprepare P17 offline.


# P17.1 artist body + Head Studio
- From bound indexed artist sample/sculpt, Head Studio fit and Send fitted head to Body. Head attach → Use latest result (or Files pack); exact indexed sculpt automatically replaces original head patch without headless confirmation. Adjust scale/offset/expression and pose. Verify neck seam in close view; remove restores previous artist head. Save/open full project.
- Export assembled NOM and enable PHYSIQUE: one original 37,105 vertex / 37,000 quad / 38,655 UV mesh, independent PHYSIQUE, BODY POSE, EXPRESSION sliders. At zero all original aligned neutral GNM; increase PHYSIQUE to artist body and neutral matched head, BODY POSE to current pose, EXPRESSION to captured head expression. Existing generic headless Own and canonical split/unified remain. Reprepare P17.1 offline, import saved head pack.


# P18.0 reusable photo references
- Shape → Match physique from photos. Load front/side and optional views, edit a mask, set angle/height and fit options. Save references (.poserefs) to Files. Clear dialog or reload; Open references, inspect exact masks/images/settings. Fit and Apply without redoing calibration; existing pose stays when using shape-only.
- Invalid/truncated .poserefs refuses without replacing existing references; character Save still does not include private photos. Reprepare P18.0 offline, save/open .poserefs in airplane mode and Fit.
- In Body View/Rotate/IK and Own weight paint, verify two-/three-finger taps Undo/Redo and held or moved touches do not, including on a dense model.


# P19.0 full outline review
- Shape → Match physique from photos → Try four-view sample → Fit physique → Review full silhouette. Change Front/Side/View 3/View 4; inspect reference photo, before/after masks and overlap percentages. Green matches, blue undercoverage, amber excess. Compare actual transparent cutouts or Giant. Failed fits can still be reviewed, but Apply stays disabled. Back to fit then Apply / Cancel. Reprepare P19 offline.


# P20.0 turnaround sheets
- Open Shape → Match physique from photos → Sheet · Files/Photos. Draw around each full figure, Assign crop to Front, Side and optional Views 3/4; select a slot to replace/remove it. Cancel leaves prior fit and references untouched. Use selected references; inspect extracted masks, set extra angles and direction, Fit, Review full silhouette, Apply shape; one Undo restores earlier character. Reprepare P20 offline and repeat from Files.
- Supplied four-view PNG: top left Front, top right Side (facing right), bottom left View 3 = 42°, bottom right View 4 = -48°; height 171.2 cm. Crop each quadrant leaving background.

# P21.0 Head Studio artist references
- Head Studio → Load Head Studio → Head turnaround sheet · Photos or Files. Crop each full head including forehead and chin; Assign crop then Use selected references. Up to five of same character. Open Align crop larger, drag the square and change size; Cancel preserves current fit, Use crop requires re-fit. Remove just selected photo if unsuitable; fit again. Export verified editable expression NOM and send head to Body. Body P20 sheet splitter remains unchanged; reprepare offline P21.

# P22.0 Head Studio reference packs and fit review
- Head Studio fit from two or more head views. Review fitted landmarks: select each view, inspect detected green vs amber projection and before/after RMS. Back keeps fit. Save head references (.poseheadrefs), Clear, Open saved head references, inspect identical crops, Fit again. Invalid reference pack should leave fitted head untouched. Save fitted head parameters remains separate; no source photos embedded there. Existing NOM expression and Body handoff still work.

# P23.0 artist index order recovery
- Export NOM · neutral artist sculpt base. In Nomad use Keep topology if offered, save unedited NOM copy before sculpting. Import that copy via Own. If already exact, indexed buttons appear; if counts match but order changed, Restore exact GNM indexing may appear. Tap and inspect successful strict verification; otherwise keep file untouched and report reason. Then Move-brush on a copy without remeshing or UV editing, import, restore if offered, fit joints, bind and pose. Test independent native PHYSIQUE/BODY POSE. Actual proof fixture deliberately reorders source arrays; it is not a Nomad app save.

# P24.0 artist physique blend
- Own → Try indexed sculpt sample (or verified indexed sculpt) → Blend artist physique. Slider 0% original neutral/100% sculpt; orbit and inspect midpoints; Cancel keeps original exactly. Choose alternate 0% sculpt only from same exact GNM neutral topology/source coordinate system. Use blended sculpt commits, Undo/Redo before binding. Fit indexed skeleton, bind and pose, export editable PHYSIQUE and BODY POSE. Prepare P24 offline.

# P25.0 photo-driven authored morph
- Own → Try indexed sculpt sample → Blend artist physique → Match blend from photos → Try known 62% artist sample → Fit artist blend. Expect about 62–63%, Review full silhouette, Use fitted blend strength. Slider previews fitted result; Cancel blend keeps source exactly or Use blended sculpt commits. Fit indexed skeleton → bind → pose → export editable layers. Your own pair and references must share upright stance/source coordinates; exact photo reconstruction outside the pair is refused. Reprepare P25 offline.

# P26.0 full-pixel fit check
- Own → Try indexed sculpt sample → Blend artist physique → Match blend from photos → Try known 62% artist sample → Fit artist blend. Expect 62%, ~100% rounded registered overlap in each view. Review actual masks, Use fitted blend strength, Use blended sculpt, Fit indexed skeleton, Bind exact GNM topology, pose/export. If any full outline overlap <70%, automatic fit cannot be applied; inspect/revise references or choose a more appropriate authored sculpt. P26 offline reprepare; Head Studio P22 remains unchanged.

# P27.0 three-sculpt palette
- Own → Try indexed sculpt sample → Blend artist physique → Try additional sculpt sample. Set imported 30%, additional 45% (base 25%). Move above remaining amount and confirm other slider clamps. Orbit, Use blended sculpt or Cancel. Undo/Redo before binding. Add another real sculpt only if same original GNM quads/UVs and source coordinates. P27 offline reprepare.

# P28.0 three-sculpt calibrated fitting
- Own → Try indexed sculpt sample → Blend artist physique → Try additional sculpt sample → Match blend from photos → Try known 35% + 25% artist sample → Fit artist blend. Expect 35% and 25%, 40% base, full silhouette review near 100% on this controlled sample. Use fitted blend strength, Use blended sculpt, fit/bind, pose/export. Real reference images require the same upright stance and appropriate authored targets. Pair fitting unchanged.

# P29.0 portable artist palette
- Begin artist preview, add sample/real additional target, set weights, Save artist palette (.posemorphs), Cancel. Own → Open artist palette, inspect restored weights and source preview; Use blended sculpt, Undo. Wrong or damaged pack must not replace current character. P29 offline reprepare.

# P30.0 native artist mix export
- Open a saved palette or make 30% imported +45% additional blend. During preview choose NOM · editable artist mix. In Nomad both ARTIST A/B sliders at 100% show chosen blend; both at zero show base, each independently removes its chosen contribution. Verify source UV/quad counts, then leave preview unchanged or commit and fit/bind in PoseLab.

# P31.0 artist camera calibration
- In the three-sculpt photo fit dialog, Try offset camera artist sample. Compare with Refine camera angles off (may refuse), then on. Controlled reference angles 12° and 79°; expected 35% and 25% with near 100% full-mask overlap. Worker takes longer than fixed-angle fit. Use fitted strength or Cancel; actual photos still need comparable upright stance, no perspective guarantee.

# P32.0 posed artist palette components
- Open portable palette, set 30/45, Use blended sculpt → Fit indexed skeleton → Bind exact GNM topology → Pose → Wave. Export → Editable artist A/B contributions; BODY POSE enabled. Nomad: both ARTIST sliders 100% restore chosen sculpt, zero removes each contribution; BODY POSE 0% unposes, 100% restores pose. Save/reopen .poselab, export same native layers. While fitted head attached, use PHYSIQUE/BODY POSE/EXPRESSION instead. Detaching head restores component export. Reprepare Body offline P32; Head P22 unchanged.

# P32.1 fixed-screen joint nodes
- Zoom from full body to close hand in Full hands mode; nodes remain small at every depth. Tap adjacent finger nodes, Rotate and fine-tune; selected/mirrored/IK highlights remain. Orbit, pinch, pan and switch portrait; toggle Mitten and Rig. Repeat on bound Own. P32 artist bundle is still under device test; P32.1 changes display only. Reprepare offline if used.

# P33–P36 (single P36.0 device round)
1. Export → Artist Base NOM. Open in Nomad with Keep topology when available. Leave PoseLab GNM INDEX v1 - DO NOT EDIT layer hidden and 0%; sculpt on a new layer (no remesh/subdivision/decimation). Save NOM, reimport through Own. Expect verified GNM INDEX restore, Blend artist physique visible. Legacy source with unchanged UVs can still use Restore exact GNM indexing; invalid/untagged repacked source must explain refusal. In blend preview, Recoverable sculpt source NOM makes a new editable source; regular native artist mix export unchanged.
2. Photo → front photo/sketch → Optional two-view depth → Choose side photo of same stationary front/side pose → choose which way the side profile faces. Expand, correct each view; Match pose. Try manual point placement if detector cannot identify stylised drawing. At least six shared reliable vertical-range body landmarks; mismatched reference correction must refuse without mutating pose. Try coarse wrist orientation and verify existing fine fingers unaffected; one-view fallback still available for detected front photo.
3. Bind committed indexed artist palette. Head attach → Open Head Studio in another tab; fit head, Send fitted head to Body, return and Use latest (or open .poseheadmesh). Neutral/Matched controls. Export Editable artist A/B contributions with BODY POSE; verify ARTIST A, ARTIST B, HEAD FIT, BODY POSE, EXPRESSION where chosen contributions nonzero. In Nomad all sliders zero restore palette base; raise A/B, HEAD FIT, BODY POSE, EXPRESSION sequentially to restore final. Partial sliders additive, no live refit. Legacy PHYSIQUE and separate head topology options remain.
4. Workspace or Export → optional Project name. Save, reopen, verify name and correct pose/head, then choose layer exports. Check actual per-object mesh/UV counts and layer names in export summary, files named appropriately. Open old unnamed project; previous name clears. Offline reprepare P36.0. P32.1 iPad PASS protected; P36.0 not device-accepted until tested.

# P37.0 device acceptance — multiresolution posing
- P36.0 exact iPad PASS 27 Dec 10:55 AEST. Standalone Level 1 and actual Level 2 detailed proof PASS. Open P37, Own → High-resolution GNM sculpt → Choose subdivided NOM. Start from a tagged Artist Base in Nomad, SubD once or twice, sculpt on new layers; keep INDEX hidden at zero and save at highest level. For Cris's existing untagged SUBD LEVEL 2.nom, choose matching tagged POSELAB SUBD - LEVEL 1.nom as optional reference. Verify and bind; confirm coarse preview and full counts.
- Pose → Wave/Stride, tap bones and FK/IK, undo/redo. Export → wait for Prepared NOM, confirm 148,199/592,387 vertices and 148,000/592,000 quads, input UV coordinates and sculpt layer names. Save full-detail NOM; in Nomad keep sculpt layers as authored, BODY POSE 0 original detailed source / 100 posed. Hidden INDEX remains 0%. Single high level export, not full native Multiresolution stack; no paint transfer, no OBJ/GLB in this mode.
- Save .poselab with source NOM and optional companion; reopen and re-export equivalent pose. Return to GNM, ensure regular Own import/pose/export unaffected. Invalid or active prior pose, changed topology, unsupported subdivision levels refuse and leave scene unchanged. Prepare P37 offline and reopen; files remain local. Level 3/4 not included.

# P38.0 facial zone device acceptance
- [ ] Body Studio Detail → Face drag ON. Hover Pencil/mouse over eyelid, brow, mouth and cheek; amber influence shading and named percentage appear. Drag right/left on a zone, watch live change; touch has immediate highlight, sliders remain synced. Toggle Face drag OFF for unrestricted navigation; background orbit remains available.
- [ ] Test both eyelids separately, mouth opening, brow lifts and sliders. Undo/Redo each drag, change Body pose, Save/Open and export NOM.
- [ ] Head Studio → Load Head Studio → Face drag ON. Try neutral and fitted photo preview; edit an eyelid, use Undo/Redo and return to photo. New fitted head parameters retain manual edit; NOM EXPRESSION layer and Send fitted head to Body use edited target. Existing fit, reference editor, photo strength still work.
- [ ] Cancel an interrupted gesture, verify orbit and new touch work. Some paired lower-face movements naturally couple; no arbitrary imported-face direct controls.

# P38.1 compact face target acceptance
- [ ] Face drag ON in Body Detail and Head Studio. Confirm small differently coloured eyelid, eyebrow, lower/upper lip, mouth corner, cheek and nose regions. Hover/press each region; its colour intensifies and the name/percentage appears. Drag; the underlying P38 morph response is unchanged. Space between targets or background should orbit, untinted eye aperture selects the eyelid.
- [ ] Show facial zones OFF hides the idle map but still highlights a hovered or touched zone. Toggle back ON, select upper/lower lip independently, rotate face and confirm targets follow geometry. Verify undo/redo, photo-match reset, saved manual head and NOM.

# P39.0 direct body shaping device acceptance
- [ ] Shape → Shape drag ON. Hover/touch the chest, waist, hips, arm/thigh/calf targets; drag horizontally and watch the active measured cm slider and real mesh. Test Show shape zones OFF hover-only; background orbit/pinch and undo/redo. Original measurement sliders remain connected.
- [ ] Change Shape zone category to Skeletal proportions. Test shoulder width, arm/leg length, spine, neck and hands/feet by zooming. Both sides share original GNM identity slider. Change category to Face measurements and test jaw/cheek/nose/mouth width, face height. Advanced global PCA still uses the existing controls.
- [ ] Save/reopen direct shape, check existing pose and photo mapping, export clean NOM; invalid proportion and foot lock retain prior valid shape. Detail Face drag and Head Studio photo fit/nomad expression export remain unchanged.

# P39.1 starting shape slider
- [ ] Pose the character, Shape → Starting physique. Drag Masculine to Neutral to Feminine. Verify exact endpoint cards and continuous live shape; current pose and expression remain. Undo/Redo a single drag.
- [ ] Refine shape with existing direct zones; slider says Custom physique rather than pretending the edited character exactly matches a preset. Moving blend establishes a fresh starter. Save/reopen a mid-blend project, slider position is recovered from stored identity, NOM export unchanged.

# P40.0 skeleton, expression starters and smoother zones
- [ ] Shape → Skeletal proportions → Skeleton view ON. Hover actual coloured 16 bone/handle categories; drag an arm, shin, neck, spine and finger length. Check slider sync, undo/redo, symmetry, touch cancel, orbit, Show skin OFF, and return to surface mode.
- [ ] Face and body compact coloured grab targets have softer fading edges while selection stays the same.
- [ ] Body Detail and Head Studio → Base expressions: try Happy, Sad, Surprised, Angry, Worried, Sceptical, Pucker and either Wink. Refine using direct face drag; undo/redo. In Head Studio fit a photo, choose a starter, return to photo and verify original expression is retained; export to Nomad.

# P40.1 exact skeletal length entry
- [ ] Skeleton view ON. Tap a bone handle. Read neutral length in cm and strength; Set cm after typing an achievable value. Check actual mesh and rig, pose unchanged. Undo/Redo, select another bone and confirm readout changes. Test an impossible value: no changes and allowed range shown.

# P40.2 expression intensity and library
- [ ] Select Happy or Surprised in Body Detail/Head Studio and drag Intensity 0–100%; one undo returns prior expression, pose and identity retained. Fine tune a facial zone, capture current expression as a new intensity source.
- [ ] Name and save a custom expression, switch preset and recall it; export library, import safely with duplicate-name protection. Head and Body libraries are intentionally separate. Fit a head from photo, apply custom expression, return to photo and compare original native NOM.

# P40.3 opposite expressions
- [ ] Choose Angry or Sad, Face drag ON. A brow or mouth corner may read negative; drag modestly right to recover smoothly towards neutral, no initial jump. With Opposite direction OFF it cannot deepen negativity; enable ON to lower brow/mouth corner or open eyelid safely, mouth opening cannot go below neutral. Undo/Redo and body shape/skeleton controls unaffected.

# P41.0 complete Shape and Detail direct UI
- [ ] Shape → Body measurements drag ON, Skeletal proportions drag ON, Facial measurements drag ON. Each activates its own map and switches off the previous mode. Skeletal entry immediately shows 16 colour-coded actual bones, Isolate skeleton optionally hides skin, drag left/right and verify actual proportional change and cm entry.
- [ ] Shape → Advanced body morphs (32) / Advanced skeletal PCA (16): choose a mode, Viewport drag ON, hover a slider or choose mode in picker; coloured real GNM influence appears. Drag horizontally on mesh or coloured bones and confirm signed original coefficient, Undo/Redo; try isolate PCA skeleton and orbit.
- [ ] Detail → Face identity (24), Hand identity (8), Expression modes (43) → choose mode → Viewport drag ON. Frame automatically; colour is actual basis response and one mode at a time because PCA influence overlaps. Hover/tap a different slider to choose mode. Try negative and positive, Undo/Redo, switch to semantic Face drag and verify modes exclusive.
- [ ] Leave mode or tab, confirm orbit and rig visibility restored; project save/reopen, posed NOM export and offline workspace retain behavior. Existing Head Studio P40.3 untouched.

# P41.1 direct viewport UX
- [ ] Enable any named or raw drag mode, verify bottom active-mode label and Done, exit with one tap without scrolling panel; group toggle switches OFF and normal rig/navigation restored. Check portrait/landscape.
- [ ] Hand identity → Viewport drag ON → Frame left hand / Frame right hand, inspect actual hand and zoom, same selected morph and mesh/pose unchanged until edited.


# P42.0 Level 3 high-resolution sculpt
- [ ] P41.1 cumulative PASS 28 Dec 09:12 AEST protected. Begin from recoverable Artist Base NOM; keep hidden INDEX at 0%, Nomad smooth Catmull-Clark subdivide three times without remesh, save at highest Multiresolution level. For an older untagged source or faster Level 3 verification choose the matching tagged Level 1 file too. Save independent originals before testing.
- [ ] Own → High-resolution GNM sculpt · Levels 1–3 → Choose subdivided NOM → Verify and bind. Wait for phase progress; cancel if needed. Level 3 is 2,368,763 vertices and 2,368,000 quads, with 37,105 lightweight posing preview. Full-detail NOM retains the source topology/UVs and sculpt geometry layers.
- [ ] Wave/Stride, FK/IK, Undo/Redo; Export → NOM (wait for full detail ready). In Nomad test BODY POSE 0%/100%, sculpt detail layers and UVs. Project Save to Files, return to GNM, Open saved project, verify equivalent pose and export. File/project limit 512 MiB; decoded arrays 384 MiB. Level 4 is not enabled. Standard Own import limits remain unchanged.
- [ ] Reprepare P42 offline. Actual iPad latency/memory and Nomad acceptance still unverified; avoid multiple high-resolution sessions. Report if the OS reloads the tab or export fails.
