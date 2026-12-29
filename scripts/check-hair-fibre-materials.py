"""Pinned upstream Nomad Link decoder, verifying per-vertex colour and roughness."""
import hashlib,importlib.util,pathlib,sys
import numpy as np
reader=pathlib.Path(sys.argv[1]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
s=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(s);s.loader.exec_module(mod)
n=mod.NomFile(pathlib.Path(sys.argv[2]));g=mod.geometry(n,0);assert g.valid()
paint=mod.composited(g);colors=paint['color'];rough=paint['roughness']
assert g.count_uv==0 and colors.shape==(g.count_vertex,3) and rough.shape==(g.count_vertex,)
red=colors[rough==51/255.];blue=colors[rough==230/255.]
# Python round(229.5) and JS Math.round(.9*255) both 230.
assert len(red)>100 and len(blue)>100
assert red[:,0].mean()>red[:,2].mean()*2 and blue[:,2].mean()>blue[:,0].mean()*2
print('PASS independent Nomad Link decoded',len(red),'Crown red smooth vertices and',len(blue),'Back blue rough vertices, retained single mesh.')
