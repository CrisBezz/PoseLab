// Independent CARD reader of the public Sisir v1 interchange contract
// Rick-Barber/Sisir-Plugins MIT 9175a83: src/SirBakeFormat.h, docs/HOW_IT_WORKS.md.
// Geometry is static; this does not reconstruct proprietary card spines.
import {readSirBakeChunks} from './sirbake-guides.js?v=H41.0';
const align8=n=>Math.ceil(n/8)*8;
const fail=m=>{throw Error(m)};
export const SIR_CARD_LIMITS=Object.freeze({layers:128,vertices:250000,faces:250000,sourceVertices:500000,sourceFaces:500000});
const name=(s,fallback)=>typeof s==='string'&&s.trim()?s.replace(/[\u0000-\u001f\u007f]/g,'_').trim().slice(0,96):fallback;
const range=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const srgb=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const unsrgb=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
const vector=(v,fallback)=>v===undefined?fallback:Array.isArray(v)&&v.length===3&&v.every(x=>range(x,0,1))?v.slice():fail('Invalid Sisir card material colour.');
const scalar=(v,fallback)=>v===undefined?fallback:range(v,0,1)?v:fail('Invalid Sisir card material scalar.');
export function assetPath(path=''){
 if(path==='')return '';
 if(typeof path!=='string'||path.length>512||/[\u0000-\u001f\u007f:?*%]/.test(path))fail('Invalid Sisir texture path.');
 const a=path.replaceAll('\\','/').split('/');
 if(a.some(x=>!x||x==='.'||x==='..'))fail('Unsafe Sisir texture path; use relative asset names.');
 return a.join('/');
}
const assetName=path=>path.split('/').at(-1).toLowerCase();
function cardLook(layer,materials){
 const id=layer.uvId;
 if(!Number.isInteger(id)||id< -1||id>=materials.length)fail('Sisir card material index out of range.');
 const m=id>=0?materials[id]:{};
 if(!m||typeof m!=='object'||Array.isArray(m))fail('Invalid Sisir card material.');
 const paths={color:assetPath(m.colorTexture),mask:assetPath(m.maskTexture)};
 const ignored=['roughnessTexture','normalTexture','aoTexture','metalnessTexture','depthTexture'].filter(k=>typeof m[k]==='string'&&m[k]);
 // Host-reader approximation to the original hair roughness in standard GGX.
 const rough=scalar(m.roughness,.35),roughness=Math.max(.2,Math.min(1,.70505*rough-.117104*rough*rough+.0259047*rough*rough*rough));
 return {id,paths,ignored,roughness,cutoff:scalar(m.alphaCutoff,.5),fallback:vector(layer.color,[.8,.8,.8]),tint:vector(m.baseColorTint,[1,1,1]).map(srgb)};
}
function parseCard(payload){
 if(payload.length<16)fail('Truncated Sisir CARD header.');
 const d=new DataView(payload.buffer,payload.byteOffset,payload.byteLength),n=d.getUint32(0,true),f=d.getUint32(4,true),c=d.getUint32(8,true);
 if(!n&&!f&&!c&&payload.length===16)return null;
 if(n<3||n>SIR_CARD_LIMITS.vertices||!f||f>SIR_CARD_LIMITS.faces||c<f*3||c>f*4)fail('Sisir card geometry exceeds bounded tri/quad limits.');
 let at=16;
 function arr(Type,len,float){
  at=align8(at);if(at+len*4>payload.length)fail('Truncated Sisir CARD array.');
  const out=new Type(len);for(let i=0;i<len;i++)out[i]=float?d.getFloat32(at+i*4,true):d.getUint32(at+i*4,true);
  at+=len*4;return out;
 }
 const positions=arr(Float32Array,n*3,true),normals=arr(Float32Array,n*3,true),uvs=arr(Float32Array,n*2,true),sizes=arr(Uint32Array,f,false),corners=arr(Uint32Array,c,false);
 if(at!==payload.length||!positions.every(x=>range(x,-10,10))||!uvs.every(x=>range(x,-64,64))||!normals.every(x=>range(x,-1.01,1.01)))fail('Invalid Sisir CARD coordinate, normal, UV or payload length.');
 for(let i=0;i<n*3;i+=3){const len=Math.hypot(normals[i],normals[i+1],normals[i+2]);if(len<.99||len>1.01)fail('Sisir CARD normal must be a unit vector.');}
 const faceOffsets=new Uint32Array(f+1);let t=0;
 for(let i=0;i<f;i++){
  const size=sizes[i];if(size!==3&&size!==4)fail('Sisir CARD face must be a triangle or quad.');
  const o=faceOffsets[i];faceOffsets[i+1]=o+size;if(faceOffsets[i+1]>c)fail('Invalid Sisir CARD corner count.');
  const ids=corners.subarray(o,o+size);if(ids.some(x=>x>=n)||new Set(ids).size!==size)fail('Sisir CARD index out of range or degenerate face.');
  t+=size===3?1:2;
 }
 if(faceOffsets[f]!==c)fail('Sisir CARD face sizes do not match corners.');
 const triangles=new Uint32Array(t*3);let i=0;
 for(let f=0;f<sizes.length;f++){const o=faceOffsets[f],a=corners[o],b=corners[o+1],c=corners[o+2];triangles.set([a,b,c],i);i+=3;if(sizes[f]===4){triangles.set([a,c,corners[o+3]],i);i+=3}}
 return {positions,normals,uvs,faceOffsets,corners,triangles};
}
export function parseSirBakeCards(bytes,{variant='raw'}={}){
 if(!['raw','smooth'].includes(variant))fail('Choose Raw or Smooth Sisir cards.');
 const {meta,chunks}=readSirBakeChunks(bytes),layers=meta.cardLayers,materials=meta.cardMaterials??[];
 if(!Array.isArray(layers)||layers.length>SIR_CARD_LIMITS.layers||!Array.isArray(materials)||materials.length>SIR_CARD_LIMITS.layers)fail('Invalid or oversize Sisir card layers/materials.');
 const records=new Map(),available=[],ignored={guides:0,hair:0,other:0};
 layers.forEach((l,i)=>{
  if(!l||typeof l.name!=='string'||typeof l.visible!=='boolean'||!Number.isInteger(l.chunk)||l.chunk< -1||!Number.isInteger(l.facesRaw)||l.facesRaw<0||!Number.isInteger(l.facesSmooth)||l.facesSmooth<0||l.chunk<0&&(l.facesRaw||l.facesSmooth)||l.folders!==undefined&&(!Array.isArray(l.folders)||l.folders.some(x=>!x||typeof x.visible!=='boolean')))fail('Invalid Sisir card layer metadata.');
  const m=cardLook(l,materials);if(l.chunk<0)return;if(records.has(l.chunk))fail('Duplicate Sisir card layer metadata.');
  records.set(l.chunk,{name:name(l.objectName,name(l.name,'Sisir card '+(i+1))),layerName:name(l.name,'Card '+(i+1)),shown:l.visible&&(!l.folders||l.folders.every(x=>x.visible)),rawCount:l.facesRaw,smoothCount:l.facesSmooth,look:m,raw:null,smooth:null,seen:new Set()});
 });
 let totalV=0,totalF=0;
 for(const {tag,index,flags,payload} of chunks){
  if(tag!=='CARD'){if(tag==='GUID')ignored.guides++;else if(tag==='HAIR')ignored.hair++;else ignored.other++;continue;}
  const layer=records.get(index),kind=flags===1?'smooth':'raw';
  if(!layer||(flags!==0&&flags!==1)||layer.seen.has(kind))fail('Unknown or duplicate Sisir CARD variant.');
  layer.seen.add(kind);const mesh=parseCard(payload),f=mesh?mesh.faceOffsets.length-1:0;
  if(f!==layer[kind+'Count'])fail('Sisir CARD face count does not match metadata.');
  if(mesh){totalV+=mesh.positions.length/3;totalF+=f;if(totalV>SIR_CARD_LIMITS.sourceVertices||totalF>SIR_CARD_LIMITS.sourceFaces)fail('Sisir card source exceeds 500k vertices/faces including hidden variants.');}
  layer[kind]=mesh;
 }
 let skippedHidden=0,skippedVariant=0,vertices=0,faces=0;
 for(const [index,l] of records){
  for(const kind of ['raw','smooth'])if(l[kind+'Count']&&!l.seen.has(kind))fail('Sisir bake is missing a declared CARD chunk.');
  if(!l.shown){if(l.raw||l.smooth)skippedHidden++;continue;}
  const mesh=l[variant];if(!mesh){if(l.raw||l.smooth)skippedVariant++;continue;}
  vertices+=mesh.positions.length/3;faces+=mesh.faceOffsets.length-1;available.push({index,name:l.name,layerName:l.layerName,look:l.look,...mesh});
 }
 if(vertices>SIR_CARD_LIMITS.vertices||faces>SIR_CARD_LIMITS.faces)fail('Visible Sisir cards exceed 250k vertices/faces. Bake a smaller selection.');
 if(!available.length)fail('No visible '+variant+' baked CARD geometry; choose the other variant or show layers in Sisir.');
 return {layers:available,vertices,faces,skippedHidden,skippedVariant,ignored,variant};
}
export function requiredCardAssets(bake){const required=new Set();for(const l of bake.layers)for(const p of Object.values(l.look.paths))if(p)required.add(p);return [...required];}
export function matchCardFiles(paths,files){
 const out=new Map(),names=new Map();
 for(const path of paths){const name=assetName(path);if(names.has(name)&&names.get(name)!==path)fail('Two Sisir asset paths have the same filename; use unique source filenames.');names.set(name,path);}
 for(const file of files){const path=names.get(file.name.toLowerCase());if(!path)continue;if(out.has(path))fail('Select only one local file for each Sisir texture filename.');out.set(path,file);}
 return out;
}
export function combineCardPixels(look,color,mask){
 const width=color?.width??mask?.width??1,height=color?.height??mask?.height??1,n=width*height;
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>2048||height>2048||n>4194304||[color,mask].filter(Boolean).some(x=>x.width!==width||x.height!==height||x.pixels.length!==n*4))fail('Sisir colour and mask need matching dimensions up to 2048 × 2048.');
 const rgba=new Uint8Array(n*4),cutout=new Uint8Array(n*4),fallback=look.fallback.map(x=>Math.round(255*unsrgb(x)));
 for(let i=0;i<n*4;i+=4){
  for(let k=0;k<3;k++)rgba[i+k]=color?color.pixels[i+k]:fallback[k];
  const alpha=mask?Math.round(mask.pixels[i]*.2126+mask.pixels[i+1]*.7152+mask.pixels[i+2]*.0722):color?.pixels[i+3]??255;
  rgba[i+3]=alpha;const c=alpha/255>=look.cutoff?255:0;cutout.fill(c,i,i+4);
 }
 return {width,height,rgba,cutout,tint:color?look.tint:[1,1,1]};
}
