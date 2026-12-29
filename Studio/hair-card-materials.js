// Shared card-only material/UV ownership. Keep the canonical Body guide schema intact:
// sparse metadata follows guide IDs and is cleared when a style is replaced.
import {GROUPS,collectCards} from './hair-cards.js?v=H19.0';
import {atlasUVs,tileFor,ATLAS_WIDTH,ATLAS_HEIGHT} from './hair-appearance.js?v=H4.0';
import {buildTexturedHairGLB} from './hair-textured-glb.js?v=H4.0';
import {texturedHairNOM,appendTexturedHairNOM,hairCutoutPixels} from './hair-nom.js?v=H4.0';
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const range=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
export function validateCardMaterials(source={}){
 if(!object(source))throw Error('Invalid card material layers.');
 const out={};
 for(const [name,fields] of Object.entries(source)){
  if(!GROUPS.includes(name)||!object(fields))throw Error('Invalid card material layer.');
  const local={};
  for(const [key,v] of Object.entries(fields)){
   if(key==='tint'&&typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))local.tint=v.toLowerCase();
   else if(key==='roughness'&&range(v,.15,1)||key==='cutoff'&&range(v,.05,.95))local[key]=v;
   else throw Error('Invalid card material '+key+'.');
  }
  if(Object.keys(local).length)out[name]=local;
 }
 return out;
}
export function cardMaterialFor(appearance,overrides,name){
 const l=overrides[name]??{};
 return {tint:l.tint??'#ffffff',roughness:l.roughness??appearance.roughness,cutoff:l.cutoff??appearance.cutoff};
}
// Rectangle in source PNG pixels, upper left origin, edges inclusive/exclusive.
// Inset by half a texel at sampling time. Minimum 4×4 pixels.
export function validateUVRect(rect){
 if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isInteger)||rect[0]<0||rect[1]<0||rect[2]>ATLAS_WIDTH||rect[3]>ATLAS_HEIGHT||rect[2]-rect[0]<4||rect[3]-rect[1]<4)throw Error('Choose a UV rectangle at least 4 × 4 pixels inside the atlas.');
 return rect.slice();
}
export function validateCardUVRegions(source={},guides=[]){
 if(!object(source))throw Error('Invalid custom card UV regions.');
 const ids=new Set(guides.map(g=>String(g.id))),result={};
 for(const [id,rect] of Object.entries(source)){
  if(!ids.has(id))throw Error('Custom UV region references an unknown card.');
  result[id]=validateUVRect(rect);
 }
 return result;
}
export function pruneCardUVRegions(source,guides){
 const ids=new Set(guides.map(g=>String(g.id)));
 return Object.fromEntries(Object.entries(source).filter(([id])=>ids.has(id)));
}
export function assignUVRegions(source,guides,{scope,group,selected,hidden,rect}){
 if(!['selected','layer','all'].includes(scope))throw Error('Invalid UV assignment scope.');
 rect=rect===null?null:validateUVRect(rect);
 const out={...source};let count=0;
 for(const g of guides){
  if(hidden.includes(g.group)||!(scope==='all'||scope==='layer'&&g.group===group||scope==='selected'&&g.id===selected))continue;
  count++;if(rect===null)delete out[g.id];else out[g.id]=rect.slice();
 }
 return {regions:out,count};
}
export function cardAtlasUVs(uv,g,regions={}){
 const r=regions[g.id];
 if(!r)return atlasUVs(uv,tileFor(g));
 const [x,y,X,Y]=validateUVRect(r),out=Float32Array.from(uv);
 for(let i=0;i<out.length;i+=2){
  out[i]=(x+.5+out[i]*(X-x-1))/ATLAS_WIDTH;
  out[i+1]=1-(Y-.5-out[i+1]*(Y-y-1))/ATLAS_HEIGHT;
 }
 return out;
}
export function collectStyledCards(guides,hidden,{atlas=false,regions={}}={}){
 const mesh=collectCards(guides,hidden,{atlas});
 if(!atlas||!Object.keys(regions).length)return mesh;
 // Geometry and face groups stay owned by the original collector. It appends
 // (segments+1)*3 vertices per guide, ordered by layer, then original source order.
 let index=0;
 for(const name of mesh.groups)for(const g of guides.filter(g=>g.group===name)){
  const vertexCount=(g.segments+1)*3;
  if(Object.hasOwn(regions,g.id)){
   const local=new Float32Array(vertexCount*2);
   for(let i=0;i<=g.segments;i++)for(let j=0;j<3;j++){local[(i*3+j)*2]=j/2;local[(i*3+j)*2+1]=1-i/g.segments}
   mesh.uvs.set(cardAtlasUVs(local,g,regions),index);
  }
  index+=vertexCount*2;
 }
 if(index!==mesh.uvs.length)throw Error('Unexpected hair UV layout.');
 return mesh;
}
const decode=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const encode=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export const linearTint=hex=>[1,3,5].map(i=>decode(parseInt(hex.slice(i,i+2),16)/255));
export function tintedCardPixels(pixels,tint){
 // Three.js multiplies linear texture by linear material tint. Native NOM
 // receives baked source RGB with the exact original alpha, before cutoff.
 if(tint==='#ffffff')return pixels;
 const factors=linearTint(tint),out=pixels.slice(),tables=factors.map(f=>Uint8Array.from({length:256},(_,v)=>Math.round(255*encode(decode(v/255)*f))));
 for(let i=0;i<out.length;i+=4)for(let k=0;k<3;k++)out[i+k]=tables[k][pixels[i+k]];
 return out;
}
export function buildStyledCardGLB(mesh,png,appearance,overrides,positions=mesh.positions){
 const orig=buildTexturedHairGLB(mesh,positions,png,appearance);
 if(!mesh.groups.some(name=>overrides[name]))return orig;
 const bytes=orig.bytes,d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=d.getUint32(12,true),bin=bytes.subarray(28+n),j=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)));
 for(const m of j.materials){
  const a=cardMaterialFor(appearance,overrides,m.name);
  m.alphaCutoff=a.cutoff;m.pbrMetallicRoughness.roughnessFactor=a.roughness;m.pbrMetallicRoughness.baseColorFactor=[...linearTint(a.tint),1];
 }
 const raw=new TextEncoder().encode(JSON.stringify(j)),len=Math.ceil(raw.length/4)*4,size=28+len+bin.length;
 if(size>128*1024*1024)throw Error('Hair GLB exceeds 128 MiB.');
 const out=new Uint8Array(size),v=new DataView(out.buffer);
 v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,size,true);v.setUint32(12,len,true);v.setUint32(16,0x4e4f534a,true);out.fill(32,20,20+len);out.set(raw,20);v.setUint32(20+len,bin.length,true);v.setUint32(24+len,0x004e4942,true);out.set(bin,28+len);
 return {...orig,bytes:out};
}
// Mesh groups are contiguous, exactly as collectCards emits them. Native NOM
// material lives per object rather than face. Slice original topology/UVs
// and preserve posed and neutral vertices in the same source order.
function splitCardMesh(mesh){
 const layers=[];let vertexStart=0,faceStart=0;
 for(const [gi,name] of mesh.groups.entries()){
  let faceEnd=faceStart,vertexEnd=vertexStart;
  while(faceEnd<mesh.faceGroups.length&&mesh.faceGroups[faceEnd]===gi){
   for(let k=faceEnd*4;k<(faceEnd+1)*4;k++){
    const v=mesh.faceIndices[k];if(v<vertexStart||mesh.uvIndices[k]!==v)throw Error('Unexpected hair layer index layout.');
    vertexEnd=Math.max(vertexEnd,v+1);
   }
   faceEnd++;
  }
  if(faceEnd===faceStart||vertexEnd===vertexStart)throw Error('Empty hair layer.');
  const faceIndices=Uint32Array.from(mesh.faceIndices.subarray(faceStart*4,faceEnd*4),i=>i-vertexStart),count=faceEnd-faceStart;
  const m={...mesh,name:'HairLab '+name,groups:[name],positions:mesh.positions.slice(vertexStart*3,vertexEnd*3),uvs:mesh.uvs.slice(vertexStart*2,vertexEnd*2),faceIndices,uvIndices:Int32Array.from(faceIndices),faceOffsets:Uint32Array.from({length:count+1},(_,i)=>4*i),faceGroups:new Uint16Array(count)};
  layers.push({name,mesh:m,start:vertexStart*3,end:vertexEnd*3});faceStart=faceEnd;vertexStart=vertexEnd;
 }
 if(faceStart!==mesh.faceGroups.length||vertexStart*3!==mesh.positions.length||vertexStart*2!==mesh.uvs.length)throw Error('Unexpected hair layer topology.');
 return layers;
}
// Encode atlas resources once per used local layer at import or export.
// Retain the original single-mesh route exactly when no visible override.
export async function prepareCardNativeLayers(mesh,appearance,overrides,pixels,encodePNG,{png=null,opacityPNG=null}={}){
 if(!mesh.groups.some(n=>overrides[n])){
  const [colour,opacity]=await Promise.all([png??encodePNG(pixels),opacityPNG??encodePNG(hairCutoutPixels(pixels,appearance.cutoff))]);
  return [{name:null,mesh,start:0,end:mesh.positions.length,appearance,png:colour,opacityPNG:opacity}];
 }
 const split=splitCardMesh(mesh),layers=[];
 for(const layer of split){
  const a=cardMaterialFor(appearance,overrides,layer.name),[colour,opacity]=await Promise.all([
   a.tint==='#ffffff'&&png?png:encodePNG(tintedCardPixels(pixels,a.tint)),
   a.cutoff===appearance.cutoff&&opacityPNG?opacityPNG:encodePNG(hairCutoutPixels(pixels,a.cutoff))
  ]);
  layers.push({...layer,appearance:a,png:colour,opacityPNG:opacity});
 }
 return layers;
}
// Shared synchronous export path. No pose solver, material approximations
// or UV regeneration. Native append retains the existing body/head bytes.
export function packStyledCardNOM(layers,positions,{basePositions=null,baseNom=null}={}){
 if(!layers.length||positions.length!==layers[layers.length-1].end||basePositions!==null&&basePositions.length!==positions.length)throw Error('Invalid posed hair layer geometry.');
 let result=baseNom;
 for(const layer of layers){
  const {mesh,start,end,png,opacityPNG,appearance}=layer,p=positions.subarray(start,end),options={opacityPNG,basePositions:basePositions===null?null:basePositions.subarray(start,end)};
  result=result?appendTexturedHairNOM(result,mesh,p,png,appearance,options):texturedHairNOM(mesh,p,png,appearance,options);
 }
 return result;
}
export async function buildStyledCardNOM(guides,hidden,regions,appearance,overrides,pixels,encodePNG){
 const mesh=collectStyledCards(guides,hidden,{atlas:true,regions});
 const layers=await prepareCardNativeLayers(mesh,appearance,overrides,pixels,encodePNG);
 return packStyledCardNOM(layers,mesh.positions);
}
