# Build a native reference template with exact canonical GNM mesh and all weights.
# Run inside Blender 4.3.2 after scripts/bl5-data.mjs.
import bpy, json, math, pathlib, sys
from mathutils import Vector, Matrix
import numpy as np
root=pathlib.Path.cwd(); p=json.load(open('/tmp/bl5/base.json')); posed=json.load(open('/tmp/bl5/posed.json'))
pts=np.asarray(p['vertices'],dtype=np.float32).reshape(-1,3); joints=np.asarray(p['jBind']).reshape(-1,3)
faces=np.asarray(p['quads']).reshape(-1,4); uvs=np.asarray(p['uvs'],dtype=np.float32).reshape(-1,2); uvfaces=np.asarray(p['uvFaces'])
names=p['names']+['Skin_'+p['names'][c]+'_'+str(d) for d,c in enumerate(p['rigCtrl'])]; ctrls=list(range(64))+p['rigCtrl']; parents=p['parents']+p['rigCtrl']
bpy.ops.wm.read_factory_settings(use_empty=True)
m=bpy.data.meshes.new('GNM Body v4');m.from_pydata(pts.tolist(),[],faces.tolist());m.update()
ob=bpy.data.objects.new('GNM Body',m);bpy.context.collection.objects.link(ob)
uv=m.uv_layers.new(name='GNM UV');uv.data.foreach_set('uv',uvs[uvfaces].ravel())
for poly in m.polygons:poly.use_smooth=True
for n in ['Basis','Physique','Expression']:
    k=ob.shape_key_add(name=n);k.value=0 if n=='Basis' else 1
    if n=='Expression':k.relative_key=ob.data.shape_keys.key_blocks['Physique']
a=bpy.data.armatures.new('Original GNM skeleton');rig=bpy.data.objects.new('GNM Rig',a);bpy.context.collection.objects.link(rig);rig.show_in_front=True
bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
for i,name in enumerate(names):
    c=ctrls[i];head=Vector(joints[c]);children=[k for k,v in enumerate(p['parents']) if v==c];par=parents[i]
    if children:
        child=max(children,key=lambda k:np.linalg.norm(joints[k]-joints[c]));direction=Vector(joints[child]-joints[c])
    elif par>=0:direction=Vector(joints[c]-joints[p['parents'][c]])*.45 if p['parents'][c]>=0 else Vector((0,.04,0))
    else:direction=Vector((0,.04,0))
    if direction.length<.004:direction=Vector((0,.012,0))
    if i>=64:direction=direction.normalized()*.018
    b=a.edit_bones.new(name);b.head=head;b.tail=head+direction;b.use_deform=i>=64
    if par>=0:b.parent=a.edit_bones[names[par]]
bpy.ops.object.mode_set(mode='OBJECT')
control=a.collections.new('GNM controls');deform=a.collections.new('GNM skin joints')
for i,n in enumerate(names):
    b=a.bones[n];(control if i<64 else deform).assign(b)
    pb=rig.pose.bones[n];pb.rotation_mode='QUATERNION'
deform.is_visible=False
for d in range(88):ob.vertex_groups.new(name=names[64+d])
for i in range(len(pts)):
    for k in range(5):
        w=p['weights'][i*5+k];j=p['joints'][i*5+k]
        if w>0:ob.vertex_groups[j].add([i],w,'REPLACE')
mod=ob.modifiers.new('GNM original sparse skin weights','ARMATURE');mod.object=rig;mod.use_deform_preserve_volume=False
for o in (ob,rig):o.rotation_euler=(math.pi/2,0,0)
# Parent is unnecessary, the armature and mesh transforms agree.
# Material slots use the canonical anatomical polygons (same original UVs).
sys.path.insert(0,str(root/'BlenderBridge/companion'))
from poselab_bridge import make_mats
import zipfile,io,gzip,struct
z=io.BytesIO()
with zipfile.ZipFile(z,'w') as out:
    out.writestr('SkinStudio.json',json.dumps({'format':'PoseLab GNM skin maps','version':1,'model':'GNM body v4','factors':{'normal':1.,'roughness':.65}}))
    for dst,src in [('skin-color.1001.png','light-body-color.png'),('skin-normal.1001.png','light-body-normal.png'),('skin-roughness.1001.png','light-body-roughness.png'),('eyes.png','eye-brown.png'),('oral.png','oral-color.png')]:out.writestr(dst,(root/'SkinStudio/assets'/src).read_bytes())
mats=make_mats(z.getvalue(),'body',pathlib.Path('/tmp/bl5'));print('mats',len(mats))
for mat in mats:m.materials.append(mat)
data=gzip.decompress((root/'SkinStudio/assets/body.bin.gz').read_bytes());_,nv,nf,nu=struct.unpack_from('<4I',data);groups=np.frombuffer(data,dtype='u1',count=nf,offset=16+nv*12+nf*8+nu*8+nf*16)
m.polygons.foreach_set('material_index',groups.astype(np.int32))
bpy.context.scene.unit_settings.system='METRIC';bpy.context.scene.unit_settings.length_unit='METERS'
for o in bpy.context.selected_objects:o.select_set(False)
ob.select_set(True);rig.select_set(True);bpy.context.view_layer.objects.active=rig
for screen in bpy.data.screens:
    for ar in screen.areas:
        if ar.type=='VIEW_3D':
            ar.spaces.active.region_3d.view_location=(0,0,.9);ar.spaces.active.region_3d.view_distance=2.65
            ar.spaces.active.region_3d.view_rotation=(.7071068,.7071068,0,0)
rig['PoseLab rig']='64 FK controls; 88 original weighted GNM deformation joints. Initial GNM twist preserved; later FK edits do not rerun PoseLab twist solver.'
ob['PoseLab shape keys']='Physique and Expression are independent mesh offsets. Armature rest joints match exported physique.'
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath='/tmp/bl5/template.blend',compress=False)
# Record original actual bone orientation and rest values for the safe patch layout.
def arr(x):return list(x)
def mat(x):return [float(v) for row in x for v in row]
meta=[]
for i,n in enumerate(names):
    b=a.bones[n];pb=rig.pose.bones[n];meta.append(dict(name=n,control=ctrls[i],parent=parents[i],mat=mat(b.matrix_local),head=arr(b.head_local),tail=arr(b.tail_local),relhead=arr(b.head),reltail=arr(b.tail),relmat=mat(b.matrix),length=b.length))
json.dump(meta,open('/tmp/bl5/bones.json','w'))
