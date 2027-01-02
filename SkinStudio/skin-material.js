// Local exact GNM UV material import. No UV inference or resampling.
import {validatePNG,hex} from './skin-core.js?v=S2.2';
const MiB=1048576, enc=new TextDecoder('utf-8',{fatal:true});
const names={color:'skin-color.1001.png',normal:'skin-normal.1001.png',roughness:'skin-roughness.1001.png',height:'skin-height.1001.png',eye:'eyes.png',oral:'oral.png'};
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
const crc=b=>{let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
function refuse(message='Invalid or unsupported Skin Studio archive.'){throw Error(message)}
export function readSkinArchive(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<22||bytes.length>192*MiB)refuse('Skin ZIP must be at most 192 MiB.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),last=bytes.length-22,u16=p=>d.getUint16(p,true),u32=p=>d.getUint32(p,true);
 if(u32(last)!==0x06054b50||u16(last+4)||u16(last+6)||u16(last+20))refuse('Choose an original Skin Studio STORE ZIP (not a recompressed archive).');
 const count=u16(last+10),central=u32(last+16),length=u32(last+12);
 if(count<1||count>16||count!==u16(last+8)||central+length!==last)refuse();
 const result={},allowed=new Set(['SkinStudio.json','SkinPaint.json',...Object.values(names)]);let p=central,offset=0;
 for(let i=0;i<count;i++){
  if(p+46>last||u32(p)!==0x02014b50||u16(p+8)||u16(p+10)||u16(p+30)||u16(p+32)||u16(p+34))refuse();
  const c=u32(p+16),size=u32(p+20),n=u16(p+28),at=u32(p+42);
  if(size<1||size>32*MiB||u32(p+24)!==size||n>96||p+46+n>last||at!==offset||at+30>central)refuse();
  const name=enc.decode(bytes.subarray(p+46,p+46+n));if(!allowed.has(name)||Object.hasOwn(result,name))refuse('Unexpected or duplicate Skin Studio archive entry.');
  if(u32(at)!==0x04034b50||u16(at+6)||u16(at+8)||u32(at+14)!==c||u32(at+18)!==size||u32(at+22)!==size||u16(at+26)!==n||u16(at+28)||at+30+n+size>central||enc.decode(bytes.subarray(at+30,at+30+n))!==name)refuse();
  const image=bytes.subarray(at+30+n,at+30+n+size);if(crc(image)!==c)refuse('Skin ZIP entry checksum failed: '+name);
  result[name]=image;offset=at+30+n+size;p+=46+n;
 }
 if(p!==last||offset!==central||!result['SkinStudio.json']||result['SkinStudio.json'].length>65536)refuse();
 return result;
}
export const atlasSize=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(16);
export function checkPNG(bytes,n,kind){
 validatePNG(bytes,n,kind==='height');
 // Check complete PNG chunk framing and CRC before any decode or 16-bit height export.
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let pos=8,first=true,idat=false,ended=false;
 while(pos+12<=bytes.length){const len=d.getUint32(pos),end=pos+12+len;if(end>bytes.length)throw Error('Truncated '+kind+' PNG.');const tag=String.fromCharCode(...bytes.subarray(pos+4,pos+8));
  if(crc(bytes.subarray(pos+4,pos+8+len))!==d.getUint32(pos+8+len))throw Error(kind+' PNG checksum failed.');
  if(first&&(tag!=='IHDR'||len!==13||bytes[26]!==0||bytes[27]!==0||bytes[28]>1))throw Error('Invalid PNG header.');
  if(!first&&tag==='IHDR')throw Error('Duplicate PNG header.');
  if(tag==='tRNS')throw Error(kind+' texture must be opaque; remove PNG transparency before importing.');
  if(['roughness','normal','height'].includes(kind)){
   // Data values are not display colour. Reject arbitrary profile transforms
   // which would make browser paint/readback disagree with exported raw PNGs.
   const standardChrom=[31270,32900,64000,33000,30000,60000,15000,6000];
   if(tag==='iCCP'||(tag==='gAMA'&&(len!==4||d.getUint32(pos+8)!==45455))||(tag==='cHRM'&&(len!==32||standardChrom.some((v,i)=>d.getUint32(pos+8+4*i)!==v))))throw Error(kind+' is a linear data map. Remove nonstandard embedded colour profiles before importing.');
  }
  first=false;if(tag==='IDAT')idat=true;if(tag==='IEND'){if(len!==0||!idat||end!==bytes.length)throw Error('Invalid PNG ending.');ended=true;break}pos=end;
 }
 if(!ended)throw Error('Incomplete '+kind+' PNG.');
 if(kind==='normal'&&bytes[25]===0)throw Error('Normal map needs RGB or RGBA tangent-space channels.');
 return bytes;
}
export function verifyMaterial(maps){
 if(!(maps?.color instanceof Uint8Array)||maps.color.length<33)throw Error('Missing or invalid colour PNG.');
 const n=atlasSize(maps.color);if(![2048,4096].includes(n))throw Error('Skin atlas must be square 2048px or 4096px.');
 for(const k of ['color','normal','roughness','eye','oral'])checkPNG(maps[k],['eye','oral'].includes(k)?512:n,k);
 if(maps.height)checkPNG(maps.height,n,'height');
 if(['color','normal','roughness','eye','oral'].reduce((s,k)=>s+maps[k].length,0)>110*MiB)throw Error('Map set exceeds safe native export budget (110 MiB, excluding height).');
 return maps;
}
export function readSkinMaterial(bytes,variant){
 const files=readSkinArchive(bytes);let manifest;
 try{manifest=JSON.parse(enc.decode(files['SkinStudio.json']))}catch{refuse('Invalid Skin Studio manifest.')}
 if(manifest?.format!=='PoseLab GNM skin maps'||manifest.version!==1||manifest.model!=='GNM '+variant+' v4')refuse('Skin ZIP belongs to another GNM atlas. Switch Body/Head first.');
 if(!['brown','blue','green'].includes(manifest.eye))refuse('Invalid eye preset in skin manifest.');
 const factors=manifest.factors;if(!factors||!Number.isFinite(factors.normal)||factors.normal<0||factors.normal>3||!Number.isFinite(factors.roughness)||factors.roughness<.15||factors.roughness>1)refuse('Invalid skin material factors.');
 const maps={};for(const [k,name] of Object.entries(names)){if(files[name])maps[k]=files[name];else if(k!=='height')refuse('Missing required map: '+name)}
 let edits=null;if(files['SkinPaint.json']){if(files['SkinPaint.json'].length>2_000_000)refuse('Editable layer journal exceeds 2 MB.');try{edits=JSON.parse(enc.decode(files['SkinPaint.json']))}catch{refuse('Invalid editable material layer journal.')}if(edits?.format!=='PoseLab editable skin material'||edits.version!==1||!edits.layers||Object.keys(edits.layers).some(k=>!['color','roughness'].includes(k)))refuse('Invalid editable material layer journal.')}
 const t=manifest.transfer;let transfer=null;if(t?.format==='makehuman-gnm-v1'&&t.variant===variant&&[2048,4096].includes(t.sourceSize)&&t.targetSize===2048&&atlasSize(maps.color)===2048&&['flat','retain','derived'].includes(t.detail)&&['donor','retained','flat'].includes(t.roughness)&&Number.isInteger(t.coverageTexels)&&t.coverageTexels>0&&t.coverageTexels<=2048**2&&Number.isFinite(t.p95mm)&&t.p95mm>=0&&t.p95mm<100)transfer={format:t.format,variant,sourceSize:t.sourceSize,targetSize:t.targetSize,detail:t.detail,roughness:t.roughness,coverageTexels:t.coverageTexels,p95mm:t.p95mm};
 if(t?.format==='local-donor-gnm-v1'&&t.variant===variant&&[2048,4096].includes(t.sourceSize)&&t.targetSize===2048&&atlasSize(maps.color)===2048&&Number.isInteger(t.coverageTexels)&&t.coverageTexels>0&&t.coverageTexels<=2048**2&&Number.isInteger(t.mappedTexels)&&t.mappedTexels>=0&&t.mappedTexels<=t.coverageTexels&&Number.isInteger(t.fullTexels)&&t.fullTexels>=0&&t.fullTexels<=t.mappedTexels&&Number.isFinite(t.p95mm)&&t.p95mm>=0&&t.p95mm<=24&&Number.isInteger(t.landmarks)&&t.landmarks>=8&&t.landmarks<=96&&['donor','retained'].includes(t.roughness))transfer={format:t.format,variant,sourceSize:t.sourceSize,targetSize:2048,coverageTexels:t.coverageTexels,mappedTexels:t.mappedTexels,fullTexels:t.fullTexels,p95mm:t.p95mm,landmarks:t.landmarks,roughness:t.roughness,...(t.normal==='transported'||t.normal==='flat'?{normal:t.normal}:{}),...(Number.isInteger(t.headMapped)&&t.headMapped>=0&&t.headMapped<=t.coverageTexels?{headMapped:t.headMapped}:{})};
 return {maps:verifyMaterial(maps),edits,transfer,factors:{normal:factors.normal,roughness:factors.roughness},eye:manifest.eye,label:edits?'Imported editable Skin Studio material':'Imported Skin Studio ZIP'};
}
export async function mapSourceKey(variant,maps){return variant+':custom:'+await hex(maps.color)}
