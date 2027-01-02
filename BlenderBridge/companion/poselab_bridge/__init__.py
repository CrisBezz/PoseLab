# SPDX-License-Identifier: GPL-3.0-or-later
"""PoseLab's local Blender package importer. Bundles unmodified Nomad Link source."""
bl_info={"name":"PoseLab Blender Bridge","author":"PoseLab","version":(1,0,0),"blender":(4,3,0),"location":"File > Import","category":"Import-Export","description":"Import PoseLab exact layered NOM, groom, materials and rig package"}
import bpy, hashlib, json, zipfile, tempfile, pathlib, base64, zlib, math, struct
import numpy as np
from types import SimpleNamespace
from bpy_extras.io_utils import ImportHelper
from . import nomad_blender_link as nomad
from .curves_import import import_curves

MAX=128*1048576; TOTAL=256*1048576
NAMES={'character':'character.nom','hair':'hair.nom','cloth':'cloth.nom','bodySkin':'body-skin.zip','headSkin':'head-skin.zip','rig':'rig.glb','curves':'curves.json'}
ATLAS=json.loads((pathlib.Path(__file__).parent/'atlas.json').read_text())

def read_zip(path, permitted, limit=TOTAL):
    with zipfile.ZipFile(path) as z:
        infos=z.infolist()
        if len(infos)>16 or len(set(i.filename for i in infos))!=len(infos) or any(i.filename not in permitted or i.file_size<1 or i.file_size>MAX or i.flag_bits&1 for i in infos) or sum(i.file_size for i in infos)>limit:
            raise ValueError("Unexpected or oversized ZIP entries")
        return {i.filename:z.read(i) for i in infos}

def package(path):
    files=read_zip(path,set(NAMES.values())|{'PoseLabBlender.json'})
    if 'PoseLabBlender.json' not in files or len(files['PoseLabBlender.json'])>65536:raise ValueError("Missing package manifest")
    m=json.loads(files.pop('PoseLabBlender.json'))
    if m.get('format')!='PoseLab Blender Package' or m.get('version')!=1 or m.get('up')!='Y' or m.get('units')!='metres' or not isinstance(m.get('roles'),list):raise ValueError("Unsupported package")
    roles={}
    for r in m['roles']:
        role=r.get('role');name=r.get('name')
        if role not in NAMES or name!=NAMES[role] or role in roles or name not in files:raise ValueError("Invalid package component")
        data=files[name]
        if len(data)!=r.get('bytes') or hashlib.sha256(data).hexdigest()!=r.get('sha256'):raise ValueError("Package checksum mismatch")
        roles[role]=data
    if len(roles)!=len(files):raise ValueError("Unlisted package component")
    for role in ('character','hair','cloth'):
        if role not in roles:continue
        data=roles[role]
        if len(data)<72 or data[:12]!=b'Nomad Sculpt' or struct.unpack_from('<I',data,12)[0]!=7:raise ValueError('Invalid NOM header')
        at,length,bin_at,bin_len=struct.unpack_from('<4Q',data,24)
        if not 72<=at<at+length<=bin_at<=bin_at+bin_len<=len(data) or length>8*1048576:raise ValueError('Invalid NOM bounds')
        j=json.loads(data[at:at+length])
        if not isinstance(j.get('meshes'),list) or not 0<len(j['meshes'])<=4096 or sum(m.get('count_vertex',0) for m in j['meshes'])>3000000:raise ValueError('NOM mesh budget exceeded')
    if 'rig' in roles:
        data=roles['rig']
        if len(data)<20 or data[:4]!=b'glTF' or struct.unpack_from('<II',data,4)!=(2,len(data)):raise ValueError('Invalid rig GLB')
        l=struct.unpack_from('<I',data,12)[0]
        if not 0<l<min(len(data)-20,8*1048576):raise ValueError('Invalid rig JSON')
        j=json.loads(data[20:20+l])
        if not j.get('skins') or any(x.get('uri') for x in j.get('buffers',[])+j.get('images',[])):raise ValueError('Rig must be self-contained; no external asset links')
    return roles

