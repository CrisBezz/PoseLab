import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3} from '../Studio/vendor/three.module.js';
import {newState,serialize,applyPreset,vectorAt} from '../Studio/pose.js';
import {positionTarget,movePelvisTarget,moveFreeposeTarget} from '../Studio/freepose.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(raw),a=newState(s),evalPose=()=>s.evaluate(a.identity,a.expression,a.rotations,a.translation);
const pos=n=>vectorAt(s.worldT,s.jointMap[n]),footRot=n=>s.worldR.slice(s.jointMap[n]*9,s.jointMap[n]*9+9);
const lengths=()=>s.jointNames.map((n,i)=>i?pos(n).distanceTo(vectorAt(s.worldT,s.jointParents[i])):0);
const maxDiff=(x,y)=>Math.max(...x.map((v,i)=>Math.abs(v-y[i])));
const unchangedLengths=()=>assert(maxDiff(lengths(),rest)<1e-6);
applyPreset(s,a.rotations,'apose');evalPose();
const rest=lengths(),pins={left_foot:pos('left_foot'),right_foot:pos('right_foot')},rotations=Object.fromEntries(Object.keys(pins).map(n=>[n,footRot(n)]));
const hip=pos('hips'),before=serialize(a),kneeBefore=pos('left_knee');
assert.equal(positionTarget(s,s.jointMap.hips,'ik',pins),'pelvis');
assert.equal(positionTarget(s,s.jointMap.left_foot,'freepose',pins),null);
assert.equal(positionTarget(s,s.jointMap.left_knee,'ik',pins),null);
assert.equal(positionTarget(s,s.jointMap.left_knee,'freepose',pins),'mid');
for(let i=1;i<=8;i++){
 const target=hip.clone().add(new Vector3(0,-i*.04,0));
 const r=movePelvisTarget(s,a,target,pins);assert(r.accepted,r.reason);assert(pos('hips').distanceTo(target)<1e-6);
 unchangedLengths();
 for(const [n,p] of Object.entries(pins)){assert(pos(n).distanceTo(p)<.00002);assert(maxDiff(Array.from(footRot(n)),rotations[n])<1e-6);}
}
evalPose();assert(s.vOut.every(Number.isFinite));assert(serialize(a)!==before);
assert(pos('left_knee').z>kneeBefore.z+.08,'Crouch bends knee anatomically forward');
console.log('Crouch -0.32m, knees forward by',pos('left_knee').z-kneeBefore.z,'max ankle error',Math.max(...Object.entries(pins).map(([n,p])=>pos(n).distanceTo(p))));
const crouched=serialize(a),r=movePelvisTarget(s,a,hip.clone().add(new Vector3(0,.4,0)),pins);assert(!r.accepted);assert.equal(serialize(a),crouched);for(const [n,p] of Object.entries(pins))assert(pos(n).distanceTo(p)<.00002);
const knee=pos('left_knee'),newKnee=knee.clone().add(new Vector3(.13,0,0));
const bend=moveFreeposeTarget(s,a,s.jointMap.left_knee,newKnee,pins);assert(bend.accepted);assert(pos('left_knee').distanceTo(newKnee)<knee.distanceTo(newKnee));assert(pos('left_knee').distanceTo(knee)>.04);unchangedLengths();
for(const [n,p] of Object.entries(pins)){assert(pos(n).distanceTo(p)<.00002);assert(maxDiff(Array.from(footRot(n)),rotations[n])<1e-6);}
const elbow=pos('left_elbow'),target=elbow.clone().add(new Vector3(0,.15,.1));assert(moveFreeposeTarget(s,a,s.jointMap.left_elbow,target,pins).accepted);assert(pos('left_elbow').distanceTo(elbow)>.05);unchangedLengths();
const head=pos('head'),headTarget=head.clone().add(new Vector3(.08,-.04,.06));const headResult=moveFreeposeTarget(s,a,s.jointMap.head,headTarget,pins);assert(headResult.accepted);assert(pos('head').distanceTo(headTarget)<.01);
unchangedLengths();for(const [n,p] of Object.entries(pins))assert(pos(n).distanceTo(p)<.00002);
const far=moveFreeposeTarget(s,a,s.jointMap.left_hand,new Vector3(5,5,5),pins);assert(far.accepted&&far.limited);unchangedLengths();
assert.equal(positionTarget(s,s.jointMap.left_eye,'freepose',pins),null);const saved=serialize(a);assert(!moveFreeposeTarget(s,a,s.jointMap.left_eye,new Vector3(),pins).accepted);assert.equal(serialize(a),saved);
assert(!moveFreeposeTarget(s,a,s.jointMap.left_hand,new Vector3(NaN,0,0),pins).accepted);assert.equal(serialize(a),saved);
evalPose();assert(s.vOut.every(Number.isFinite));assert(a.rotations.every(v=>Math.abs(v)<=Math.PI+1e-6));
console.log('P47 Freepose actual rig PASS: pinned crouch and ankle orientation, impossible pelvis rollback, knee plane, elbow/head and reach-limited wrist; no bone length change.');
