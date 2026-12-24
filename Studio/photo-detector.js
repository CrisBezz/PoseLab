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
export async function decodePhoto(file){
 if(!file||!file.type.startsWith('image/')||file.size>24*1024*1024)throw Error('Choose a JPG, PNG or other browser-supported image under 24 MB.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight)throw Error('Unable to decode this photograph.');
  const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);return canvas;
 }finally{URL.revokeObjectURL(url)}
}
