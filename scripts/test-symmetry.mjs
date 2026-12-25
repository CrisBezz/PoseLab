import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3,Matrix3,Quaternion} from '../Studio/vendor/three.module.js';
import {newState,vectorAt,quatAt,matrixAt,solveIK,serialize} from '../Studio/pose.js';
import {pairedJoint,mirrorJointRotation,mirroredIK,mirroredLegEditBlocked} from '../Studio/pose-symmetry.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(raw);
const evalPose=a=>s.evaluate(a.identity,a.expression,a.rotations,a.translation);
const S=new Matrix3().set(-1,0,0,0,1,0,0,0,1);
const reflected=m=>S.clone().multiply(m).multiply(S);
function err(a,b){return Math.max(...a.elements.map((x,i)=>Math.abs(x-b.elements[i])))}
const j=n=>s.jointMap[n];
const neutral=newState(s);evalPose(neutral);
assert.equal(s.jointNames.filter((n,i)=>pairedJoint(s,i)>=0).length,58);
for(let i=0;i<64;i++){
 const k=pairedJoint(s,i);if(k<0){assert(i<6);continue}assert.equal(pairedJoint(s,k),i);
 const a=newState(s);a.rotations.set([.51,-.33,.27],i*3);
 const before=a.rotations.slice();assert.equal(mirrorJointRotation(s,a.rotations,i),k);
 assert(a.rotations.every((v,index)=>Math.floor(index/3)===k||v===before[index]));
 evalPose(a);assert(err(matrixAt(s.localR,k),reflected(matrixAt(s.localR,i)))<2e-6,'actual GNM reflected local matrix '+s.jointNames[i]);
 mirrorJointRotation(s,a.rotations,k);assert(quatAt(a.rotations,i).angleTo(quatAt(before,i))<5e-7);
 a.rotations.fill(0,i*3,i*3+3);mirrorJointRotation(s,a.rotations,i);assert(a.rotations.slice(k*3,k*3+3).every(x=>x===0));
}
// Actual bilateral limb directions and rotations with symmetric ancestors.
let b=newState(s);
for(const [n,angles] of [['left_arm',[.42,-.23,.21]],['left_elbow',[.7,.28,-.11]],['left_hand',[.12,.2,.3]],['left_hand_index_2',[.34,0,0]],['right_leg',[.25,-.31,.2]],['right_knee',[.44,.1,-.1]],['right_foot',[.32,.13,.2]]]){
 b.rotations.set(angles,j(n)*3);mirrorJointRotation(s,b.rotations,j(n))
}
evalPose(b);
for(const n of ['left_arm','left_elbow','left_hand','left_hand_index_2','right_leg','right_knee','right_foot']){
 const i=j(n),k=pairedJoint(s,i);assert(err(matrixAt(s.worldR,k),reflected(matrixAt(s.worldR,i)))<5e-6)
}
const dir=(a,b)=>vectorAt(s.worldT,j(b)).sub(vectorAt(s.worldT,j(a))).normalize();
for(const [a,b] of [['arm','elbow'],['elbow','hand'],['leg','knee'],['knee','foot']]){
 const l=dir('left_'+a,'left_'+b).applyMatrix3(S),r=dir('right_'+a,'right_'+b);
 assert(l.dot(r)>.995,'bilateral direction '+a+' '+l.dot(r));
}
for(const n of ['left_hand','right_hand','left_foot','right_foot']){
 const a=newState(s);a.translation.set([.25,.1,-.3]);evalPose(a);
 const i=j(n),mid=s.jointParents[i],root=s.jointParents[mid],start=vectorAt(s.worldT,root),end=vectorAt(s.worldT,i),wanted=start.clone().lerp(end,.8).add(new Vector3(0,0,.07)),copy=newState(s);copy.translation.set(a.translation);
 const residual=mirroredIK(s,a,i,wanted);assert(residual<.001);
 assert(vectorAt(s.worldT,i).distanceTo(wanted)<.001);
 const source=serialize(a);
 for(const k of [root,mid])assert(err(matrixAt(s.localR,pairedJoint(s,k)),reflected(matrixAt(s.localR,k)))<2e-6);
 const opposite=vectorAt(s.worldT,pairedJoint(s,i)),pivot=vectorAt(s.worldT,j('hips')),mirrored=vectorAt(s.worldT,i).sub(pivot).applyMatrix3(S).add(pivot);
 console.log(n,'source residual',residual,'mirror endpoint distance',opposite.distanceTo(mirrored));
 assert(opposite.distanceTo(mirrored)<.04);
 solveIK(s,copy,i,wanted);for(const k of [root,mid])assert.deepEqual(a.rotations.slice(k*3,k*3+3),copy.rotations.slice(k*3,k*3+3));assert.equal(serialize(a),source);
 assert.deepEqual(a.translation,copy.translation);
}
assert(mirroredLegEditBlocked(s,j('left_foot'),{right_foot:{}}));assert(mirroredLegEditBlocked(s,j('right_knee'),{left_foot:{}}));
assert(!mirroredLegEditBlocked(s,j('left_hand'),{right_foot:{}}));assert(!mirroredLegEditBlocked(s,j('head'),{left_foot:{}}));assert(!mirroredLegEditBlocked(s,j('left_foot'),{}));
console.log('P5.2 symmetry PASS: all 29 pairs, actual local/world matrix reflection, FK round-trip/reset, mirrored wrist and ankle IK, pin protections.');
