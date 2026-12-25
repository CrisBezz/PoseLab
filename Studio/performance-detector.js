// Local-only video-mode MediaPipe tasks. Separate from P2's IMAGE instance.
import {MEDIAPIPE_ROOT,POSE_MODEL_URL,POSE_MODEL_SHA} from './photo-detector.js';
const models={
 body:['PoseLandmarker',POSE_MODEL_URL,POSE_MODEL_SHA,{numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5,outputSegmentationMasks:false}],
 face:['FaceLandmarker',new URL('./assets/face_landmarker.task',import.meta.url),'64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff',{numFaces:1,minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,minTrackingConfidence:.5,outputFaceBlendshapes:true,outputFacialTransformationMatrixes:true}],
 hands:['HandLandmarker',new URL('./assets/hand_landmarker.task',import.meta.url),'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1',{numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5}]
};
export async function checkedBytes(url,sha){
 const r=await fetch(url);if(!r.ok)throw Error('Capture asset unavailable: '+r.status);
 const bytes=await r.arrayBuffer(),actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(actual!==sha)throw Error('Capture asset checksum mismatch.');
 return new Uint8Array(bytes);
}
export async function createVideoDetector(channel){
 const spec=models[channel];if(!spec)throw Error('Unknown capture channel');
 const [name,url,hash,options]=spec;
 const runtime=await import(MEDIAPIPE_ROOT+'vision_bundle.mjs');
 const resolver=await runtime.FilesetResolver.forVisionTasks(MEDIAPIPE_ROOT+'wasm');
 const modelAssetBuffer=await checkedBytes(url,hash);
 return runtime[name].createFromOptions(resolver,{baseOptions:{modelAssetBuffer,delegate:'CPU'},runningMode:'VIDEO',...options});
}
