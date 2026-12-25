// Photo-to-pose uses the existing GNM forward solver and FK rotation owner.
// MediaPipe's image/world coordinates: +X right, +Y down, smaller Z nearer.
// GNM camera front: +X right, +Y up, +Z nearer. No shape/identity fitting.
import * as T from './vendor/three.module.js';
import {HEAD_POINTS} from './head-reference.js?v=P5.1';
import {newState,vectorAt,matrixAt,addWorldRotation,solveIK} from './pose.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const EPS=1e-6,deg=Math.PI/180;
export const LANDMARK_NAMES=['Nose','Left eye inner','Left eye','Left eye outer','Right eye inner','Right eye','Right eye outer','Left ear','Right ear','Mouth left','Mouth right','Left shoulder','Right shoulder','Left elbow','Right elbow','Left wrist','Right wrist','Left pinky','Right pinky','Left index','Right index','Left thumb','Right thumb','Left hip','Right hip','Left knee','Right knee','Left ankle','Right ankle','Left heel','Right heel','Left toe','Right toe'];
export const LINKS=[[0,7],[0,8],[11,12],[11,13],[13,15],[15,17],[15,19],[12,14],[14,16],[16,18],[16,20],[11,23],[12,24],[23,24],[23,25],[25,27],[27,29],[29,31],[27,31],[24,26],[26,28],[28,30],[30,32],[28,32]];
const cloneState=(s,source)=>{let copy=newState(s);for(const k of Object.keys(copy))copy[k].set(source[k]);return copy};
const copyPoint=p=>({x:p.x,y:p.y,z:p.z,visibility:p.visibility,presence:p.presence});
const validPoint=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
const confidence=p=>Math.min(Number.isFinite(p?.visibility)?T.MathUtils.clamp(p.visibility,0,1):0,Number.isFinite(p?.presence)?T.MathUtils.clamp(p.presence,0,1):1);
export function photoLandmarks(result,aspect){
 const image=result?.landmarks?.[0],world=result?.worldLandmarks?.[0];
 if(!Array.isArray(image)||!Array.isArray(world)||image.length!==33||world.length!==33||!image.every(validPoint)||!world.every(validPoint)||!Number.isFinite(aspect)||aspect<=0)throw Error('No complete person detected. Try a clear full-body photograph.');
 const points=image.map((p,i)=>({image:copyPoint(p),world:copyPoint(world[i]),confidence:Math.min(confidence(p),confidence(world[i])),edited:false}));
 // Estimate a local orthographic metres-per-image-height scale. This maps
 // manual 2D corrections approximately; the original inferred depth is retained.
 const scales=[];
 for(const [a,b] of [...LINKS,[23,11],[24,12]]){
  const p=points[a],q=points[b];if(Math.min(p.confidence,q.confidence)<.6)continue;
  const screen=Math.hypot((p.image.x-q.image.x)*aspect,p.image.y-q.image.y);
  const metres=Math.hypot(p.world.x-q.world.x,p.world.y-q.world.y);
  if(screen>.025&&metres>.015)scales.push(metres/screen);
 }
 scales.sort((a,b)=>a-b);
 return {points,aspect,scale:T.MathUtils.clamp(scales[Math.floor(scales.length/2)]||2,.2,8)};
}
export function editLandmark(data,index,x,y){
 if(!data?.points?.[index]||![x,y].every(Number.isFinite))return false;
 const p=data.points[index];x=T.MathUtils.clamp(x,0,1);y=T.MathUtils.clamp(y,0,1);
 p.world.x+=(x-p.image.x)*data.aspect*data.scale;
 p.world.y+=(y-p.image.y)*data.scale;
 p.image.x=x;p.image.y=y;p.edited=true;return true;
}
export const landmarkConfidence=p=>p?.edited?1:p?.confidence||0;
const mpVec=p=>V(p.world.x,-p.world.y,-p.world.z);
const avg=(a,b)=>a.clone().add(b).multiplyScalar(.5);
function direction(a,b){const v=b.clone().sub(a);return v.length()>EPS?v.normalize():null}
function basis(right,up){
 if(right.length()<EPS||up.length()<EPS)return null;
 let x=right.clone().normalize(),y=up.clone().addScaledVector(x,-up.dot(x));
 if(y.length()<EPS)return null;y.normalize();
 const z=x.clone().cross(y).normalize();y=z.clone().cross(x);
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
// A GNM head with zero pose has a world-aligned anatomical frame. The
// head-joint-to-eye vector is ~49 degrees forward of vertical and is NOT
// a face up-vector. Compare matching eye/mouth surface landmarks instead.
const headFrames=new WeakMap();
export function neutralHeadFrame(s){
 if(headFrames.has(s))return headFrames.get(s).clone();
 const vertex=i=>vectorAt(s.templateVertices,i);
 const point=i=>{const {ids,w}=HEAD_POINTS[i],q=V();for(let k=0;k<3;k++)q.addScaledVector(vertex(ids[k]),w[k]);return q};
 const left=avg(point(263),point(362)),right=avg(point(33),point(133)),mouth=avg(point(61),point(291));
 const q=basis(left.clone().sub(right),avg(left,right).sub(mouth));
 if(!q)throw Error('Canonical neutral face frame unavailable.');
 headFrames.set(s,q);return q.clone();
}
function headWorldQuat(s,j){const e=matrixAt(s.worldR,j).elements;return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1))}
function observedHead(s,p,reliable){
 // Eye-to-mouth is a corresponding facial direction (not nose-to-ear
 // depth, whose anatomical offset varies and is noisy on monocular pose).
 if(reliable(2,5,9,10)){
  const x=p(2).sub(p(5)),up=avg(p(2),p(5)).sub(avg(p(9),p(10)));
  const q=basis(x,up);
  if(q&&x.length()>.025&&up.length()>.025){
   const result=q.multiply(neutralHeadFrame(s).invert());
   const actualUp=V(0,1,0).applyQuaternion(result);
   // Refuse a near-horizontal/inverted inferred face frame. The ears can
   // still provide useful yaw/roll; detailed pitch is left to face capture.
   if(actualUp.y>.35)return {q:result,mode:'eye-mouth'};
  }
 }
 if(reliable(0,7,8)){
  const lateral=p(7).sub(p(8));
  const q=lateral.length()>.035?basis(lateral,V(0,1,0)):null;
  if(q)return {q,mode:'ears-upright'};
 }
 return null;
}
function boundedDirection(upper,lower,max){
 const angle=upper.angleTo(lower);
 if(angle<=max)return {dir:lower,clamped:false};
 let transverse=lower.clone().addScaledVector(upper,-lower.dot(upper));
 if(transverse.length()<EPS){transverse=V(0,0,1).addScaledVector(upper,-upper.z);if(transverse.length()<EPS)transverse=V(1,0,0).addScaledVector(upper,-upper.x)}
 return {dir:upper.clone().multiplyScalar(Math.cos(max)).addScaledVector(transverse.normalize(),Math.sin(max)),clamped:true};
}
export function fitPhotoPose(s,source,data,{threshold=.55,ground=true,limitBends=true,fastFK=false}={}){
 if(!data||data.points?.length!==33||!Number.isFinite(threshold)||threshold<0||threshold>1)throw Error('Detect photo landmarks first.');
 const state=cloneState(s,source),map=s.jointMap,changed=new Set(),skipped=[],limited=[];
 const reliable=(...ids)=>ids.every(i=>landmarkConfidence(data.points[i])>=threshold&&validPoint(data.points[i].world));
 const p=i=>mpVec(data.points[i]),j=n=>map[n],at=n=>vectorAt(s.worldT,j(n)),evaluate=()=>s.evaluate(state.identity,state.expression,state.rotations,state.translation,fastFK);
 const reset=n=>{state.rotations.fill(0,j(n)*3,j(n)*3+3);evaluate()};
 function align(n,child,target){
  if(!target||target.length()<EPS)return false;
  reset(n);
  const from=direction(at(n),at(child));if(!from)return false;
  addWorldRotation(s,state.rotations,j(n),new T.Quaternion().setFromUnitVectors(from,target.clone().normalize()));
  evaluate();changed.add(n);return true;
 }
 function alignFrame(n,target,sourceFrame){
  if(!target)return false;
  reset(n);
  const from=sourceFrame();if(!from)return false;
  addWorldRotation(s,state.rotations,j(n),target.clone().multiply(from.invert()));evaluate();changed.add(n);return true;
 }
 evaluate();
 if(reliable(11,12,23,24)){
  const up=avg(p(11),p(12)).sub(avg(p(23),p(24)));
  alignFrame('hips',basis(p(23).sub(p(24)),up),()=>basis(at('left_leg').sub(at('right_leg')),avg(at('left_arm'),at('right_arm')).sub(avg(at('left_leg'),at('right_leg')))));
  // Chest frame follows shoulders while leaving detailed lumbar articulation
  // to the manual controls. This avoids distributing invented spine motion.
  alignFrame('spine_3',basis(p(11).sub(p(12)),up),()=>basis(at('left_arm').sub(at('right_arm')),at('neck').sub(at('spine_3'))));
 }else skipped.push('torso');
 const chains=[
  ['left_arm','left_elbow','left_hand',11,13,15,155],['right_arm','right_elbow','right_hand',12,14,16,155],
  ['left_leg','left_knee','left_foot',23,25,27,160],['right_leg','right_knee','right_foot',24,26,28,160]
 ];
 for(const [upper,lower,end,a,b,c,max] of chains){
  let u=reliable(a,b)?direction(p(a),p(b)):null;
  if(u)align(upper,lower,u);else skipped.push(upper);
  let l=reliable(b,c)?direction(p(b),p(c)):null;
  // If parent landmarks are uncertain, retain its rotation and avoid
  // moving the child from an untrustworthy inferred chain.
  if(u&&l){const r=limitBends?boundedDirection(u,l,max*deg):{dir:l,clamped:false};align(lower,end,r.dir);if(r.clamped)limited.push(lower)}
  else skipped.push(lower);
 }
 for(const [foot,toe,heel,tip,ankle] of [['left_foot','left_toe_base',29,31,27],['right_foot','right_toe_base',30,32,28]]){
  if(reliable(heel,tip,ankle))align(foot,toe,direction(p(ankle),p(tip)));else skipped.push(foot);
 }
 // Use an anatomical face frame, not the slanted head-to-eye joint
 // vector. With occlusion use upright ear yaw/roll or retain prior pose.
 const head=observedHead(s,p,reliable);
 if(head){
  const index=j('head');addWorldRotation(s,state.rotations,index,head.q.clone().multiply(headWorldQuat(s,index).invert()));evaluate();changed.add('head');
 }else skipped.push('head');
 if(!changed.size){s.evaluate(source.identity,source.expression,source.rotations,source.translation);throw Error('No reliable joints. Lower the confidence threshold or correct landmarks.')}
 let grounded=false;
 if(ground&&reliable(27,28,29,30,31,32)){
  s.evaluate(state.identity,state.expression,state.rotations,state.translation);let min=Infinity;for(let i=1;i<s.vOut.length;i+=3)min=Math.min(min,s.vOut[i]);if(Number.isFinite(min)){state.translation[1]-=min;grounded=true;}evaluate();
 }
 // Return a private candidate; only the caller commits through one history step.
 if(!Object.values(state).every(a=>a.every(Number.isFinite))){s.evaluate(source.identity,source.expression,source.rotations,source.translation);throw Error('Pose fit was invalid; character unchanged.')}
 s.evaluate(source.identity,source.expression,source.rotations,source.translation);
 return {state,changed:[...changed],skipped,limited,grounded};
}
export function pinFoot(s,state,name){s.evaluate(state.identity,state.expression,state.rotations,state.translation);if(!['left_foot','right_foot'].includes(name))throw Error('Only ankles can be pinned.');return vectorAt(s.worldT,s.jointMap[name])}
export function solveFootPins(s,state,pins){
 let residual=0;
 for(const [name,target] of Object.entries(pins)){
  if(!target)continue;
  s.evaluate(state.identity,state.expression,state.rotations,state.translation);
  const j=s.jointMap[name],before=vectorAt(s.worldT,j).distanceTo(target);
  residual=Math.max(residual,before>.00005?solveIK(s,state,j,target):before);
 }
 return residual;
}
