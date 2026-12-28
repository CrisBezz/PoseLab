"""Optional actual independent pinned Nomad Link import:
blender -b -t 2 --python-exit-code 1 --python scripts/check-hair-nom-blender.py -- /path/to/nomad-link/blender /tmp/h4-hair-native.nom
"""
import sys,bpy,pathlib,hashlib
addon_dir=pathlib.Path(sys.argv[sys.argv.index('--')+1]);f=pathlib.Path(sys.argv[sys.argv.index('--')+2])
reader=addon_dir/'nomad_blender_link'/'nom_file.py';assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
sys.path.insert(0,str(addon_dir))
import nomad_blender_link as addon
bpy.ops.wm.read_factory_settings(use_empty=True)
objects,skipped=addon.import_nom(bpy.context,str(f)+'.separate',environment=False)
assert skipped==0 and len(objects)==3
hair=next(o for o in objects if o.name.startswith('HairLab'))
assert len(hair.data.polygons)==72 and len(hair.data.uv_layers)==1
m=hair.data.materials[0];shader=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
assert shader.inputs['Base Color'].is_linked and shader.inputs['Alpha'].is_linked
assert abs(shader.inputs['Roughness'].default_value-.55)<1e-4
images=[n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]
assert len(images)==2 and all(tuple(i.size)==(1024,512) for i in images)
expected={hashlib.sha256(pathlib.Path(str(f)+'.'+s+'.png').read_bytes()).hexdigest() for s in ['colour','opacity']}
assert expected=={hashlib.sha256(i.packed_file.data).hexdigest() for i in images}
assert [k.name for k in hair.data.shape_keys.key_blocks]==['Basis','HAIR POSE']
assert [[k.name for k in o.data.shape_keys.key_blocks] for o in objects]==[['Basis','BODY POSE'],['Basis','BODY POSE','EXPRESSION'],['Basis','HAIR POSE']]
print('Actual pinned Nomad Link Blender importer PASS: linked base colour and opacity, both original embedded texture bytes, UVs, roughness and three independent editable objects/layers.')
