// Registered MakeHuman standard base UV -> canonical GNM skin tile 1001.
// This is source-specific correspondence, not image recognition or arbitrary UV fitting.
import {hex} from './skin-core.js?v=S2.2';
import {checkPNG,atlasSize} from './skin-material.js?v=S4.0';
const N=2048,COUNT=N*N,RAW=16+4*COUNT,enc=new TextDecoder();
let manifest;
export async function getMakeHumanManifest(){
 if(manifest)return manifest;
 const response=await fetch(new URL('./makehuman-transfer.json?v=S4.0',import.meta.url));if(!response.ok)throw Error('MakeHuman transfer lookup is unavailable.');
 const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length>32768)throw Error('Invalid donor lookup manifest.');
 // Exact generated manifest pin; the compiled map independently verifies its compressed and raw bytes.
 if(await hex(bytes)!=='4a414b0690c99ec1e348931fae685ccfd7be7bb28c86dce4d2cf6fcac0de3129')throw Error('MakeHuman transfer manifest checksum mismatch.');
 const m=JSON.parse(enc.decode(bytes));if(m.version!==1||m.targetResolution!==N||!m.variants?.body||!m.variants?.head)throw Error('Unsupported donor lookup.');
 return manifest=m;
}
async function packed(info){
 if(!info||!Number.isInteger(info.bytes)||info.bytes<1||info.bytes>32*1048576||!Array.isArray(info.parts)||info.parts.length<1||info.parts.length>16)throw Error('Invalid donor asset manifest.');
 const out=new Uint8Array(info.bytes);let at=0;
 for(const filename of info.parts){if(!/^mh-transfer-(body|head)\.mht\.gz\.\d{2}\.bin$|^makehuman-example\.png\.\d{2}\.bin$/.test(filename))throw Error('Invalid transfer asset filename.');
  const url=new URL('./assets/'+filename,import.meta.url);url.searchParams.set('v',info.sha256.slice(0,16));const response=await fetch(url);if(!response.ok)throw Error('Donor asset unavailable: '+filename);
  const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length>2500000||at+bytes.length>out.length)throw Error('Donor asset size mismatch.');out.set(bytes,at);at+=bytes.length}
 if(at!==out.length||await hex(out)!==info.sha256)throw Error('Donor asset checksum mismatch.');return out;
}
export async function loadMakeHumanExample(){const info=(await getMakeHumanManifest()).example,bytes=await packed(info);checkPNG(bytes,N,'color');return {bytes,name:info.name}}
export function decodeLookup(raw,coverage){
 if(!(raw instanceof Uint8Array)||raw.byteLength!==RAW||raw.byteOffset%2)throw Error('Invalid raw donor lookup.');
 const d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);if(d.getUint32(0,true)!==0x3154484d||d.getUint32(4,true)!==N||d.getUint32(8,true)!==N||d.getUint32(12,true)!==coverage||coverage<1||coverage>COUNT)throw Error('Wrong donor lookup atlas.');
 // Explicit little-endian decode on every device; no unaligned typed-array assumptions.
 const u=new Uint16Array(COUNT),v=new Uint16Array(COUNT);
 for(let row=0;row<N;row++){let a=0,b=0;for(let x=0,i=row*N;x<N;x++,i++){a=(a+d.getUint16(16+2*i,true))&65535;b=(b+d.getUint16(16+2*COUNT+2*i,true))&65535;u[i]=a;v[i]=b}}
 return {u,v,width:N,coverage};
}
export async function loadMakeHumanLookup(variant){
 const info=(await getMakeHumanManifest()).variants[variant];if(!info||info.rawBytes!==RAW)throw Error('No registered MakeHuman transfer for this variant.');
 const compressed=await packed(info),stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')),reader=stream.getReader();const raw=new Uint8Array(RAW);let at=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(at+value.length>RAW)throw Error('Donor lookup decompressed size exceeds limit.');raw.set(value,at);at+=value.length}}finally{reader.cancel().catch(()=>{})}
 if(at!==RAW||await hex(raw)!==info.rawSHA256)throw Error('Donor lookup content checksum mismatch.');
 return {...decodeLookup(raw,info.coverageTexels),info};
}
// Bilinear source-image sampling with exact normalized coordinates. Never
// reads the target mesh's evaluated positions: UVs are locked to its canonical
// skin topology, so any pose/physique shares this same transfer.
export function reprojectRGBA(source,width,height,lookup,scalar=false){
 if(!(source instanceof Uint8Array||source instanceof Uint8ClampedArray)||![2048,4096].includes(width)||height!==width||source.length!==width*height*4||lookup.u.length!==COUNT||lookup.v.length!==COUNT)throw Error('Invalid source image or donor lookup.');
 const out=new Uint8ClampedArray(COUNT*4),su=(width-1)/65535,sv=(height-1)/65535;
 for(let i=0;i<COUNT;i++){
  const x=lookup.u[i]*su,y=(65535-lookup.v[i])*sv,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,a=(iy*width+ix)*4,b=(iy*width+Math.min(width-1,ix+1))*4,c=(Math.min(height-1,iy+1)*width+ix)*4,d=(Math.min(height-1,iy+1)*width+Math.min(width-1,ix+1))*4,o=i*4;
  const w0=(1-fx)*(1-fy),w1=fx*(1-fy),w2=(1-fx)*fy,w3=fx*fy;
  if(scalar){const q=Math.floor(source[a]*w0+source[b]*w1+source[c]*w2+source[d]*w3+1e-7);out[o]=out[o+1]=out[o+2]=q}
  else for(let k=0;k<3;k++)out[o+k]=Math.floor(source[a+k]*w0+source[b+k]*w1+source[c+k]*w2+source[d+k]*w3+1e-7);
  out[o+3]=255;
 }
 return out;
}
async function pixels(bytes,kind){
 if(!(bytes instanceof Uint8Array)||bytes.length<33)throw Error('Invalid '+kind+' source PNG.');
 const n=atlasSize(bytes);if(![2048,4096].includes(n))throw Error('Donor source must be square 2048 or 4096 PNG.');
 checkPNG(bytes,n,kind);
 const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));let image,c;
 try{image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Cannot decode donor '+kind+' PNG.'));im.src=url});
  if(image.naturalWidth!==n||image.naturalHeight!==n)throw Error('Donor image dimensions changed during decode.');
  c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);const a=ctx.getImageData(0,0,n,n).data;
  for(let i=0;i<a.length;i+=4){if(a[i+3]!==255)throw Error('Donor '+kind+' PNG must be opaque.');if(kind==='roughness'&&(a[i]!==a[i+1]||a[i]!==a[i+2]))throw Error('Donor roughness must be greyscale (equal RGB channels).')}
  return {a,n};
 }finally{URL.revokeObjectURL(url);if(c)c.width=c.height=1;if(image)image.removeAttribute('src')}
}
async function png(rgba){
 const c=document.createElement('canvas');c.width=c.height=N;const ctx=c.getContext('2d');ctx.putImageData(new ImageData(rgba,N,N),0,0);
 try{return new Uint8Array(await new Promise((resolve,reject)=>c.toBlob(async b=>{if(!b)return reject(Error('Could not encode transferred map.'));try{resolve(await b.arrayBuffer())}catch(e){reject(e)}},'image/png')))}finally{c.width=c.height=1}
}
function constant(r,g,b){const a=new Uint8ClampedArray(COUNT*4);for(let i=0;i<a.length;i+=4){a[i]=r;a[i+1]=g;a[i+2]=b;a[i+3]=255}return a}
export function derivedRelief(color){
 // Artist approximation, like S1: bounded high-frequency colour differences
 // after reprojection in *target* UV coordinates. Not measured physical normal.
 const grey=new Float32Array(COUNT),tmp=new Float32Array(COUNT),high=new Float32Array(COUNT);
 for(let i=0;i<COUNT;i++)grey[i]=(.2126*color[i*4]+.7152*color[i*4+1]+.0722*color[i*4+2])/255;
 const weights=Array.from({length:9},(_,k)=>Math.exp(-.5*((k-4)/2)**2)),sum=weights.reduce((a,b)=>a+b);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let z=0;for(let k=0;k<9;k++)z+=weights[k]*grey[y*N+Math.max(0,Math.min(N-1,x+k-4))];tmp[y*N+x]=z/sum}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let z=0;for(let k=0;k<9;k++)z+=weights[k]*tmp[Math.max(0,Math.min(N-1,y+k-4))*N+x];high[y*N+x]=Math.max(-.035,Math.min(.035,grey[y*N+x]-z/sum))}
 const normal=new Uint8ClampedArray(COUNT*4);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,o=i*4,dx=-.8*(high[y*N+Math.min(N-1,x+1)]-high[y*N+Math.max(0,x-1)]),dy=.8*(high[Math.min(N-1,y+1)*N+x]-high[Math.max(0,y-1)*N+x]),l=Math.hypot(dx,dy,1);normal[o]=(1+dx/l)*127.5;normal[o+1]=(1+dy/l)*127.5;normal[o+2]=(1+1/l)*127.5;normal[o+3]=255}
 return normal;
}
export async function transferMakeHuman(variant,source,roughness,detail,currentMaps,progress=()=>{}){
 if(!['flat','derived','retain'].includes(detail))throw Error('Unknown target relief option.');
 if(detail==='retain'&&atlasSize(currentMaps.color)!==N)throw Error('Retaining GNM detail requires a 2K existing GNM skin. Select Flat or approximate detail.');
 progress('Loading registered '+variant+' UV correspondence…');const lookup=await loadMakeHumanLookup(variant);
 progress('Reprojecting donor colour to GNM 2K…');const colorSource=await pixels(source,'color'),color=reprojectRGBA(colorSource.a,colorSource.n,colorSource.n,lookup);colorSource.a=null;
 const maps={color:await png(color),eye:currentMaps.eye,oral:currentMaps.oral};
 if(detail==='retain'){maps.normal=currentMaps.normal}
 else {progress(detail==='derived'?'Generating approximate target micro-relief…':'Preparing flat target normal…');maps.normal=await png(detail==='derived'?derivedRelief(color):constant(128,128,255))}
 if(roughness){progress('Reprojecting donor scalar roughness…');const r=await pixels(roughness,'roughness');maps.roughness=await png(reprojectRGBA(r.a,r.n,r.n,lookup,true))}
 else maps.roughness=detail==='retain'?currentMaps.roughness:await png(constant(153,153,153));
 return {maps,info:lookup.info,sourceSize:colorSource.n,detail};
}
