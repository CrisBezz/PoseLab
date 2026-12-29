"""Independent v1 CARD fixture positioned at genuine GNM crown.
Written with struct/zlib, not a capture from proprietary Sisir.exe."""
from pathlib import Path
import struct,zlib,gzip,json,sys
folder=Path(sys.argv[1]);folder.mkdir(parents=True,exist_ok=True)
def pad(b):return b+b'\0'*(-len(b)%8)
def chunk(tag,index,flags,data):return struct.pack('<4sIIIQ',tag,index,flags,zlib.crc32(data)&0xffffffff,len(data))+pad(data)
def block(p,n,uv,faces):
    corners=[i for f in faces for i in f];header=struct.pack('<4I',len(p),len(faces),len(corners),0)
    arrays=[struct.pack('<'+'f'*sum(map(len,x)),*(q for a in x for q in a)) for x in [p,n,uv]]
    arrays.extend([struct.pack('<'+'I'*len(faces),*(len(f) for f in faces)),struct.pack('<'+'I'*len(corners),*corners)])
    for a in arrays:header=pad(header)+a
    return header
source=gzip.decompress((Path(__file__).resolve().parents[1]/'HairLab/gnm-head.bin.gz').read_bytes())
pts=list(struct.iter_unpack('<fff',source[:17821*12]));x,y,z=max(pts,key=lambda x:x[1])
p=[(x-.019,y+.004,z+.015),(x+.019,y+.004,z+.015),(x+.022,y+.075,z+.025),(x-.022,y+.075,z+.025),(x+.004,y+.125,z+.035)]
n=[(0.,0.,1.)]*5;uv=[(.1,.05),(.9,.05),(.95,.6),(.05,.6),(.45,.95)]
raw=block(p,n,uv,[(0,1,2,3),(3,2,4)])
smooth=block([(*a[:2],a[2]+.011) for a in p],n,uv,[(0,1,2),(0,2,3),(3,2,4)])
side=block([(a[0]+.065,a[1]-.045,a[2]) for a in p],n,uv,[(0,1,2,3),(3,2,4)])
hidden=block([(a[0]-.065,a[1]-.045,a[2]) for a in p],n,uv,[(0,1,2,3),(3,2,4)])
meta={'formatVersion':1,'sisirVersion':'1.3.0','source':'fixture-only.sir','sceneName':'Baked card fixture','units':'m','upAxis':'y','guideLayers':[],'hairSets':[],'cardLayers':[{'name':'Painted crown','objectName':'Crown cards','visible':True,'color':[.3,.4,.6],'folders':[],'uvId':0,'facesRaw':2,'facesSmooth':3,'chunk':0},{'name':'Colour side','objectName':'Side cards','visible':True,'color':[.12,.65,.35],'folders':[],'uvId':-1,'facesRaw':2,'facesSmooth':0,'chunk':1},{'name':'Hidden parent','objectName':'Hidden cards','visible':True,'color':[.9,.2,.1],'folders':[{'name':'Hidden','visible':False}],'uvId':-1,'facesRaw':2,'facesSmooth':0,'chunk':2}],'cardMaterials':[{'colorTexture':'card_textures/crown-colour.png','maskTexture':'card_textures/crown-mask.png','normalTexture':'card_textures/crown-normal.png','baseColorTint':[1,.5,.9],'roughness':.65,'alphaCutoff':.5}]}
parts=[chunk(b'META',0,0,json.dumps(meta).encode()),chunk(b'CARD',0,0,raw),chunk(b'CARD',0,1,smooth),chunk(b'CARD',1,0,side),chunk(b'CARD',2,0,hidden)]
data=struct.pack('<8sIIQQ',b'SIRBAKE\0',1,len(parts),0,0)+b''.join(parts)
(folder/'gnm-cards.sirbake').write_bytes(data)
bad=bytearray(data);bad[-12]^=1;(folder/'bad.sirbake').write_bytes(bad)
def wrong_blob():
    b=bytearray(raw);at=16
    for count in [len(p)*3,len(p)*3,len(p)*2]:at=(at+7)//8*8+count*4
    at=(at+7)//8*8;struct.pack_into('<I',b,at,5)
    q=[parts[0],chunk(b'CARD',0,0,bytes(b)),*parts[2:]]
    return struct.pack('<8sIIQQ',b'SIRBAKE\0',1,len(q),0,0)+b''.join(q)
(folder/'bad-face.sirbake').write_bytes(wrong_blob())
def png(path,pixels,w,h):
    def ch(tag,data):return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
    rows=b''.join(b'\0'+pixels[y*w*4:(y+1)*w*4] for y in range(h))
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>2I5B',w,h,8,6,0,0,0))+ch(b'IDAT',zlib.compress(rows))+ch(b'IEND',b''))
w,h=16,8
color=bytes(v for j in range(h) for i in range(w) for v in (220,70+3*j,34+4*i,255))
mask=bytes(v for j in range(h) for i in range(w) for v in (255 if i>=w//2 else 0,)*3+(255,))
png(folder/'crown-colour.png',color,w,h);png(folder/'crown-mask.png',mask,w,h)
(folder/'asset.json').write_text(json.dumps({'width':w,'height':h,'color':list(color),'mask':list(mask)}))
(folder/'geometry.json').write_text(json.dumps({'p':p,'n':n,'uv':uv,'faces':[[0,1,2,3],[3,2,4]]}))
print('Created independent CARD fixture and local colour/mask in',folder)
