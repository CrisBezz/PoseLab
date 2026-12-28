// Native NOM v7 hair-card material; preserve the original RGBA image and
// the evaluated H3 cutoff in an independent binary opacity texture.
// File field/image/texture conventions are the same as BoxLab's proven
// src/nomad-export-core.js (colour + opacity textures) and the Nomad developer's
// public Nomad Link writer/reader. Nomad has no documented native glTF
// alphaCutoff field. A binary mask + blending preserves the cutout texels;
// filtered edges need not match the glTF MASK shader exactly.
import {ownNOM} from './own-export.js?v=P42.0';
const enc=new TextEncoder(),dec=new TextDecoder(),align4=n=>Math.ceil(n/4)*4;
const WIDTH=1024,HEIGHT=512,MAX_IMAGE=4*1024*1024,MAX_NATIVE=128*1024*1024;
const pngSignature=[137,80,78,71,13,10,26,10];
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
const isRange=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
export function hairCutoutPixels(pixels,cutoff){
 if(!(pixels instanceof Uint8Array||pixels instanceof Uint8ClampedArray)||pixels.length!==WIDTH*HEIGHT*4||!isRange(cutoff,0,1))throw Error('Invalid hair atlas pixels or cutoff.');
 const out=new Uint8ClampedArray(pixels.length),limit=255*cutoff;
 // All four channels agree, so either native grayscale or alpha-as-value
 // sampling gives the same binary opacity. Keep original source RGBA separate.
 for(let i=0;i<pixels.length;i+=4){const v=pixels[i+3]>=limit?255:0;out[i]=out[i+1]=out[i+2]=out[i+3]=v;}
 return out;
}
function validatePNG(bytes,kind){
 const fail=()=>{throw Error('Invalid '+kind+' hair atlas PNG. Expected 1024 × 512, 8-bit, non-interlaced.');};
 if(!(bytes instanceof Uint8Array)||bytes.length<57||bytes.length>MAX_IMAGE||!pngSignature.every((x,i)=>bytes[i]===x))fail();
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let header=false,idat=false,ended=false;
 for(let at=8;at<bytes.length;){
  if(at+12>bytes.length)fail();const n=d.getUint32(at);if(n>bytes.length-at-12)fail();
  const tag=String.fromCharCode(...bytes.subarray(at+4,at+8));let crc=0xffffffff;for(let i=at+4;i<at+8+n;i++)crc=(crc>>>8)^crcTable[(crc^bytes[i])&255];if(((crc^0xffffffff)>>>0)!==d.getUint32(at+8+n))fail();
  if(at===8&&tag!=='IHDR')fail();
  if(tag==='IHDR'){if(header||n!==13||d.getUint32(at+8)!==WIDTH||d.getUint32(at+12)!==HEIGHT||bytes[at+16]!==8||!(kind==='colour'?[6]:[0,2,6]).includes(bytes[at+17])||bytes[at+18]||bytes[at+19]||bytes[at+20])fail();header=true;}
  if(tag==='IDAT'&&n)idat=true;
  at+=12+n;
  if(tag==='IEND'){if(n||at!==bytes.length)fail();ended=true;break;}
 }
 if(!header||!idat||!ended)fail();
}
function validateHair(mesh,positions,png,appearance,opacityPNG,basePositions){
 if(!isRange(appearance?.cutoff,0,1)||!isRange(appearance?.roughness,0,1))throw Error('Invalid hair appearance settings.');
 validatePNG(png,'colour');validatePNG(opacityPNG,'cutout opacity');
 if(!mesh?.completeUV||mesh.partialUV||!mesh.positions?.length||!positions?.length||positions.length!==mesh.positions.length||positions.length%3||!positions.every(Number.isFinite)||typeof mesh.name!=='string'||!mesh.name.trim()||mesh.name.length>128||/[\x00-\x1f]/.test(mesh.name))throw Error('Hair NOM requires finite geometry and complete atlas UVs.');
 const n=positions.length/3,uv=mesh.uvs?.length/2,nf=mesh.faceOffsets?.length-1;
 if(!Number.isInteger(uv)||uv<1||!mesh.uvs.every(x=>isRange(x,0,1))||!Number.isInteger(nf)||nf<1||!mesh.faceOffsets.every((x,i)=>x===i*4)||mesh.faceIndices?.length!==nf*4||mesh.uvIndices?.length!==nf*4||!mesh.faceIndices.every(x=>Number.isInteger(x)&&x>=0&&x<n)||!mesh.uvIndices.every(x=>Number.isInteger(x)&&x>=0&&x<uv)||!Array.isArray(mesh.groups)||!mesh.groups.length||mesh.groups.length>32768||!mesh.groups.every(x=>typeof x==='string')||mesh.faceGroups?.length!==nf||!mesh.faceGroups.every(x=>Number.isInteger(x)&&x>=0&&x<mesh.groups.length))throw Error('Invalid hair quad faces or atlas UV indices.');
 if(basePositions!==null&&(basePositions?.length!==positions.length||!basePositions.every(Number.isFinite)))throw Error('Invalid neutral hair pose.');
}
function parseNative(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<72||bytes.length>MAX_NATIVE||dec.decode(bytes.subarray(0,12))!=='Nomad Sculpt')throw Error('Invalid or oversize native NOM assembly.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),h=Array.from({length:7},(_,i)=>Number(d.getBigUint64(16+i*8,true)));const [size,ja,jl,ba,bl,thumbAt,thumbSize]=h;
 // Deliberately combine this application's own v7 raw/native exports only.
 // Old profiles and thumbnail-bearing files cannot be safely rewritten here.
 if(d.getUint32(12,true)!==7||!h.every(Number.isSafeInteger)||size!==bytes.length||ja!==72||jl<2||ja+jl>ba||ba+bl!==size||ba%4||thumbAt||thumbSize)throw Error('Unsupported native NOM assembly profile.');
 const project=JSON.parse(dec.decode(bytes.subarray(ja,ja+jl)));
 if(!project||!Array.isArray(project.meshes)||!project.meshes.length||!Array.isArray(project.scene)||!Array.isArray(project.materials)||!project.materials.length||project.images!==undefined&&!Array.isArray(project.images))throw Error('Incomplete native NOM project.');
 // Every present binary reference must remain in bounds; zero-only fields
 // without stored payload are supported. No re-read/re-encode of base arrays.
 function fields(o){if(!o||typeof o!=='object')return;if(Number.isInteger(o.offset)&&Number.isInteger(o.length)){if(o.offset<0||o.length<0||o.offset+o.length>bl)throw Error('Invalid native NOM field bounds.');}for(const v of Object.values(o))fields(v);}
 fields(project.meshes);fields(project.images);fields(project.assets);
 return {project,bin:bytes.subarray(ba,ba+bl)};
}
function rebase(o,delta){if(!o||typeof o!=='object')return;if(Number.isInteger(o.offset)&&Number.isInteger(o.length)&&typeof o.type==='string'){o.offset+=delta;return;}for(const v of Object.values(o))rebase(v,delta);}
function prepareHair(mesh,positions,basePositions){
 const layers=basePositions===null?null:[{name:'HAIR POSE',from:basePositions,to:positions}];
 const raw=ownNOM(mesh,positions,{sculptLayers:layers});
 return parseNative(raw);
}
function uniqueTextureName(project,base){
 const used=new Set();for(const m of project.materials)for(const t of Object.values(m.textures||{}))if(typeof t.name==='string')used.add(t.name.toLowerCase());
 let name=base+'.png',i=2;while(used.has(name.toLowerCase()))name=base+' '+i+++'.png';return name;
}
function texture(index,name){return {index,name,projection:'uv',wrapS:'clamp',wrapT:'clamp',magFilter:'auto',minFilter:'auto',offset:[0,0],scale:[1,1],rotation:0,triplanar_hardness:[.9,.9,.9],triplanar_world:true};}
function hairMaterial(project,ci,oi,roughness){
 return {version:1,material_type:'blending',color:[1,1,1],factorColor:[1,1,1],intensityColor:1,opacity:1,factorOpacity:1,intensityOpacity:1,use_color_opacity:0,two_sided:1,roughness,metalness:0,smooth_shading:1,
  textures:{color:texture(ci,uniqueTextureName(project,'HairLab colour')),opacity:texture(oi,uniqueTextureName(project,'HairLab cutout'))}};
}
function build(base,extra,png,opacityPNG,appearance){
 const p=base.project,parts=[{at:0,data:base.bin}];let at=align4(base.bin.length),materialIndex=0,hairIndex=0;
 if(extra){
  // Keep every original scene node, mesh, material, layer, metadata and blob.
  // Only new hair mesh references are rebased into the appended binary section.
  const m=extra.project.meshes[0];rebase(m,at);hairIndex=p.meshes.length;p.meshes.push(m);
  materialIndex=p.materials.length;p.scene.push({...extra.project.scene[0],mesh:hairIndex,selected:false,selected_main:false});
  parts.push({at,data:extra.bin});at+=align4(extra.bin.length);
 }
 const images=p.images||(p.images=[]),ci=images.length,oi=ci+1;
 function image(data){images.push({offset:at,length:data.length,type:'image/png'});parts.push({at,data});at+=align4(data.length);}
 image(png);image(opacityPNG);
 const mat=hairMaterial(p,ci,oi,appearance.roughness);
 if(extra)p.materials.push(mat);else p.materials[0]=mat;
 p.meshes[hairIndex].material=materialIndex;
 const json=enc.encode(JSON.stringify(p)),ba=align4(72+json.length),size=ba+at;
 if(size>MAX_NATIVE)throw Error('Textured hair NOM exceeds 128 MiB native export limit.');
 const out=new Uint8Array(size),h=new DataView(out.buffer);out.set(enc.encode('Nomad Sculpt'));h.setUint32(12,7,true);
 [size,72,json.length,ba,at,0,0].forEach((n,i)=>h.setBigUint64(16+i*8,BigInt(n),true));out.set(json,72);out.fill(32,72+json.length,ba);for(const part of parts)out.set(part.data,ba+part.at);
 return out;
}
// Atlas UVs are supplied bottom-left, as in HairLab. ownNOM performs the
// single required top-left conversion for native Nomad. Both images preserve
// their original top-first pixel rows and exact encoded PNG bytes.
export function texturedHairNOM(mesh,positions,png,appearance,{basePositions=null,opacityPNG=null}={}){
 validateHair(mesh,positions,png,appearance,opacityPNG,basePositions);
 return build(prepareHair(mesh,positions,basePositions),null,png,opacityPNG,appearance);
}
// Append an independent textured object. Base scene objects and their sculpt
// layers are not reserialized as geometry; existing binary bytes stay identical.
export function appendTexturedHairNOM(baseNomBytes,mesh,positions,png,appearance,{basePositions=null,opacityPNG=null}={}){
 validateHair(mesh,positions,png,appearance,opacityPNG,basePositions);
 return build(parseNative(baseNomBytes),prepareHair(mesh,positions,basePositions),png,opacityPNG,appearance);
}