def atlas_for(obj):
    if obj.type!='MESH' or not obj.data.uv_layers.active:return None
    m=obj.data; count=len(m.polygons)
    if count not in (37000,17662,19338) or len(m.loops)!=count*4:return None
    v=np.empty(count*4,dtype='<i4');m.loops.foreach_get('vertex_index',v)
    uv=np.empty(count*8,dtype='<f4');m.uv_layers.active.data.foreach_get('uv',uv)
    a=ATLAS.get(hashlib.sha256(v.tobytes()+uv.tobytes()).hexdigest())
    if not a or a['vertices']!=len(m.vertices):return None
    return a

def skin_maps(data,variant):
    import io
    names={'SkinStudio.json','SkinPaint.json','skin-color.1001.png','skin-normal.1001.png','skin-roughness.1001.png','skin-height.1001.png','eyes.png','oral.png'}
    f=read_zip(io.BytesIO(data),names,192*1048576)
    m=json.loads(f['SkinStudio.json'])
    if m.get('format')!='PoseLab GNM skin maps' or m.get('version')!=1 or m.get('model')!='GNM '+variant+' v4':raise ValueError("Skin ZIP atlas mismatch: "+variant)
    if 'SkinPaint.json' in f:raise ValueError('Export baked texture maps ZIP, not an editable paint journal.')
    required=['skin-color.1001.png','skin-normal.1001.png','skin-roughness.1001.png','eyes.png','oral.png']
    for k in required:
        if k not in f or f[k][:8]!=b'\x89PNG\r\n\x1a\n' or len(f[k])>32*1048576:raise ValueError("Invalid skin PNG: "+k)
        if len(f[k])<33 or f[k][12:16]!=b'IHDR':raise ValueError('Invalid PNG header')
        w,h=struct.unpack_from('>II',f[k],16)
        if w!=h or w not in ((512,) if k in ('eyes.png','oral.png') else (2048,4096)):raise ValueError('Unsupported skin PNG dimensions')
    if 'skin-height.1001.png' in f:
        k='skin-height.1001.png';v=f[k]
        if len(v)<33 or v[:8]!=b'\x89PNG\r\n\x1a\n' or v[12:16]!=b'IHDR' or struct.unpack_from('>II',v,16) not in ((2048,2048),(4096,4096)):raise ValueError('Invalid height PNG')
    fac=m.get('factors',{})
    if not all(isinstance(fac.get(k),(float,int)) and math.isfinite(fac[k]) for k in ('normal','roughness')) or not 0<=fac['normal']<=3 or not .15<=fac['roughness']<=1:raise ValueError("Invalid skin factors")
    return f,fac

def pack_image(tmp,name,bytes,linear=False):
    p=tmp/name;p.write_bytes(bytes);im=bpy.data.images.load(str(p),check_existing=False);im.name=name
    if linear:im.colorspace_settings.name='Non-Color'
    im.pack();im.filepath='//'+name
    return im

def make_mats(data,variant,tmp):
    f,fac=skin_maps(data,variant);p=variant+'-';ims={}
    for k in ['skin-color.1001.png','skin-normal.1001.png','skin-roughness.1001.png','eyes.png','oral.png','skin-height.1001.png']:
        if k in f:ims[k]=pack_image(tmp,p+k,f[k],('normal' in k or 'roughness' in k or 'height' in k))
    mats=[]
    def mat(n,col,rough):
        m=bpy.data.materials.new(variant.title()+' · '+n);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=0;mats.append(m);return m,b
    def tex(m,k):
        t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=ims[k];return t
    m,b=mat('Skin',(1,1,1),fac['roughness']);nodes=m.node_tree.nodes;links=m.node_tree.links
    links.new(tex(m,'skin-color.1001.png').outputs['Color'],b.inputs['Base Color'])
    mult=nodes.new('ShaderNodeMath');mult.operation='MULTIPLY';mult.inputs[1].default_value=fac['roughness'];links.new(tex(m,'skin-roughness.1001.png').outputs['Color'],mult.inputs[0]);links.new(mult.outputs[0],b.inputs['Roughness'])
    norm=nodes.new('ShaderNodeNormalMap');norm.inputs['Strength'].default_value=fac['normal'];links.new(tex(m,'skin-normal.1001.png').outputs['Color'],norm.inputs['Color']);links.new(norm.outputs['Normal'],b.inputs['Normal'])
    if 'skin-height.1001.png' in ims:tex(m,'skin-height.1001.png').label='Height reference (not applied)'
    m,b=mat('Eyes',(1,1,1),.26);m.node_tree.links.new(tex(m,'eyes.png').outputs['Color'],b.inputs['Base Color'])
    m,b=mat('Cornea',(1,1,1),.07);b.inputs['Alpha'].default_value=.09
    if hasattr(m,'surface_render_method'):m.surface_render_method='DITHERED'
    elif hasattr(m,'blend_method'):m.blend_method='BLEND'
    m,b=mat('Teeth and gums',(1,1,1),.4);m.node_tree.links.new(tex(m,'oral.png').outputs['Color'],b.inputs['Base Color'])
    mat('Tongue',(.48,.19,.19),.48)
    return mats

