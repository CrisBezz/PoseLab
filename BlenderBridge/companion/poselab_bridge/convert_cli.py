# SPDX-License-Identifier: GPL-3.0-or-later
# blender -b --python-exit-code 1 --python convert.py -- input.zip output.blend
import pathlib,sys,bpy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from poselab_bridge import import_package
args=sys.argv[sys.argv.index('--')+1:]
if len(args)!=2 or not args[1].lower().endswith('.blend'):raise ValueError('Supply package ZIP and output .blend')
bpy.ops.wm.read_factory_settings(use_empty=True)
objects=import_package(args[0])
bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path(args[1]).resolve()),compress=True)
print('PoseLab Blender conversion complete:',len(objects),'objects')
