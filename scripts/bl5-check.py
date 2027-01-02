import bpy,json,numpy as np,sys
from pathlib import Path
path=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/bl5/direct.blend'
bpy.ops.wm.open_mainfile(filepath=path,use_scripts=False)
d=json.load(open('/tmp/bl5/browser.json' if path.endswith('browser.blend') else '/tmp/bl5/posed.json'));base=json.load(open('/tmp/bl5/base.json'));ob=bpy.data.objects['GNM Body'];rig=bpy.data.objects['GNM Rig'];m=ob.data
assert len(m.vertices)==37105 and len(m.polygons)==37000 and len(rig.data.bones)==152 and len(ob.vertex_groups)==88
assert [x.name for x in m.shape_keys.key_blocks]==['Basis','Physique','Expression']
assert m.shape_keys.key_blocks['Expression'].relative_key==m.shape_keys.key_blocks['Physique']
for name,key in [('Physique','physique'),('Expression','expression')]:
 k=m.shape_keys.key_blocks[name];v=np.empty(len(m.vertices)*3,dtype=np.float32);k.data.foreach_get('co',v);assert np.array_equal(v,np.asarray(d[key],dtype=np.float32))
dg=bpy.context.evaluated_depsgraph_get();ev=ob.evaluated_get(dg);me=ev.to_mesh();pos=np.empty(len(m.vertices)*3,dtype=np.float32);me.vertices.foreach_get('co',pos);ev.to_mesh_clear()
err=np.abs(pos-np.asarray(d['posed'],dtype=np.float32));print('POSE ERROR',err.max(),np.quantile(err,.95));assert err.max()<1e-5
js=np.asarray(d['jBind']).reshape(-1,3);wt=np.asarray(d['worldT']).reshape(-1,3)
for i,n in enumerate(base['names']):
 assert np.max(np.abs(np.array(rig.data.bones[n].head_local)-js[i]))<1e-6
 assert np.max(np.abs(np.array(rig.pose.bones[n].head)-wt[i]))<1e-5
# Verify exact original weights, including fifth.
for v in m.vertices:
 exp={base['joints'][v.index*5+k]:base['weights'][v.index*5+k] for k in range(5) if base['weights'][v.index*5+k]>0}
 act={g.group:g.weight for g in v.groups}
 assert exp.keys()==act.keys() and all(abs(exp[k]-act[k])<1e-7 for k in exp)
uv=np.empty(len(m.loops)*2,dtype='f4');m.uv_layers.active.data.foreach_get('uv',uv);assert np.array_equal(uv,np.asarray(base['uvs'],dtype='f4').reshape(-1,2)[base['uvFaces']].ravel())
faces=np.empty(len(m.loops),dtype='i4');m.loops.foreach_get('vertex_index',faces);assert np.array_equal(faces,base['quads'])
assert len([x for x in bpy.data.images if x.packed_file])==5
assert not bpy.data.texts and not bpy.data.libraries
print('Packed textures',[(x.name,x.packed_file.size) for x in bpy.data.images if x.packed_file])
# Native FK edits affect current weighted mesh in Blender.
from mathutils import Quaternion
p=rig.pose.bones['left_arm'];p.rotation_quaternion=p.rotation_quaternion@Quaternion((0,0,1),.2);bpy.context.view_layer.update();ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get());me=ev.to_mesh();after=np.empty_like(pos);me.vertices.foreach_get('co',after);ev.to_mesh_clear();assert np.max(np.abs(after-pos))>.01
print('PASS exact original topology, UVs, original weights, packed images, separate shape keys, rest pivots and editable FK')
