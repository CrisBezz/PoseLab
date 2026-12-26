import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {newState,serialize,applyPreset,vectorAt} from '../Studio/pose.js';
import {photoLandmarks,fuseOrthographicPose,fitPhotoPose,editLandmark} from '../Studio/photo-pose.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(raw),ref=newState(s),src=newState(s);
const evaluate=st=>s.evaluate(st.identity,st.expression,st.rotations,st.translation),at=n=>vectorAt(s.worldT,s.jointMap[n]),direction=(a,b)=>at(b).sub(at(a)).normalize();
applyPreset(s,ref.rotations,'stride');
ref.rotations.set([.4,-.3,.6],s.jointMap.left_hand*3);
ref.rotations.set([-.25,.4,.2],s.jointMap.right_hand*3);
evaluate(ref);
const refs={11:'left_arm',12:'right_arm',13:'left_elbow',14:'right_elbow',15:'left_hand',16:'right_hand',17:'left_hand_pinky_1',18:'right_hand_pinky_1',19:'left_hand_index_1',20:'right_hand_index_1',21:'left_hand_thumb_1',22:'right_hand_thumb_1',23:'left_leg',24:'right_leg',25:'left_knee',26:'right_knee',27:'left_foot',28:'right_foot',29:'left_foot',30:'right_foot',31:'left_toe_base',32:'right_toe_base'};
const observations=Array.from({length:33},(_,i)=>({v:at(refs[i]||'head'),confidence:refs[i]?1:0}));
const limbs=[['left_arm','left_elbow'],['left_elbow','left_hand'],['right_arm','right_elbow'],['right_elbow','right_hand'],['left_leg','left_knee'],['left_knee','left_foot'],['right_leg','right_knee'],['right_knee','right_foot'],['left_foot','left_toe_base'],['right_foot','right_toe_base']];
const wanted=limbs.map(([a,b])=>direction(a,b));
const wrist=n=>at(n+'_index_1').add(at(n+'_pinky_1')).multiplyScalar(.5).sub(at(n)).normalize(),wantedWrists=['left_hand','right_hand'].map(wrist);
const projected=(side,sign=1)=>{
 const height=side?3:2.3,aspect=side?.9:1.3,origin=side?.9:.85;
 const image=observations.map(({v,confidence})=>({x:.5+(side?v.z*sign:v.x)/(height*aspect),y:origin-v.y/height,z:0,visibility:confidence,presence:confidence}));
 // Deliberately destroy monocular depth to test true complementary-view
 // geometry rather than accidentally getting it from world landmarks.
 const world=observations.map(({v,confidence})=>({x:side?v.z*sign:v.x,y:-v.y,z:0,visibility:confidence,presence:confidence}));
 return photoLandmarks({landmarks:[image],worldLandmarks:[world]},aspect);
};
const front=projected(false),side=projected(true);
src.identity[10]=1.2;src.expression[4]=.15;src.rotations[s.jointMap.left_hand_index_2*3]=.2;
const before=serialize(src),single=fitPhotoPose(s,src,front,{ground:false,orientWrists:true});evaluate(single.state);
const singleError=limbs.reduce((sum,[a,b],i)=>sum+direction(a,b).angleTo(wanted[i]),0)/limbs.length;
for(const profile of ['left','right']){
 const fused=fuseOrthographicPose(front,profile==='right'?side:projected(true,-1),{profile});
 assert(fused.report.rms<1e-10);assert(fused.report.matched===22);
 const result=fitPhotoPose(s,src,fused.data,{ground:false,orientWrists:true});
 assert.equal(serialize(src),before);assert.deepEqual(result.state.identity,src.identity);assert.deepEqual(result.state.expression,src.expression);
 assert.equal(result.state.rotations[s.jointMap.left_hand_index_2*3],src.rotations[s.jointMap.left_hand_index_2*3]);
 assert(result.changed.includes('left_hand')&&result.changed.includes('right_hand'));
 evaluate(result.state);const cos=limbs.map(([a,b],i)=>direction(a,b).dot(wanted[i])),wrists=['left_hand','right_hand'].map((n,i)=>wrist(n).dot(wantedWrists[i]));
 const dualError=limbs.reduce((sum,[a,b],i)=>sum+direction(a,b).angleTo(wanted[i]),0)/limbs.length;
 console.log(profile,'registered scale',fused.report.scale,'single vs two-view mean angle (deg)',singleError*180/Math.PI,dualError*180/Math.PI,'limb/foot min cosine',Math.min(...cos),'wrist cosines',wrists);
 assert(Math.min(...cos)>.999999);assert(Math.min(...wrists)>.9999);assert(dualError<singleError*.01);
}
const inconsistent=structuredClone(side);inconsistent.points[25].image.y+=.25;
assert.throws(()=>fuseOrthographicPose(front,inconsistent),/disagree vertically/);
const hidden=structuredClone(side);hidden.points[13].confidence=.01;
const occluded=fitPhotoPose(s,src,fuseOrthographicPose(front,hidden).data,{ground:false,orientWrists:true});assert(!occluded.changed.includes('left_arm')&&!occluded.changed.includes('left_elbow')&&!occluded.changed.includes('left_hand'));
assert.deepEqual(occluded.state.rotations.slice(s.jointMap.left_arm*3,s.jointMap.left_arm*3+3),src.rotations.slice(s.jointMap.left_arm*3,s.jointMap.left_arm*3+3));
assert.throws(()=>fitPhotoPose(s,src,{...front,manual:true},{ground:false}),/no single-view depth/);
const empty=structuredClone(side);for(const p of empty.points)p.confidence=0;
assert.throws(()=>fuseOrthographicPose(front,empty),/six matching/);
assert(editLandmark(hidden,13,side.points[13].image.x,side.points[13].image.y));assert(fitPhotoPose(s,src,fuseOrthographicPose(front,hidden).data,{ground:false}).changed.includes('left_elbow'));
console.log('Two-view known GNM limb, ankle and wrist recovery; profile direction, confidence, mismatch refusal, correction, unchanged shape/fingers PASS');
if(process.env.POSEL_TWO_VIEW_FIXTURE){
 const fields=d=>d.points.map((p,i)=>refs[i]?{id:i,x:p.image.x,y:p.image.y}:null).filter(Boolean);
 fs.writeFileSync(process.env.POSEL_TWO_VIEW_FIXTURE,JSON.stringify({front:fields(front),side:fields(side)}));
}
