// Pelvis and free-position targets use the authoritative GNM FK solver.
// No independent deformation kernel or physics, no invented bone lengths.
// Normal endpoints retain the existing analytical IK. Freepose expands
// positional targets; impossible geometry is length-limited or refused.
import * as T from './vendor/three.module.js';
import {addWorldRotation,chainFor,matrixAt,solveIK,vectorAt} from './pose.js?v=P47.0';
const EPS=1e-8,PIN_TOL=.0002,POS_TOL=.002,ROOT_LIMIT=1.5;
const fast=(s,a)=>s.evaluate(a.identity,a.expression,a.rotations,a.translation,true);
const position=(s,j)=>vectorAt(s.worldT,j);
const isFiniteVector=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
const pinEntries=pins=>Object.entries(pins||{}).filter(([,p])=>p);
function orientation(s,j){
 const e=matrixAt(s.worldR,j).elements;
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1)).normalize();
}
function holdOrientation(s,a,j,q){addWorldRotation(s,a.rotations,j,q.clone().multiply(orientation(s,j).invert()));fast(s,a)}
function rotationsValid(a){return a.rotations.every(v=>Number.isFinite(v)&&Math.abs(v)<=2*Math.PI+1e-7)&&a.translation.every(v=>Number.isFinite(v)&&Math.abs(v)<=20)}
function prior(a){return {rot:a.rotations.slice(),trans:a.translation.slice()}}
function restore(s,a,b){a.rotations.set(b.rot);a.translation.set(b.trans);fast(s,a)}
function heldPins(s,pins){return pinEntries(pins).every(([n,t])=>Number.isInteger(s.jointMap[n])&&isFiniteVector(t)&&position(s,s.jointMap[n]).distanceTo(t)<=PIN_TOL)}

// Targets with a meaningful ancestor chain. Hips translates root; IK
// includes that handle and normal wrist / ankle endpoints. Freepose also
// allows proximal arm, elbow/knee, spine2/3, neck and head. Spine1, eyes and
// finger tips remain FK rather than advertising an ambiguous whole-body/face
// solve. Shoulder socket moves through torso; arm root uses shoulder parent.
export function positionTarget(s,j,mode,pins={}){
 const n=s.jointNames[j];if(!n||!['ik','freepose'].includes(mode)||pins[n])return null;
 if(n==='hips')return 'pelvis';
 if(chainFor(s,j))return 'endpoint';
 if(mode!=='freepose')return null;
 if(/^(left|right)_(elbow|knee)$/.test(n))return 'mid';
 if(/^(left|right)_arm$/.test(n))return 'aim';
 if(['spine_2','spine_3','neck','head','left_shoulder','right_shoulder'].includes(n))return 'torso';
 return null;
}

// Refuse invalid/unreachable pelvis requests atomically, never move a pin.
// Capture the ankle's world rotation before changing the pelvis, since
// simply solving the new ankle position would rotate the shoe/foot with leg.
export function movePelvisTarget(s,a,target,pins={}){
 if(!isFiniteVector(target))return {accepted:false,reason:'Invalid pelvis target.'};
 const b=prior(a);
 try{
  fast(s,a);if(!heldPins(s,pins))throw Error('Foot locks are inconsistent with the current pose.');
  const orientations=pinEntries(pins).map(([n,t])=>[s.jointMap[n],t,orientation(s,s.jointMap[n])]);
  let requested=vectorAt(a.translation,0).add(target.clone().sub(position(s,s.jointMap.hips)));
  // Preserve the normal root slider range for direct pelvis movement. An old
  // imported pose outside that range can move back inward without a jump.
  if(requested.toArray().some((v,i)=>Math.abs(v)>Math.max(ROOT_LIMIT,Math.abs(b.trans[i]))+EPS))throw Error('Pelvis translation limit. Last valid position held.');
  requested.toArray(a.translation);fast(s,a);
  for(const [j,t,q] of orientations){
   if(position(s,j).distanceTo(t)>1e-6){
    if(solveIK(s,a,j,t,{jointsOnly:true})>PIN_TOL)throw Error('Foot lock: target out of reach. Last valid position held.');
    holdOrientation(s,a,j,q);
   }
  }
  if(!rotationsValid(a)||!heldPins(s,pins))throw Error('Foot lock: target out of reach. Last valid position held.');
  return {accepted:true,error:position(s,s.jointMap.hips).distanceTo(target),limited:false};
 }catch(e){restore(s,a,b);return {accepted:false,reason:e.message};}
}
function aimAt(s,a,j,target){
 const p=s.jointParents[j];if(p<0)return;
 const from=position(s,j).sub(position(s,p)),to=target.clone().sub(position(s,p));
 if(from.lengthSq()<EPS*EPS||to.lengthSq()<EPS*EPS)return;
 addWorldRotation(s,a.rotations,p,new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()));fast(s,a)
}
// Bounded CCD only along the selected upper-body chain. The root/hip is
// excluded, so torso and shoulder motion cannot implicitly break either pin.
function aimTorso(s,a,j,target){
 const ancestors=[];for(let k=s.jointParents[j];k>0;k=s.jointParents[k])ancestors.push(k);
 let best=a.rotations.slice(),bestError=position(s,j).distanceTo(target);
 for(let pass=0;pass<12&&bestError>POS_TOL;pass++){
  const before=bestError;
  for(const k of ancestors){
   const pivot=position(s,k),from=position(s,j).sub(pivot),to=target.clone().sub(pivot);
   if(from.lengthSq()<EPS*EPS||to.lengthSq()<EPS*EPS)continue;
   addWorldRotation(s,a.rotations,k,new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()));fast(s,a);
   const error=position(s,j).distanceTo(target);
   if(error<bestError){bestError=error;best=a.rotations.slice();}
  }
  if(before-bestError<1e-6)break;
 }
 a.rotations.set(best);fast(s,a)
}
export function moveFreeposeTarget(s,a,j,target,pins={}){
 const kind=positionTarget(s,j,'freepose',pins);
 if(!kind||!isFiniteVector(target))return {accepted:false,reason:'Select a highlighted Freepose target.'};
 if(kind==='pelvis')return movePelvisTarget(s,a,target,pins);
 const b=prior(a);
 try{
  fast(s,a);if(!heldPins(s,pins))throw Error('Foot locks are inconsistent with the current pose.');
  if(kind==='endpoint')solveIK(s,a,j,target,{jointsOnly:true});
  else if(kind==='mid'){
   const n=s.jointNames[j],foot=n.endsWith('_knee')?n.replace('_knee','_foot'):null;
   const pinned=foot&&pins[foot];
   if(pinned){
    // A locked ankle plus knee target determines a bend plane on the exact
    // circle of intersection of the two length spheres. Existing analytical
    // IK then uses that requested plane instead of moving or relocking ankle.
    const end=s.jointMap[foot],q=orientation(s,end);
    if(solveIK(s,a,end,pinned,{jointsOnly:true,bendTarget:target})>PIN_TOL)throw Error('Foot lock: target out of reach. Last valid position held.');
    holdOrientation(s,a,end,q);
   }else aimAt(s,a,j,target);
  }else if(kind==='aim')aimAt(s,a,j,target);
  else aimTorso(s,a,j,target);
  if(!rotationsValid(a)||!heldPins(s,pins))throw Error('Freepose target refused; joint integrity or foot lock would be lost.');
  const error=position(s,j).distanceTo(target);
  if(!Number.isFinite(error))throw Error('Invalid Freepose result.');
  return {accepted:true,error,limited:error>POS_TOL};
 }catch(e){restore(s,a,b);return {accepted:false,reason:e.message};}
}
