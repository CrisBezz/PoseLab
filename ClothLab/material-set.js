// BoxLab 1518 "Save map set · ZIP" interchange. Exact STORE ZIP schema,
// bounded bytes, fixed flat entries, matched manifest, CRC and slot validation.
// This imports images into CURRENT garment UVs, never source geometry/placement.
import {checkPNG} from './materials.js?v=C8.0';
const MiB=1048576,MAX=32*MiB,ENTRY=16*MiB,dec=new TextDecoder('utf-8',{fatal:true});
const names=Object.freeze({color:'Base-colour.png',normal:'Normal-OpenGL.png',roughness:'Roughness.png',metalness:'Metalness.png',emissive:'Emissive.png',opacity:'Opacity.png',displacement:'Height.png'});
const slots=Object.freeze(['color','normal','roughness']);
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0}
const fail=()=>{throw Error('Damaged or unsupported BoxLab map ZIP. Export Save map set · ZIP in BoxLab.')};
export function readBoxLabMaterialSet(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<22||bytes.length>MAX)fail();
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true),end=bytes.length-22;
 if(u32(end)!==0x06054b50||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10)||u16(end+20))fail();
 const count=u16(end+10),start=u32(end+16),length=u32(end+12);if(count<2||count>8||start+length!==end)fail();
 const allowed=new Set(['Material.json',...Object.values(names)]),files=new Map(),ranges=[];let at=start,total=0;
 for(let n=0;n<count;n++){
  if(at+46>end||u32(at)!==0x02014b50)fail();
  const flags=u16(at+8),method=u16(at+10),crc=u32(at+16),packed=u32(at+20),size=u32(at+24),nl=u16(at+28),el=u16(at+30),cl=u16(at+32),disc=u16(at+34),off=u32(at+42);
  const next=at+46+nl+el+cl;if(next>end||flags||method||disc||el||cl||!nl||nl>64||!size||packed!==size||size>ENTRY||off+30>start)fail();
  const name=dec.decode(bytes.subarray(at+46,at+46+nl));at=next;if(!allowed.has(name)||files.has(name))fail();
  if(u32(off)!==0x04034b50||u16(off+6)||u16(off+8)||u32(off+14)!==crc||u32(off+18)!==size||u32(off+22)!==size||u16(off+26)!==nl||u16(off+28))fail();
  const dataAt=off+30+nl,dataEnd=dataAt+size;if(dataEnd>start||dec.decode(bytes.subarray(off+30,dataAt))!==name)fail();
  const data=bytes.subarray(dataAt,dataEnd);if(crc32(data)!==crc)fail();
  total+=size;if(total>24*MiB+16384)fail();files.set(name,data);ranges.push([off,dataEnd]);
 }
 if(at!==end)fail();ranges.sort((a,b)=>a[0]-b[0]);let pos=0;for(const [a,b] of ranges){if(a!==pos)fail();pos=b}if(pos!==start)fail();
 const meta=files.get('Material.json');if(!meta||meta.length>16384)fail();
 let manifest;try{manifest=JSON.parse(dec.decode(meta))}catch{fail()}
 if(!manifest||manifest.version!==1||typeof manifest.description!=='string'||!manifest.description.startsWith('BoxLab baked UV material.')||!manifest.maps||!manifest.factors||Object.keys(manifest).some(k=>!['version','description','maps','factors'].includes(k)))fail();
 const factors=manifest.factors,fkeys=['roughness','metalness','normal','emissive','opacity','displacement','displacementMid'];
 if(Object.keys(factors).length!==fkeys.length||fkeys.some(k=>!Number.isFinite(factors[k])||factors[k]<0||factors[k]>(k==='normal'?2:1)))fail();
 const entries=Object.entries(manifest.maps);if(!entries.length||entries.length!==files.size-1||entries.some(([k,n])=>!Object.hasOwn(names,k)||names[k]!==n||!files.has(n)))fail();
 const maps={},dimensions={},ignored=[];
 for(const [key,name] of entries){
  if(slots.includes(key)){let data=files.get(name);dimensions[key]=checkPNG(data);maps[key]=data.slice();}
  else ignored.push(key);
 }
 if(!Object.keys(maps).length)throw Error('ZIP has no colour, OpenGL normal or roughness maps for ClothLab.');
 return {maps,dimensions,ignored,factors:{normal:factors.normal,roughness:factors.roughness},unsupportedFactors:Object.fromEntries(fkeys.filter(k=>!['normal','roughness'].includes(k)).map(k=>[k,factors[k]]))};
}
// Same existing direct-import contract: data map is grayscale and colour/normal
// are opaque. Validate decode before Apply and retain exact original PNG bytes.
export async function validateClothMapPixels(maps){
 for(const [k,bytes] of Object.entries(maps)){
  const [w,h]=checkPNG(bytes);const im=await createImageBitmap(new Blob([bytes],{type:'image/png'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  let c;
  try{
   if(im.width!==w||im.height!==h)throw Error('Invalid texture dimensions.');
   c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);
   const data=ctx.getImageData(0,0,w,h).data;
   for(let i=0;i<data.length;i+=4){
    if(data[i+3]!==255)throw Error(k+' map contains transparency; ClothLab supports opaque fabric.');
    if(k==='roughness'&&(data[i]!==data[i+1]||data[i+1]!==data[i+2]))throw Error('Roughness must be grayscale, not packed ORM.');
   }
  }finally{im.close();if(c)c.width=c.height=0}
 }
 return maps;
}
