import bpy,sys,math
from pathlib import Path
from mathutils import Vector
folder=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else Path('/tmp/pose-glb-fixtures')
paths=sorted(folder.glob('*rigged*.glb'));assert paths,'No rigged GLB fixtures'
for path in paths:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(path))
 arm=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'];meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
 print(path.name,'armatures',len(arm),'meshes',len(meshes),'bones',[len(o.data.bones) for o in arm],flush=True)
 assert arm and meshes
 m=next(o for o in meshes if any(x.type=='ARMATURE' for x in o.modifiers))
 dg=bpy.context.evaluated_depsgraph_get();ev=m.evaluated_get(dg);v=ev.to_mesh();old=[(ev.matrix_world@p.co).copy() for p in v.vertices];ev.to_mesh_clear()
 # Try one actual visible control FK joint; a nonzero update must deform geometry.
 a=arm[0];joint=a.pose.bones.get('left_arm')
 assert joint is not None
 joint.rotation_mode='XYZ';joint.rotation_euler[1]+=.2;bpy.context.view_layer.update()
 ev=m.evaluated_get(dg);v=ev.to_mesh();new=[(ev.matrix_world@p.co).copy() for p in v.vertices];ev.to_mesh_clear()
 delta=max((p-q).length for p,q in zip(old,new));print('FK left arm edit max metres',delta,flush=True);assert delta>.005
