// Lazy, on-device MediaPipe image inference. Downloads only the pinned
// runtime/model; selected photos are decoded locally and never uploaded.
export const MEDIAPIPE_VERSION='0.10.21';
export const MEDIAPIPE_ROOT=new URL('./vendor/mediapipe/',import.meta.url).href;
export const POSE_MODEL_URL=new URL('./assets/pose_landmarker_full.task',import.meta.url).href;
export const POSE_MODEL_SHA='5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1';
let enginePromise=null;
async function createEngine(){
 const {FilesetResolver,PoseLandmarker}=await import(MEDIAPIPE_ROOT+'vision_bundle.mjs');
 const resolver=await FilesetResolver.forVisionTasks(MEDIAPIPE_ROOT+'wasm');
 const response=await fetch(POSE_MODEL_URL);if(!response.ok)throw Error('Pose model download failed ('+response.status+')');
 const model=await response.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',model)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==POSE_MODEL_SHA)throw Error('Photo model checksum mismatch.');
 return PoseLandmarker.createFromOptions(resolver,{baseOptions:{modelAssetBuffer:new Uint8Array(model),delegate:'CPU'},runningMode:'IMAGE',numPoses:1,minPoseDetectionConfidence:.45,minPosePresenceConfidence:.45,outputSegmentationMasks:false});
}
export async function detectPhoto(canvas){
 enginePromise??=createEngine().catch(e=>{enginePromise=null;throw e});
 const engine=await enginePromise;
 return engine.detect(canvas);
}
// iOS Files/photo providers may supply an empty/generic or mismatched MIME.
// Inspect actual local raster bytes; do not trust a filename or accept SVG,
// video, HTML, or arbitrary masquerading payloads. No network decoding.
export const PHOTO_LIMIT=48*1024*1024;
export function photoType(bytes){
 const a=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 const tag=(i,n)=>String.fromCharCode(...a.subarray(i,i+n));
 if(a.length>=3&&a[0]===255&&a[1]===216&&a[2]===255)return 'image/jpeg';
 if(a.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>a[i]===v))return 'image/png';
 if(tag(0,4)==='RIFF'&&tag(8,4)==='WEBP')return 'image/webp';
 if(tag(0,6)==='GIF87a'||tag(0,6)==='GIF89a')return 'image/gif';
 if(tag(0,2)==='BM')return 'image/bmp';
 if(tag(0,4)==='II*\0'||tag(0,4)==='MM\0*')return 'image/tiff';
 if(a.length>=16&&tag(4,4)==='ftyp'){
  const brands=[tag(8,4)];
  const length=Math.min(new DataView(a.buffer,a.byteOffset,a.byteLength).getUint32(0),a.length,256);
  for(let i=16;i+4<=length;i+=4)brands.push(tag(i,4));
  if(brands.some(x=>['avif','avis'].includes(x)))return 'image/avif';
  if(brands.some(x=>['heic','heix','hevc','hevx','heim','heis','hevm','hevs','mif1','msf1','heif'].includes(x)))return 'image/heic';
 }
 return null;
}
export async function decodePhoto(file,maxSide=1600){
 if(!Number.isInteger(maxSide)||maxSide<448||maxSide>2048)throw Error('Invalid photo decode size.');
 if(!file||!file.size)throw Error('No photo data received. Choose the photo again.');
 if(file.size>PHOTO_LIMIT)throw Error('Photo exceeds 48 MB. Save a smaller JPG or PNG and try again.');
 // Copy the bytes while the native file input still retains its selection.
 // This also normalizes MIME aliases, generic file providers and iOS JPEG
 // conversion without relying on the temporary File's original MIME.
 let bytes;try{bytes=await file.arrayBuffer()}catch(e){throw Error('Could not read the selected photo. Make sure it is downloaded to this device, then try again.')}
 const type=photoType(bytes);
 if(!type)throw Error('This file is not a supported raster photo. Choose JPG, PNG, WebP or a browser-supported HEIC/AVIF.');
 const url=URL.createObjectURL(new Blob([bytes],{type}));
 bytes=null;
 const image=new Image();
 try{
  // Native image load, rather than requiring HTMLImageElement.decode().
  // Some mobile image sources load successfully even when decode() rejects.
  await new Promise((resolve,reject)=>{
   const done=(error)=>{clearTimeout(timer);image.onload=image.onerror=null;error?reject(error):resolve()};
   const timer=setTimeout(()=>done(Error('Photo decoding timed out. Try a smaller JPG or PNG.')),30000);
   image.onload=()=>done();image.onerror=()=>done(Error(type==='image/heic'?'This browser could not decode the HEIC photo. Save it as JPG or PNG and try again.':'Unable to decode the selected image. Try JPG or PNG.'));
   image.src=url;
  });
  if(!image.naturalWidth||!image.naturalHeight)throw Error('Unable to read the photo dimensions.');
  const scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Not enough memory to prepare the photo. Try a smaller JPG.');
  ctx.drawImage(image,0,0,canvas.width,canvas.height);return canvas;
 }finally{image.onload=image.onerror=null;image.removeAttribute('src');URL.revokeObjectURL(url)}
}
