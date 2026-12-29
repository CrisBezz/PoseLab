// Original reader of the published Sisir v1 GUID interchange contract.
// https://github.com/Rick-Barber/Sisir-Plugins/blob/main/src/SirBakeFormat.h
// https://github.com/Rick-Barber/Sisir-Plugins/blob/main/tools/sirbake_reader.py
// Shared bake-envelope reader and GUID importer, not a .sir loader. No asset paths are opened.
import {GROUPS,MAX_GUIDES,MAX_POINTS,defaultStyle,makeGuide} from './cards.js?v=H19.0';
export const MAX_SIRBAKE_BYTES=64*1024*1024;
const table=Uint32Array.from({length:256},(_,i)=>{let x=i;for(let j=0;j<8;j++)x=x&1?(x>>>1)^0xedb88320:x>>>1;return x>>>0});
export function sirBakeCRC(bytes){let c=0xffffffff;for(const x of bytes)c=(c>>>8)^table[(c^x)&255];return (c^0xffffffff)>>>0}
const align=n=>Math.ceil(n/8)*8;
const xyz=p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=10);
const err=s=>{throw Error(s)};
export function readSirBakeChunks(buffer){
 const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
 if(bytes.length<32||bytes.length>MAX_SIRBAKE_BYTES||String.fromCharCode(...bytes.subarray(0,8))!=='SIRBAKE\0')err('Not a supported Sisir bake (64 MiB maximum).');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(v.getUint32(8,true)!==1)err('Unsupported Sisir bake version; v1 only.');
 const count=v.getUint32(12,true);if(!count||count>4096)err('Invalid Sisir bake chunk count.');
 let offset=32,meta=null;
 const chunks=[];
 for(let i=0;i<count;i++){
  if(offset+24>bytes.length)err('Truncated Sisir bake chunk header.');
  const tag=String.fromCharCode(...bytes.subarray(offset,offset+4)),index=v.getUint32(offset+4,true),flags=v.getUint32(offset+8,true),crc=v.getUint32(offset+12,true);
  const big=v.getBigUint64(offset+16,true);
  if(big>BigInt(bytes.length))err('Invalid Sisir bake payload size.');
  const size=Number(big);offset+=24;
  if(offset+align(size)>bytes.length)err('Truncated Sisir bake payload.');
  const payload=bytes.subarray(offset,offset+size);
  if(sirBakeCRC(payload)!==crc)err('Sisir bake checksum mismatch.');
  if(i===0&&tag!=='META')err('Sisir bake must start with metadata.');
  if(tag==='META'){
   if(meta||size>1024*1024)err('Invalid Sisir bake metadata.');
   try{meta=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(payload))}catch{err('Invalid Sisir bake metadata.')}
   if(!meta||typeof meta!=='object'||Array.isArray(meta)||meta.formatVersion!==1||meta.units!=='m'||meta.upAxis!=='y')err('Expected Sisir v1 metadata with metres and Y up.');
  }else chunks.push({tag,index,flags,payload});
  offset+=align(size);
 }
 if(offset!==bytes.length||!meta)err('Invalid trailing bytes or missing metadata.');
 return {meta,chunks};
}
export function parseSirBakeGuides(buffer,{projectRoot,group='Crown',firstId=1,style=defaultStyle(),available=MAX_GUIDES}={}){
 if(typeof projectRoot!=='function'||!GROUPS.includes(group)||!Number.isSafeInteger(firstId)||firstId<1||firstId>Number.MAX_SAFE_INTEGER-MAX_GUIDES||!Number.isInteger(available)||available<0||available>MAX_GUIDES)err('Invalid target scalp or guide capacity.');
 const source=readSirBakeChunks(buffer),meta=source.meta,chunks=new Map();let others=0;
 if(!Array.isArray(meta.guideLayers))err('Expected Sisir v1 metadata with metres and Y up.');
 for(const {tag,index,flags,payload} of source.chunks){
  if(tag==='GUID'){
   if(flags!==0||chunks.has(index)||payload.length<8)err('Invalid or duplicate Sisir guide chunk.');
   chunks.set(index,payload);
  }else others++;
 }
 const layers=new Map();
 for(const layer of meta.guideLayers){
  if(!layer||typeof layer.name!=='string'||typeof layer.visible!=='boolean'||!Number.isInteger(layer.curves)||layer.curves<0||!Number.isInteger(layer.chunk)||layer.chunk< -1||layer.curves&&layer.chunk<0)err('Invalid Sisir guide layer metadata.');
  if(layer.chunk>=0){if(layers.has(layer.chunk))err('Duplicate Sisir guide layer metadata.');layers.set(layer.chunk,layer)}
 }
 const guides=[];let skipped=0,sourceLayers=0;
 for(const [index,payload] of chunks){
  const layer=layers.get(index);if(!layer)err('Sisir guide layer metadata does not match its chunk.');
  const d=new DataView(payload.buffer,payload.byteOffset,payload.byteLength),curves=d.getUint32(0,true),points=d.getUint32(4,true),positions=align(8+curves*4);
  if(curves!==layer.curves||curves>MAX_GUIDES||points>MAX_GUIDES*MAX_POINTS||positions+points*12!==payload.length)err('Sisir guide chunk exceeds editing limits or has invalid length.');
  let sum=0;const sizes=[];
  for(let j=0;j<curves;j++){const n=d.getUint32(8+j*4,true);if(n<2||n>MAX_POINTS)err('Sisir guides must have 2–64 nodes; simplify in source first.');sum+=n;sizes.push(n)}
  if(sum!==points)err('Sisir guide point counts do not match.');
  const shown=layer.visible&&(!Array.isArray(layer.folders)||layer.folders.every(f=>f&&f.visible!==false));
  if(shown&&guides.length+curves>available)err('Guide import exceeds remaining guide slots.');
  if(shown&&curves)sourceLayers++;
  let p=positions;
  for(const size of sizes){
   const path=[];
   for(let j=0;j<size;j++,p+=12){const a=[d.getFloat32(p,true),d.getFloat32(p+4,true),d.getFloat32(p+8,true)];if(!xyz(a))err('Invalid Sisir guide coordinate.');path.push(a)}
   if(!shown){skipped++;continue}
   const root=path[0],hit=projectRoot(root.slice());
   if(!hit||!xyz(hit.point)||!xyz(hit.normal)||Math.hypot(...hit.normal)<.5||Math.hypot(...hit.normal)>1.5)err('Sisir guide root could not be anchored to this head.');
   const delta=hit.point.map((n,i)=>n-root[i]);if(Math.hypot(...delta)>.012)err('Sisir guide root is over 12 mm off scalp. Align source head first.');
   const translated=path.map(a=>a.map((n,i)=>n+delta[i]));
   guides.push(makeGuide(firstId+guides.length,group,translated,hit.normal,style));
  }
 }
 for(const [index,layer] of layers)if(layer.curves>0&&!chunks.has(index))err('Sisir bake is missing a guide layer chunk.');
 if(!guides.length)err('No visible editable guides in this Sisir bake.');
 return {guides,sourceLayers,skipped,ignoredChunks:others};
}