def apply_skin(objects,data,variant,tmp):
    matches=[(o,atlas_for(o)) for o in objects]
    matches=[(o,a) for o,a in matches if a and a['variant']==variant]
    if len(matches)!=1:raise ValueError("Skin maps require exactly one original GNM "+variant+" (or split Body) mesh with exact UV corners. No remap or guess.")
    obj,a=matches[0];groups=np.frombuffer(zlib.decompress(base64.b64decode(a['groups'])),dtype='u1').astype(np.int32)
    if len(groups)!=len(obj.data.polygons):raise ValueError("Atlas group count mismatch")
    mats=make_mats(data,variant,tmp)
    obj.data.materials.clear()
    for m in mats:obj.data.materials.append(m)
    obj.data.polygons.foreach_set('material_index',groups)
    obj.data.update();obj['PoseLab skin atlas']=a['layout']
    return obj

def bind_curve_roots(curve_obj,objects):
    # Preserve original positions. Bind only when *all* authored roots are
    # already spatially aligned to one exact, recognised GNM skin surface.
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    from mathutils.geometry import barycentric_transform
    geom=curve_obj.data
    roots=[curve_obj.matrix_world @ geom.attributes['position'].data[c.first_point_index].vector for c in geom.curves]
    if not roots:return False
    dg=bpy.context.evaluated_depsgraph_get();candidates=[]
    for o in objects:
        a=atlas_for(o)
        if not a:continue
        groups=np.frombuffer(zlib.decompress(base64.b64decode(a['groups'])),dtype='u1')
        ev=o.evaluated_get(dg);m=ev.to_mesh()
        try:
            m.calc_loop_triangles()
            verts=[ev.matrix_world@v.co for v in m.vertices]
            tris=[tuple(t.vertices) for t in m.loop_triangles]
            if not tris:continue
            tree=BVHTree.FromPolygons(verts,tris,all_triangles=True)
            out=[];distances=[]
            for root in roots:
                hit,normal,i,dist=tree.find_nearest(root,.006)
                if i is None or dist>.006:break
                t=m.loop_triangles[i]
                if groups[t.polygon_index]!=0:break
                uvs=[Vector((*m.uv_layers.active.data[l].uv,0)) for l in t.loops]
                if (uvs[1]-uvs[0]).cross(uvs[2]-uvs[0]).length<1e-10:break
                uv=barycentric_transform(hit,*[verts[v] for v in tris[i]],*uvs)
                if not all(math.isfinite(x) for x in uv):break
                out.extend((uv.x,uv.y));distances.append(dist)
            if len(out)==len(roots)*2:candidates.append((max(distances),o,out))
        finally:ev.to_mesh_clear()
    if len(candidates)!=1:
        curve_obj['PoseLab scalp binding']='Not bound: roots not uniquely aligned to a GNM skin surface'
        return False
    dist,o,uv=candidates[0]
    attr=geom.attributes.get('surface_uv_coordinate') or geom.attributes.new('surface_uv_coordinate','FLOAT2','CURVE')
    attr.data.foreach_set('vector',np.asarray(uv,dtype=np.float32))
    geom.surface=o;geom.surface_uv_map=o.data.uv_layers.active.name;geom.update_tag()
    curve_obj['PoseLab scalp binding']='Root UV attached; authored positions unchanged (no automatic pose deformation)'
    curve_obj['PoseLab scalp max root distance m']=dist
    return True

