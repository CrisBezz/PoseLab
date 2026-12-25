import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {extendModel} from '../Studio/model.js';
import {newState,applyPreset,quatAt} from '../Studio/pose.js';
import {makePose,blendPose,applyHandPreset} from '../Studio/pose-library.js';
import {composePose,regionJoints,resetRegion,reflectPose,POSE_REGIONS} from '../Studio/pose-compose.js';
import {pairedJoint,mirrorJointRotation} from '../Studio/pose-symmetry.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),a=newState(s),b=newState(s);
applyPreset(s,a.rotations,'stride');applyPreset(s,b.rotations,'wave');applyHandPreset(s,b,'left','fist');a.translation.set([.2,.3,.4]);b.translation.set([-.3,.2,1]);
a.identity[0]=.4;a.expression[0]=.3;
const start=makePose('Stride',a),target=makePose('Wave',b);
for(const scope of Object.keys(POSE_REGIONS)){
 const mask=new Set(regionJoints(s,scope)),p=composePose(s,start,target,scope);
 assert(mask.size>0);
 for(let j=0;j<64;j++)assert.deepEqual(p.rotations.slice(j*3,j*3+3),(mask.has(j)?target:start).rotations.slice(j*3,j*3+3));
 assert.deepEqual(p.translation,scope==='all'?target.translation:start.translation);
 blendPose(a,start,p,.45);
 for(let j=0;j<64;j++)if(!mask.has(j))assert.deepEqual([...a.rotations.slice(j*3,j*3+3)],start.rotations.slice(j*3,j*3+3));
 assert.equal(a.identity[0],Math.fround(.4));assert.equal(a.expression[0],Math.fround(.3));
 const r=resetRegion(s,start,scope);for(let j=0;j<64;j++)assert.deepEqual(r.rotations.slice(j*3,j*3+3),mask.has(j)?[0,0,0]:start.rotations.slice(j*3,j*3+3));
}
assert.equal(regionJoints(s,'hands').length,40);assert.equal(regionJoints(s,'leftArm').length,24);assert.equal(regionJoints(s,'legs').length,8);assert.equal(regionJoints(s,'head').length,4);
const f=reflectPose(s,start,'flip'),ff=reflectPose(s,{rotations:Float32Array.from(f.rotations),translation:f.translation},'flip');
for(let j=0;j<64;j++)assert(quatAt(start.rotations,j).angleTo(quatAt(ff.rotations,j))<5e-7);
assert.deepEqual(f.translation,start.translation);
for(const [action,side] of [['leftToRight','left_'],['rightToLeft','right_']]){
 const actual=reflectPose(s,target,action),expected=Float32Array.from(target.rotations);
 for(let j=0;j<64;j++)if(s.jointNames[j].startsWith(side)&&pairedJoint(s,j)>=0)mirrorJointRotation(s,expected,j);
 assert.deepEqual(Float32Array.from(actual.rotations),expected);assert.deepEqual(actual.translation,target.translation);
}
console.log('P10.0 region composition: all 12 masks, exact untouched joints/root during partial blending, shape/expression retained; real GNM reflection round trip and side copy.');
