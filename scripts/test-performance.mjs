import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3,Quaternion} from '../Studio/vendor/three.module.js';
import {newState,vectorAt,applyPreset,serialize,addWorldRotation} from '../Studio/pose.js';
import {copyState,fitHand,associateHands,buildFaceFit,bindingPoints,faceFeatures,calibrateFace,fitFace,solveExpression,blendCapture,captureFrame,canFreezeTimed} from '../Studio/performance-pose.js';
globalThis.window=globalThis;
await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(raw),base=newState(s);
base.identity[10]=1.25;base.identity[16]=.6;base.expression[13]=.2;
const evalState=(a,only=false)=>s.evaluate(a.identity,a.expression,a.rotations,a.translation,only);
const target=copyState(s,base);applyPreset(s,target.rotations,'wave');evalState(target);
const verts=s.vOut.slice(),joints=s.worldT.slice(),rot=s.worldR.slice();
evalState(target,true);assert.deepEqual(s.worldT,joints);assert.deepEqual(s.worldR,rot);assert.deepEqual(s.vOut,verts);
// Even when shape/pose differs the FK-only branch produces exact joints.
target.identity[10]=-.5;target.rotations[s.jointMap.left_hand_index_2*3]=.7;
evalState(target,true);const fastT=s.worldT.slice(),fastR=s.worldR.slice();evalState(target);assert.deepEqual(s.worldT,fastT);assert.deepEqual(s.worldR,fastR);
target.identity.set(base.identity);evalState(target);
for(const side of ['left','right']){
 const prefix=side+'_hand',points=[vectorAt(s.worldT,s.jointMap[prefix])];
 for(const finger of ['thumb','index','middle','ring','pinky'])for(let i=1;i<=4;i++)points.push(vectorAt(s.worldT,s.jointMap[prefix+'_'+finger+'_'+i]));
 const world=points.map(p=>({x:p.x,y:-p.y,z:-p.z})),candidate=copyState(s,target);for(let i=0;i<21;i++)candidate.rotations.fill(0,s.jointMap[prefix]*3,(s.jointMap[prefix]+21)*3);
 const count=fitHand(s,candidate,{side,world});assert.equal(count,16);
 let dots=[];for(const [finger,k] of [['thumb',1],['index',5],['middle',9],['ring',13],['pinky',17]])for(let j=1;j<=3;j++){
  const a=vectorAt(s.worldT,s.jointMap[prefix+'_'+finger+'_'+j]),b=vectorAt(s.worldT,s.jointMap[prefix+'_'+finger+'_'+(j+1)]);
  dots.push(b.sub(a).normalize().dot(points[k+j].clone().sub(points[k+j-1]).normalize()));
 }
 assert(dots.every(d=>d>.999),dots);assert.deepEqual(candidate.identity,base.identity);assert.deepEqual(candidate.expression,base.expression);console.log(side,'hand segment mean cosine',dots.reduce((a,b)=>a+b,0)/15);
 evalState(target);
}
const points=Array.from({length:21},()=>({x:.2,y:.3,z:0}));let wrists=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:1}));wrists[15]={x:.21,y:.32,z:0,visibility:1};wrists[16]={x:.8,y:.8,z:0,visibility:1};
assert.equal(associateHands({worldLandmarks:[points],landmarks:[points],handedness:[[{categoryName:'Right',score:.99}]]},{landmarks:[wrists]})[0].side,'left');
const binding=JSON.parse(fs.readFileSync('Studio/assets/face-binding.json','utf8')),fit=buildFaceFit(s,base,binding);
assert.equal(fit.ids.length,101);assert.equal(fit.columns.length,13);assert(fit.columns.every(c=>c.some(x=>Math.abs(x)>1e-5)));
const source=copyState(s,base),neutralPose=copyState(s,base);
const neutralObs=faceFeatures(bindingPoints(evalState(neutralPose),binding),fit.ids);
const calibrated=calibrateFace(s,source,neutralObs);const expressed=copyState(s,base);
expressed.expression[0]=.9;expressed.expression[4]=-.8;expressed.expression[8]=1.5;expressed.expression[10]=-.6;
const observed=faceFeatures(bindingPoints(evalState(expressed),binding),fit.ids);
const coeff=solveExpression(fit,neutralObs.features,observed.features);
const candidate=copyState(s,base);const stat=fitFace(s,candidate,fit,calibrated,observed);
assert(stat.expression&&stat.head);assert(Math.abs(candidate.expression[13]-base.expression[13])<1e-7);assert.deepEqual(candidate.identity,base.identity);
const output=faceFeatures(bindingPoints(evalState(candidate),binding),fit.ids);
const err=(a,b)=>Math.sqrt(a.reduce((v,x,i)=>v+(x-b[i])**2,0)/a.length);
const before=err(neutralObs.features,observed.features),after=err(output.features,observed.features);
assert(after<before*.65,[before,after,coeff]);console.log('Neutral-relative expression landmark RMS',before,'→',after);
// Rigid head-frame variation produces head rotation without touching identity.
const q=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.25),rotated={...observed,q:q.clone().multiply(neutralObs.q)};
const head=copyState(s,base);fitFace(s,head,fit,calibrated,rotated);assert(head.rotations.slice(s.jointMap.head*3,s.jointMap.head*3+3).some(v=>Math.abs(v)>.1));assert.deepEqual(head.identity,base.identity);
const half=blendCapture(s,base,target,.5);assert.deepEqual(half.identity,base.identity);assert(half.rotations.some(v=>Math.abs(v)>.01));
const no=captureFrame(s,base,{}, {aspect:1,threshold:.55,ground:false,alpha:.5});assert.deepEqual(no.stats,{body:0,hands:0,handSides:[],face:false,expression:false,eyes:0});assert.equal(serialize(no.state),serialize(base));
// Side-specific capture using actual GNM hand segment positions. Give the
// untracked wrist + fingers deliberately nontrivial rotations; they must
// remain byte-for-byte unchanged even under quaternion smoothing.
evalState(target);
const handsResult={worldLandmarks:[],landmarks:[],handedness:[]};
for(const side of ['left','right']){
 const prefix=side+'_hand',p=[vectorAt(s.worldT,s.jointMap[prefix])];
 for(const finger of ['thumb','index','middle','ring','pinky'])for(let j=1;j<=4;j++)p.push(vectorAt(s.worldT,s.jointMap[prefix+'_'+finger+'_'+j]));
 const world=p.map(v=>({x:v.x,y:-v.y,z:-v.z}));handsResult.worldLandmarks.push(world);handsResult.landmarks.push(world);handsResult.handedness.push([{categoryName:side==='left'?'Left':'Right',score:1}]);
}
const manual=copyState(s,base);
for(const side of ['left','right'])for(let j=s.jointMap[side+'_hand'];j<s.jointMap[side+'_hand']+21;j++){manual.rotations[j*3]=.31;manual.rotations[j*3+1]=-.16;manual.rotations[j*3+2]=.13}
const options={aspect:1,threshold:.55,ground:false,alpha:.35};
for(const side of ['left','right','both']){
 const result=captureFrame(s,manual,{hands:handsResult},{...options,handSide:side});
 assert.equal(result.stats.hands,side==='both'?2:1);assert.deepEqual(result.stats.handSides,side==='both'?['left','right']:[side]);
 for(const hand of ['left','right']){
  const j=s.jointMap[hand+'_hand']*3,a=result.state.rotations.slice(j,j+63),before=manual.rotations.slice(j,j+63);
  if(side==='both'||side===hand)assert(a.some((x,k)=>Math.abs(x-before[k])>.01));else assert.deepEqual(a,before);
 }
 assert.deepEqual(result.state.identity,manual.identity);
}
const stats={body:13,hands:1,handSides:['left'],face:true,expression:true};
assert(canFreezeTimed(stats,['body','hands'],'left'));
assert(!canFreezeTimed(stats,['body','hands'],'right'));
assert(!canFreezeTimed(stats,['hands'],'both'));
assert(!canFreezeTimed({...stats,body:2},['body']));
assert(!canFreezeTimed({...stats,face:false},['face']));
assert(canFreezeTimed({...stats,handSides:['left','right']},['body','face','hands'],'both'));
const timed=captureFrame(s,manual,{hands:handsResult},{...options,handSide:'left',snapWhen:stats=>canFreezeTimed(stats,['hands'],'left')});
const direct=captureFrame(s,manual,{hands:handsResult},{...options,alpha:1,handSide:'left'});
assert.equal(serialize(timed.state),serialize(direct.state));console.log('PASS: left/right/both hand isolation, readiness gates and timed capture uses exact fresh target');
console.log('PASS: FK parity, articulated hand targets, face binding and expression fit, neutral calibration, head orientation, smoothing, missing frame hold');