def collection(name,parent):
    c=bpy.data.collections.new(name);parent.children.link(c);return c

def import_package(path,context=None):
    context=context or bpy.context
    roles=package(path)
    # Preflight texture files before changing the scene, then scope all imports in a new collection.
    for v in ('body','head'):
        if v+'Skin' in roles:skin_maps(roles[v+'Skin'],v)
    before={o.as_pointer() for o in bpy.data.objects};created=[];root=collection('PoseLab · '+pathlib.Path(path).stem,context.scene.collection)
    try:
        with tempfile.TemporaryDirectory(prefix='poselab-blender-') as d:
            tmp=pathlib.Path(d)
            for role in ('character','hair','cloth'):
                if role not in roles:continue
                f=tmp/NAMES[role];f.write_bytes(roles[role]);c=collection(role.title(),root)
                objs,skipped=nomad.import_nom(SimpleNamespace(collection=c),str(f),environment=False)
                if skipped or not any(o.type=='MESH' for o in objs):raise ValueError("Incomplete "+role+" NOM import")
                created.extend(objs)
            char=created[:]
            for variant in ('body','head'):
                if variant+'Skin' in roles:apply_skin(char,roles[variant+'Skin'],variant,tmp)
            if 'curves' in roles:
                c=collection('Hair curves',root);curves=import_curves(json.loads(roles['curves']),c)
                for curve in curves:bind_curve_roots(curve,char)
                created.extend(curves)
                if 'hair' in roles:c.hide_viewport=True;c.hide_render=True
            if 'rig' in roles:
                f=tmp/NAMES['rig'];f.write_bytes(roles['rig']);c=collection('FK rig alternative',root)
                seen={o.as_pointer() for o in bpy.data.objects}
                bpy.ops.import_scene.gltf(filepath=str(f))
                objects=[o for o in bpy.data.objects if o.as_pointer() not in seen]
                if not any(o.type=='ARMATURE' for o in objects):raise ValueError("Missing FK armature")
                for o in objects:
                    for col in list(o.users_collection):col.objects.unlink(o)
                    c.objects.link(o)
                created+=objects
                if 'character' in roles:c.hide_viewport=True;c.hide_render=True
        if not created:raise ValueError("Empty package")
        context.scene.unit_settings.system='METRIC'
        # Images imported by Nomad Link or explicit GNM material binding are packed.
        for o in created:
            o['PoseLab source']='Local Blender package v1'
        note=bpy.data.texts.new('PoseLab package notes')
        note.write('PoseLab Blender Bridge: exact source quads/UVs and additive shape keys. FK alternative collection is hidden when a baked character is present. Hair curves and geometry are alternatives. Separate components must already share pose and scale. Skin source rights are the artist’s responsibility. GNM Apache-2.0: https://github.com/google/GNM.\n')
        lic=bpy.data.texts.new('PoseLab GNM licence');lic.write((pathlib.Path(__file__).parent/'LICENSE-GNM.txt').read_text())
        return created
    except Exception:
        for o in list(bpy.data.objects):
            if o.as_pointer() not in before:bpy.data.objects.remove(o,do_unlink=True)
        for c in list(root.children):bpy.data.collections.remove(c)
        bpy.data.collections.remove(root)
        raise

class POSELAB_OT_import(bpy.types.Operator,ImportHelper):
    bl_idname='import_scene.poselab_package';bl_label='Import PoseLab Package';bl_options={'REGISTER','UNDO'}
    filename_ext='.zip'
    filter_glob:bpy.props.StringProperty(default='*.zip',options={'HIDDEN'})
    def execute(self,context):
        try:
            objects=import_package(self.filepath,context)
            self.report({'INFO'},f'Imported {len(objects)} PoseLab objects. Save As .blend.')
            return {'FINISHED'}
        except Exception as e:
            self.report({'ERROR'},str(e));return {'CANCELLED'}

def menu(self,context):self.layout.operator(POSELAB_OT_import.bl_idname,text='PoseLab Package (.zip)')
def register():bpy.utils.register_class(POSELAB_OT_import);bpy.types.TOPBAR_MT_file_import.append(menu)
def unregister():bpy.types.TOPBAR_MT_file_import.remove(menu);bpy.utils.unregister_class(POSELAB_OT_import)
