import * as T from './vendor/three.module.js';
import {quatAt,axisAngle} from './pose.js';
import {mirrorJointRotation} from './pose-symmetry.js?v=P10.0';
export const POSE_FORMAT='PoseLab pose',POSE_RIG='GNM Body v4 · 64 control joints',POSE_VERSION=1,MAX_POSES=48,POSE_STORAGE='poselab.pose-library.v1';
const finite=(a,n,limit)=>a&&a.length===n&&Array.from(a).every(x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=limit+1e-7);
export function makePose(name,source){
 name=String(name??'').trim();if(!name||name.length>48||/[\u0000-\u001f]/.test(name))throw Error('Choose a pose name (1–48 characters).');
 if(!finite(source?.rotations,192,2*Math.PI)||!finite(source?.translation,3,20))throw Error('Invalid GNM pose arrays.');
 return {name,rotations:Array.from(new Float32Array(source.rotations)),translation:Array.from(new Float32Array(source.translation))};
}
export function poseJSON(pose){return JSON.stringify({format:POSE_FORMAT,version:POSE_VERSION,rig:POSE_RIG,...makePose(pose.name,pose)})}
export function parsePose(text){
 if(typeof text!=='string'||text.length>65536)throw Error('Pose file is too large.');
 const p=JSON.parse(text);if(p.format!==POSE_FORMAT||p.version!==POSE_VERSION||p.rig!==POSE_RIG)throw Error('Unsupported PoseLab pose file.');
 return makePose(p.name,p);
}
export function readPoseLibrary(storage=globalThis.localStorage){
 try{const raw=JSON.parse(storage.getItem(POSE_STORAGE)||'[]');if(!Array.isArray(raw))return [];
  const out=[];for(const p of raw.slice(0,MAX_POSES)){try{const clean=makePose(p.name,p);if(!out.some(x=>x.name.toLowerCase()===clean.name.toLowerCase()))out.push(clean)}catch{}}
  return out;
 }catch{return []}
}
export function savePoseLibrary(records,storage=globalThis.localStorage){
 if(!Array.isArray(records)||records.length>MAX_POSES)throw Error('Pose library is full.');
 const clean=records.map(p=>makePose(p.name,p)),keys=new Set(clean.map(p=>p.name.toLowerCase()));if(keys.size!==clean.length)throw Error('Pose names must be unique.');
 storage.setItem(POSE_STORAGE,JSON.stringify(clean));return clean;
}
// Interpolate local joint quaternions using the shortest arc rather than
// averaging axis-angle coefficients. Identity/expression arrays untouched.
export function blendPose(state,from,to,strength){
 if(!Number.isFinite(strength)||strength<0||strength>1)throw Error('Invalid pose strength.');
 if(strength===0||strength===1){const p=strength===0?from:to;state.rotations.set(p.rotations);state.translation.set(p.translation);return}
 for(let j=0;j<64;j++){
  const k=j*3;
  if(from.rotations[k]===to.rotations[k]&&from.rotations[k+1]===to.rotations[k+1]&&from.rotations[k+2]===to.rotations[k+2]){
   state.rotations.set(from.rotations.slice(k,k+3),k);continue;
  }
  const a=quatAt(from.rotations,j),b=quatAt(to.rotations,j);
  axisAngle(a.slerp(b,strength)).toArray(state.rotations,j*3);
 }
 for(let i=0;i<3;i++)state.translation[i]=from.translation[i]+(to.translation[i]-from.translation[i])*strength;
}
// GNM's upstream curl mapping is bone-aligned Y flex for index–pinky.
// Thumb uses a modest flex only; these are editable hand gestures, not
// contact/physics-solving grips. No change to the wrists or any body joint.
export const HAND_PRESETS={
 open:{label:'Open',f:[0,0,0],thumb:[0,0,0],extended:[]},
 relaxed:{label:'Relaxed',f:[16,23,13],thumb:[7,12,7],extended:[]},
 fist:{label:'Fist',f:[66,75,42],thumb:[18,26,16],extended:[]},
 point:{label:'Point',f:[64,73,40],thumb:[12,20,12],extended:['index']},
 victory:{label:'V sign',f:[62,72,40],thumb:[15,23,13],extended:['index','middle']},
};
export function applyHandPreset(s,state,side,key){
 const p=HAND_PRESETS[key];if(!p||!['left','right','both'].includes(side))throw Error('Unknown hand pose.');
 const target=state.rotations.slice(),left=[];
 for(const finger of ['thumb','index','middle','ring','pinky'])for(let k=1;k<=4;k++){
  const j=s.jointMap['left_hand_'+finger+'_'+k];if(!Number.isInteger(j))throw Error('GNM hand joint missing.');
  left.push(j);target.fill(0,j*3,j*3+3);
  if(k<=3){const angle=(finger==='thumb'?p.thumb:p.extended.includes(finger)?[0,0,0]:p.f)[k-1];target[j*3+1]=T.MathUtils.degToRad(angle)}
  mirrorJointRotation(s,target,j);
 }
 for(const j of left){if(side!=='right')state.rotations.set(target.subarray(j*3,j*3+3),j*3);if(side!=='left'){
  const right=s.jointMap[s.jointNames[j].replace('left_','right_')];state.rotations.set(target.subarray(right*3,right*3+3),right*3)
 }}
}

// One portable archive for all named poses. Same exact validation as a single
// preset, no physique, geometry, camera or capture media in the archive.
export const MAX_POSE_ARCHIVE=1024*1024;
export function poseArchive(rows){
 const poses=validateArchiveRows(rows);
 return JSON.stringify({format:'PoseLab pose library',version:1,rig:POSE_RIG,poses});
}
function validateArchiveRows(rows){
 if(!Array.isArray(rows)||rows.length>MAX_POSES)throw Error('Invalid pose library size.');
 const clean=rows.map(p=>makePose(p.name,p));
 if(new Set(clean.map(p=>p.name.toLowerCase())).size!==clean.length)throw Error('Pose library contains duplicate names.');
 return clean;
}
export function parsePoseArchive(text){
 if(typeof text!=='string'||text.length>MAX_POSE_ARCHIVE)throw Error('Pose library file is too large.');
 const data=JSON.parse(text);
 if(data?.format!=='PoseLab pose library'||data.version!==1||data.rig!==POSE_RIG)throw Error('Unsupported PoseLab pose library.');
 return validateArchiveRows(data.poses);
}
export function mergePoseArchive(existing,incoming){
 const rows=validateArchiveRows(existing),added=[];
 for(const p of validateArchiveRows(incoming)){
  const old=rows.find(o=>o.name.toLowerCase()===p.name.toLowerCase());
  if(old){
   if(old.rotations.some((x,i)=>x!==p.rotations[i])||old.translation.some((x,i)=>x!==p.translation[i]))throw Error('Name conflict: '+p.name+'. Rename or remove that saved pose before importing.');
  }else{rows.push(p);added.push(p)}
 }
 if(rows.length>MAX_POSES)throw Error('Not enough room for this library. Import cancelled.');
 return {rows,added:added.length};
}
