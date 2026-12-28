"""Optional independent Blender 4.3+ import proof: blender -b --python scripts/check-hair-glb-blender.py -- /tmp/hair-appearance-smoke/bob-textured.glb"""
import bpy,sys
p=sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=p)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert meshes
for o in meshes:
 assert len(o.data.uv_layers)>0
 for m in o.data.materials:
  assert m and m.use_nodes and not m.use_backface_culling
  bsdf=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
  assert bsdf.inputs['Base Color'].is_linked and bsdf.inputs['Alpha'].is_linked
  tex=next(n for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image)
  assert tuple(tex.image.size)==(1024,512) and tex.image.channels==4
  assert any(n.type=='MATH' and n.operation in ('GREATER_THAN','LESS_THAN','COMPARE') and any(not i.is_linked and isinstance(getattr(i,'default_value',None),float) and (abs(i.default_value-.47)<1e-5 or abs(i.default_value-.35)<1e-5) for i in n.inputs) for n in m.node_tree.nodes)
  assert abs(bsdf.inputs['Roughness'].default_value-.55)<1e-4 or abs(bsdf.inputs['Roughness'].default_value-.73)<1e-4
print('Independent Blender GLB import PASS:',len(meshes),'mesh(es),',sum(len(o.data.polygons) for o in meshes),'faces; embedded RGBA, alpha clip and UVs.')
