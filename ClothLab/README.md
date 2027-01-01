# ClothLab · C1/C2 beta

1. Open the ClothLab workspace. Default is the real neutral GNM Body v4. To dress your own current GNM physique/pose, send it from Body Studio then tap **Use latest Body Studio character**. There is no automatic stale snapshot load. Body and project remain unchanged.
2. Choose T-shirt or Pleated skirt. Default Fine (25 mm) is calibrated on the neutral standing GNM; draft/standard grids are faster but can visibly clip. Use pattern width and length controls, then **Run drape**. Select a genuine fabric (cotton, denim, silk, etc.) to change physical simulation parameters; fabric preview is only flat colour/roughness.
3. Open **2D Pattern** to move outline points with Pencil/finger/mouse. If the size sliders have changed, Apply size first. Remove a seam, choose two compatible free seam lines, and Sew pair (reverse if needed). Colours identify sewn connections. The core validates before drape. Undo restores the pattern edit; drape needs recalculation. Save/Open the actual `.muslin` starter-family pattern. Open rejects unrecognized arbitrary garment families; this beta is not a general DXF/SVG import/editor.
4. Cancel terminates the solver; Replay/Pause/Final uses its own recorded frames. **Clear** removes the garment result but keeps selected pattern/body. **Clearance** shows red body-surface sample locations with estimated >1 mm inward depth. Seam gap, stretch and self-contact are measured by the core; closest oriented triangle diagnostics are a separate sample check, not a watertight penetration or continuous self-collision certification.
5. Export garment-only editable triangles as OBJ, GLB or native NOM v7 with packed, equal-scale, disjoint 2D pattern UV islands, in the original body metre coordinates. Panels remain unwelded: small seam openings/peaks or folds can need sculpt finishing. No material maps are baked yet. Native format is validated with readers; physical iPad/Nomad testing is still required.

## Known scope
Standing model fit and single garments are the first proof. Two waist point pins intentionally hold the skirt rather than imply robust elastic waistbands. Strongly posed/stylised bodies may clip; some non-continuous shoulder seam openings are visible even where sampled body clearance reports zero. No moving character/continuous cloth collision, fabric PBR baking, full cloth retopology, arbitrary pattern library, or full project/pose handoff yet. Save/Open stores the pattern and seam/pin recipe, not body/solver settings or a cached simulation. All running assets are self-hosted; cold offline preparation is not claimed.

## Checks
From PoseLab repository root:
- `node ClothLab/tests/test-cloth.mjs`
- `POSELAB_CHROMIUM=/path/to/chrome python ClothLab/tests/smoke-cloth.py`

Exact neutral GNM, true imported GNM pose/shape collider, two fine starter simulations, sampled body clearance, real pattern-seam edits/round-trip, complete OBJ/GLB/NOM UV geometry checked. Mobile-sized browser tests use actual local WebAssembly and touch layout, not the user's physical iPad. See NOTICE for source and pinned binary details.
