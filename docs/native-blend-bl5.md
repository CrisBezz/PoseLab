# Direct .blend export (BL5)
The user-facing exporter is an on-demand local writer, not a Blender plug-in.
The native scene is generated with Blender 4.3.2 from the original PoseLab
canonical GNM assets. The file contains the exact native SDNA, object links,
topology, skin weights and packed material nodes. A generated offset manifest
locates only bounded numeric fields of that particular template. After SHA-256
verification, JS writes changed shape-key vertex arrays, actual current
armature-rest pivots and lengths, and evaluated local quaternion/location
transforms. No data block pointers or topology are invented, and no arbitrary
uploaded blend template is accepted. The exact native shape key relation is
Basis → Physique and Physique → Expression; pose is only on the rig.

Initial GNM swing/twist is preserved exactly. The 88 hidden skin bones are
editable separately; continued ordinary FK uses original weights, but does not
run the original GNM twist or IK solver. Bone proportions match the exported
physique; changing shape keys in Blender does not automatically retarget bones.
The original UV atlas is retained; sample light CC0 skin from Skin Studio is
packed, not the user's separate Skin Studio custom paint. Other workspaces and
noncanonical attachment/Own exports still use the existing general Bridge.

Reproduce locally (run repository root; Blender 4.3.2 required):
```
node scripts/bl5-data.mjs
blender -b -t 2 --python-exit-code 1 --python scripts/bl5-template.py
python scripts/bl5-layout.py
node scripts/bl5-patch.mjs
blender -b -t 2 --python-exit-code 1 --python scripts/bl5-check.py
python scripts/prepare-offline-manifest.py
```
Native reference pointers and Blender file metadata may vary between generator
runs; the manifest is generated for the exact resulting bytes. No external
scripts or linked files are embedded. Apache-2.0 GNM model notice and CC0 skin
provenance are unchanged; see SkinStudio/NOTICE.md and
BlenderBridge/companion/poselab_bridge/LICENSE-GNM.txt.
