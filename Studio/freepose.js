// Pelvis and free-position targets use the authoritative GNM FK solver.
// No independent deformation kernel or physics, no invented bone lengths.
// Normal endpoints retain the existing analytical IK. Freepose expands
// positional targets; impossible geometry is length-limited or refused.
import * as T from './vendor/three.module.js';
import {addWorldRotation,chainFor,matrixAt,solveIK,vectorAt} from './pose.js?v=P48.0';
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

// The visible grid sits 5 mm below the Y=0 contact plane. Measure the real
// deformed foot/toe vertices from the genuine sparse skinning, not ankle
// height or a fixed shoe offset (which fails on stylised proportions).
const FLOOR=0,GROUND_TOL=.0015,CONTACT=.012,footNames=['left_foot','right_foot'],footIndexCache=new WeakMap();
function full(s,a){return s.evaluate(a.identity,a.expression,a.rotations,a.translation)}
function footIndices(s){
 if(footIndexCache.has(s))return footIndexCache.get(s);
 const groups={left_foot:[],right_foot:[]};
 const side=Array.from(s.rigCtrlIdx,c=>footNames.find(n=>s.jointNames[c]===n||s.jointNames[c]===n.replace('_foot','_toe_base')));
 for(let i=0;i<s.numVertices;i++){
  let l=0,r=0;
  for(let k=0;k<5;k++){const w=s.sparseW[i*5+k],n=side[s.sparseJ[i*5+k]];if(n==='left_foot')l+=w;else if(n==='right_foot')r+=w}
  if(l>.5)groups.left_foot.push(i);if(r>.5)groups.right_foot.push(i);
 }
 footIndexCache.set(s,groups);return groups;
}
export function soleHeights(s,a){
 const v=full(s,a),groups=footIndices(s),out={};
 for(const n of footNames){let low=Infinity;for(const i of groups[n])low=Math.min(low,v[i*3+1]);if(!Number.isFinite(low))throw Error('Cannot measure foot surface.');out[n]=low}
 return out;
}
// Enabling the option brings the lowest foot to floor, unless an explicit
// ankle pin takes precedence. A lifted opposite foot stays lifted.
export function seatFeetOnGround(s,a,pins={}){
 const b=prior(a);
 try{
  const low=Math.min(...Object.values(soleHeights(s,a)));
  if(pinEntries(pins).length){if(low<FLOOR-GROUND_TOL)throw Error('Unpin the underground foot before enabling ground contact.');return {accepted:true}}
  if(Math.abs(low-FLOOR)>GROUND_TOL/2){
   const y=a.translation[1]+FLOOR-low;
   if(Math.abs(y)>Math.max(ROOT_LIMIT,Math.abs(b.trans[1]))+EPS)throw Error('Ground is outside root translation range.');
   a.translation[1]=y;
  }
  if(Math.min(...Object.values(soleHeights(s,a)))<FLOOR-GROUND_TOL)throw Error('Could not place the foot surface on the ground.');
  return {accepted:true};
 }catch(e){restore(s,a,b);return {accepted:false,reason:e.message}}
}
// Transient floor contacts hold the current ankle world position while
// pulling the pelvis or knee, but are not session pins. A foot itself may
// slide on the plane or lift off it. Explicit pins always win.
export function moveGroundedTarget(s,a,j,target,pins={}){
 const b=prior(a);
 try{
  if(!isFiniteVector(target))throw Error('Invalid ground target.');
  const name=s.jointNames[j],before=soleHeights(s,a),contacts={...pins},isFoot=footNames.includes(name);
  const q=isFoot?orientation(s,j):null;
  for(const n of footNames){
   if(n!==name&&!pins[n]&&before[n]<=FLOOR+CONTACT&&before[n]>=FLOOR-GROUND_TOL)contacts[n]=position(s,s.jointMap[n]);
  }
  let requested=target.clone();
  if(isFoot)requested.y=Math.max(requested.y,position(s,j).y+FLOOR-before[name]);
  const result=moveFreeposeTarget(s,a,j,requested,contacts);
  if(!result.accepted)throw Error(result.reason);
  if(isFoot)holdOrientation(s,a,j,q);
  // A foot may have landed during this sample. Resolve any penetration
  // against the new deformed soles, holding world orientation and X/Z.
  // Small differences from blended ankle skin are handled by bounded recheck.
  let constrained=isFoot&&requested.y>target.y+EPS;
  for(let pass=0;pass<4;pass++){
   const levels=soleHeights(s,a);
   if(footNames.every(n=>levels[n]>=FLOOR-GROUND_TOL))break;
   for(const n of footNames)if(levels[n]<FLOOR-GROUND_TOL){
    if(pins[n])throw Error('Ground contact conflicts with an explicit ankle pin.');
    const k=s.jointMap[n],q=orientation(s,k),t=position(s,k);t.y+=FLOOR-levels[n]+.0004;
    if(solveIK(s,a,k,t,{jointsOnly:true})>PIN_TOL)throw Error('Ground contact: leg cannot reach the floor at that position.');
    holdOrientation(s,a,k,q);constrained=true;
   }
  }
  const levels=soleHeights(s,a);
  if(footNames.some(n=>levels[n]<FLOOR-GROUND_TOL)||!rotationsValid(a)||!heldPins(s,pins))throw Error('Ground contact: last valid pose held.');
  return {accepted:true,limited:result.limited,error:position(s,j).distanceTo(target),groundLimited:constrained};
 }catch(e){restore(s,a,b);return {accepted:false,reason:e.message}}
}
