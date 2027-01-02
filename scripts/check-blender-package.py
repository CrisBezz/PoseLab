"""Actual Blender 4.3+ cold-reopen checks for BL1–BL4 native output."""
import bpy,sys,pathlib,zipfile,hashlib,numpy as np
folder=pathlib.Path(sys.argv[sys.argv.index('--')+1])
def open(name):bpy.ops.wm.open_mainfile(filepath=str(folder/(name+'.blend')))
def shapes(obj):return [k.name for k in obj.data.shape_keys.key_blocks]
def packed(name):
 return {hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.packed_file}
def maps(variant,preset):
 with zipfile.ZipFile(folder/(variant+'-'+preset+'.zip')) as z:return {hashlib.sha256(z.read(k)).hexdigest() for k in z.namelist() if k.endswith('.png')}
open('body');obj=next(o for o in bpy.data.objects if o.get('PoseLab skin atlas')=='body')
assert len(obj.data.vertices)==37105 and len(obj.data.polygons)==37000 and len(obj.data.uv_layers)==1
assert shapes(obj)==['Basis','PHYSIQUE','BODY POSE'];assert len(obj.data.materials)==5 and maps('body','light')<=packed('body')
assert any(c.name.startswith('FK rig alternative') and c.hide_viewport and c.hide_render for c in bpy.data.collections);assert any(o.type=='ARMATURE' for o in bpy.data.objects)
for label,vals in [('base',(0,0)),('shape',(1,0)),('pose',(1,1))]:
 for k,v in zip(obj.data.shape_keys.key_blocks[1:],vals):k.value=v
 bpy.context.view_layer.update();ev=obj.evaluated_get(bpy.context.evaluated_depsgraph_get());m=ev.to_mesh();arr=np.empty(len(m.vertices)*3,dtype='f4');m.vertices.foreach_get('co',arr);ev.to_mesh_clear()
 target=np.fromfile(folder/('body.nom.'+label),dtype='<f4').reshape(-1,3)[:,[0,2,1]];target[:,1]*=-1
 assert np.max(np.abs(arr.reshape(-1,3)-target))<3e-7
open('assembly')
body=next(o for o in bpy.data.objects if o.get('PoseLab skin atlas')=='split');head=next(o for o in bpy.data.objects if o.get('PoseLab skin atlas')=='head')
assert len(body.data.vertices)==19394 and len(head.data.vertices)==17821
assert shapes(body)==['Basis','BODY POSE'] and shapes(head)==['Basis','BODY POSE','EXPRESSION']
assert maps('body','light')|maps('head','deep')<=packed('assembly')
fib=next(o for o in bpy.data.objects if o.type=='MESH' and 'Blender Fibres' in o.name)
assert len(fib.data.polygons)==984 and len(fib.data.uv_layers)==1 and len(fib.data.color_attributes)>0
cur=next(o for o in bpy.data.objects if o.type=='CURVES');assert len(cur.data.curves)==12 and len(cur.data.points)==252
assert cur.data.attributes.get('radius') and cur.data.attributes.get('root_to_tip') and cur.data.attributes.get('hair_colour')
open('cards')
hair=next(o for o in bpy.data.objects if 'HairLab Hair Cards' in o.name);assert shapes(hair)==['Basis','HAIR POSE'] and len(hair.data.uv_layers)==1
assert {hashlib.sha256((folder/('assembly.nom.'+x+'.png')).read_bytes()).hexdigest() for x in ('colour','opacity')}<=packed('cards')
print('BL1–BL4 native .blend cold reopen: exact layer endpoints, quads, five region materials, texture bytes, UV fibres, Curves, rig alternative and card pose.')

open('head');obj=next(o for o in bpy.data.objects if o.get('PoseLab skin atlas')=='head');assert shapes(obj)==['Basis','HEAD FIT','EXPRESSION']
for label,vals in [('base',(0,0)),('fit',(1,0)),('expression',(1,1))]:
 for k,v in zip(obj.data.shape_keys.key_blocks[1:],vals):k.value=v
 bpy.context.view_layer.update();ev=obj.evaluated_get(bpy.context.evaluated_depsgraph_get());m=ev.to_mesh();arr=np.empty(len(m.vertices)*3,dtype='f4');m.vertices.foreach_get('co',arr);ev.to_mesh_clear()
 target=np.fromfile(folder/('head.'+label),dtype='<f4').reshape(-1,3)[:,[0,2,1]];target[:,1]*=-1
 assert np.max(np.abs(arr.reshape(-1,3)-target))<3e-7
open('bound');o=next(o for o in bpy.data.objects if o.type=='CURVES');assert o.data.surface and o.data.attributes.get('surface_uv_coordinate') and o['PoseLab scalp max root distance m']<.006 and len(o.data.curves)==128
open('cloth');o=next(o for o in bpy.data.objects if o.type=='MESH');assert len(o.data.vertices)==312 and len(o.data.polygons)==288 and len(o.data.uv_layers)==1
print('Official standalone Head shape endpoints, 128 attached scalp roots, imported quad garment native reopen PASS')
