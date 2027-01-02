"""Blender background script: blender -b char.blend -P vitruvian_extract.py.
No author Python scripts auto-run. Actual source mesh and UDIM UVs only.
"""
import bpy,numpy as np,os
from pathlib import Path
D=Path(os.environ.get('VITRUVIAN_DIR','/tmp/vit'))
o=bpy.data.objects['cm_vitruvian'];m=o.data
if not o.users_collection:bpy.context.scene.collection.objects.link(o)
bpy.context.view_layer.objects.active=o
if o.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
p=np.array([o.matrix_world@v.co for v in m.vertices])[:,[0,2,1]]*np.array([1,1,-1]);m.calc_loop_triangles()
t=np.array([list(f.vertices) for f in m.loop_triangles]);inds=np.array([list(f.loops) for f in m.loop_triangles]);uv=np.array([x.vector for x in m.uv_layers['VitruvianUV.UDIM'].uv]);mi=np.array([f.material_index for f in m.loop_triangles])
assert len(p)==37436 and len(t)==74844 and len(uv)==149688
np.savez(D/'donor.npz',p=p,t=t,uv=uv,inds=inds,mi=mi)
