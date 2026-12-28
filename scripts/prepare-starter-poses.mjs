// Author original PoseLab artist poses using genuine GNM joint mappings.
// Build-time only: the shipped file contains small portable pose arrays.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {newState,vectorAt,addWorldRotation,solveIK} from '../Studio/pose.js';
import {makePose,applyHandPreset} from '../Studio/pose-library.js';
import {Quaternion,Vector3} from '../Studio/vendor/three.module.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const solver=new GNMBodyDemo.GNMBodySolver(raw);
const groups=Object.fromEntries(GNMBodyDemo.POSE_GROUPS.flatMap(g=>g.items).map(x=>[x.key,x.joints]));
const definitions=[
 ['Relaxed standing',{l_arm_lift:-35,r_arm_lift:-35,l_elbow:12,r_elbow:12},'relaxed','relaxed',true],
 ['Overhead reach',{l_arm_lift:94,r_arm_lift:94,l_arm_fwd:7,r_arm_fwd:7,l_elbow:12,r_elbow:12},'open','open',true],
 ['Seated',{l_arm_lift:-30,r_arm_lift:-30,l_arm_fwd:27,r_arm_fwd:27,l_elbow:25,r_elbow:25,l_hip:78,r_hip:78,l_knee:90,r_knee:90,spine_pitch:6},'relaxed','relaxed',true],
 ['Low crouch',{l_arm_lift:-19,r_arm_lift:-19,l_arm_fwd:50,r_arm_fwd:50,l_elbow:28,r_elbow:28,l_hip:60,r_hip:60,l_knee:103,r_knee:103,spine_pitch:27,head_pitch:-12},'open','open',true],
 ['Running stride',{l_arm_lift:-28,r_arm_lift:-28,l_arm_fwd:-30,r_arm_fwd:48,l_elbow:82,r_elbow:92,l_hip:65,r_hip:-20,l_knee:35,r_knee:90,spine_pitch:13,spine_yaw:-10},'fist','fist',false],
 ['Pointing ahead',{l_arm_lift:-5,l_arm_fwd:65,l_elbow:10,r_arm_lift:-34,r_elbow:16,head_yaw:12,spine_yaw:10},'point','relaxed',true],
 ['Guard stance',{l_arm_lift:-12,r_arm_lift:-12,l_arm_fwd:43,r_arm_fwd:43,l_elbow:95,r_elbow:103,l_forearm_tw:25,r_forearm_tw:25,l_hip:14,r_hip:6,l_knee:28,r_knee:17,spine_pitch:10},'fist','fist',true],
 ['Forward lunge',{l_arm_lift:18,r_arm_lift:-25,l_arm_fwd:45,r_arm_fwd:-28,l_elbow:20,r_elbow:30,l_hip:58,r_hip:-26,l_knee:82,r_knee:20,spine_pitch:12,spine_yaw:12},'open','relaxed',false],
 ['Hands on hips',{l_arm_lift:2,r_arm_lift:2,l_arm_fwd:-5,r_arm_fwd:-5,l_elbow:118,r_elbow:118,l_forearm_tw:-35,r_forearm_tw:-35,head_roll:4},'relaxed','relaxed',true],
 ['Arms out',{l_arm_lift:46,r_arm_lift:46,l_elbow:8,r_elbow:8,l_forearm_tw:-10,r_forearm_tw:-10},'open','open',true],
 ['Open embrace',{l_arm_lift:8,r_arm_lift:8,l_arm_fwd:55,r_arm_fwd:55,l_elbow:35,r_elbow:35,l_forearm_tw:40,r_forearm_tw:40},'open','open',true],
 ['Look back',{l_arm_lift:-33,r_arm_lift:-35,l_elbow:12,r_elbow:16,spine_yaw:32,head_yaw:45,head_roll:7,l_hip:8,l_knee:15},'relaxed','relaxed',true],
 ['High step',{l_arm_lift:-12,r_arm_lift:-24,l_arm_fwd:-16,r_arm_fwd:46,l_elbow:28,r_elbow:62,l_hip:72,l_knee:96,r_hip:0,r_knee:8,spine_pitch:6},'relaxed','relaxed',true],
 ['Kneeling lunge',{l_arm_lift:-32,r_arm_lift:-32,l_arm_fwd:35,r_arm_fwd:25,l_elbow:30,r_elbow:25,l_hip:101,l_knee:101,r_hip:1,r_knee:93,spine_pitch:5},'relaxed','relaxed',false],
 ['Forward bend',{l_arm_lift:-35,r_arm_lift:-35,l_arm_fwd:25,r_arm_fwd:25,l_elbow:15,r_elbow:15,l_hip:42,r_hip:42,l_knee:25,r_knee:25,spine_pitch:30,head_pitch:-14},'open','open',true],
 ['Victory',{l_arm_lift:85,r_arm_lift:85,l_arm_fwd:8,r_arm_fwd:8,l_elbow:28,r_elbow:28,l_forearm_tw:24,r_forearm_tw:24,head_pitch:-8},'victory','victory',true],
 ['Reach across',{l_arm_lift:17,l_arm_fwd:79,l_elbow:65,l_forearm_tw:12,r_arm_lift:-30,r_arm_fwd:2,r_elbow:20,spine_yaw:-25,head_yaw:-16},'open','relaxed',true],
 ['Leaping stride',{l_arm_lift:77,r_arm_lift:18,l_arm_fwd:16,r_arm_fwd:-25,l_elbow:18,r_elbow:40,l_hip:63,l_knee:50,r_hip:-28,r_knee:78,head_pitch:-6,spine_pitch:-8},'open','open',false],
];
const neutral=solver.evaluate(null,null,new Float32Array(192),[0,0,0]).slice();
const minY=v=>{let y=Infinity;for(let i=1;i<v.length;i+=3)y=Math.min(y,v[i]);return y};
const feet={};for(const side of ['left','right']){const foot=solver.jointMap[side+'_foot'];const toe=solver.jointParents.findIndex(p=>p===foot);feet[side]={foot,toe,dir:vectorAt(solver.worldT,toe).sub(vectorAt(solver.worldT,foot)).normalize()}}
const rows=[];
for(const [name,angles,leftHand,rightHand,levelFeet] of definitions){
 const state=newState(solver);
 for(const [key,deg] of Object.entries(angles))for(const [j,axis,scale] of groups[key])state.rotations[solver.jointMap[j]*3+axis]+=deg*scale*Math.PI/180;
 applyHandPreset(solver,state,'left',leftHand);applyHandPreset(solver,state,'right',rightHand);
 const evaluate=()=>solver.evaluate(state.identity,state.expression,state.rotations,state.translation);
 evaluate();
 if(name==='Hands on hips'){
  // Reach a fixed neutral pelvis-relative target, retaining the outward
  // bend plane of each elbow. This is a starter, not a collision/contact solver.
  for(const side of ['left','right']){
   const hip=vectorAt(solver.worldT,solver.jointMap[side+'_leg']);
   const target=hip.add(new Vector3(side==='left'?.09:-.09,.11,.02));
   const gap=solveIK(solver,state,solver.jointMap[side+'_hand'],target);
   if(gap>.005)throw Error('Hands-on-hips target unreachable.');
  }
 }
 if(levelFeet||name==='Kneeling lunge')for(const [side,{foot,toe,dir}] of Object.entries(feet)){
  const wanted=!levelFeet&&side==='right'?new Vector3(0,-.1,-1).normalize():dir;
  const current=vectorAt(solver.worldT,toe).sub(vectorAt(solver.worldT,foot)).normalize();
  addWorldRotation(solver,state.rotations,foot,new Quaternion().setFromUnitVectors(current,wanted));evaluate();
 }
 state.translation[1]=minY(neutral)-minY(evaluate())+(name==='Leaping stride'?.15:0);evaluate();
 console.log(name,'root Y',state.translation[1].toFixed(3),'min Y',minY(solver.vOut).toFixed(4),
   'wrist',vectorAt(solver.worldT,solver.jointMap.left_hand).toArray().map(x=>x.toFixed(2)));
 if(name==='Kneeling lunge'&&vectorAt(solver.worldT,solver.jointMap.right_knee).y>.075)throw Error('Kneeling starter rear knee off floor.');
 if(!solver.vOut.every(Number.isFinite)||!solver.computeNormals().every(Number.isFinite))throw Error('Nonfinite pose geometry: '+name);
 rows.push(makePose(name,state));
}
const out='// Generated by scripts/prepare-starter-poses.mjs; original authored pose data.\nexport const STARTER_POSES='+JSON.stringify(rows)+';\n';
const path='Studio/starter-poses.js';
if(process.argv.includes('--check')){
 const {STARTER_POSES:stored}=await import('../Studio/starter-poses.js');
 if(stored.length!==rows.length)throw Error('Starter pose count differs.');
 for(let i=0;i<rows.length;i++){
  const a=makePose(stored[i].name,stored[i]),b=rows[i];
  if(a.name!==b.name||a.rotations.some((v,j)=>Math.abs(v-b.rotations[j])>1e-6)||a.translation.some((v,j)=>Math.abs(v-b.translation[j])>1e-6))throw Error('Starter pose data stale: '+b.name);
 }
}
else fs.writeFileSync(path,out);
