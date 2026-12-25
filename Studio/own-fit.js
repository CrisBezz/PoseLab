// Independent rig fitting edits canonical GNM rest joints, not the imported
// mesh. Convert screen/world targets into rest coordinates under the existing
// FK parent basis; other joints stay where they were, even in a rotated guide.
import * as T from './vendor/three.module.js';
import {pairedJoint} from './pose-symmetry.js?v=P5.2';
const J=64;
const get=(a,j)=>new T.Vector3().fromArray(a,j*3);
export function normalizeFit(value){
 if(value==null)return null;
 if((!Array.isArray(value)&&!ArrayBuffer.isView(value))||value.length!==J*3||Array.from(value).some(v=>!Number.isFinite(v)||Math.abs(v)>2.5))throw Error('Invalid fitted joint offsets.');
 const a=new Float64Array(value);return a.some(v=>Math.abs(v)>1e-10)?a:null;
}
export function configureFit(s,value){s.fitOffsets=normalizeFit(value);return s.fitOffsets}
// An anatomy guard relative to the actual unmodified physique. Deliberately
// generous for stylised lengths, but never allow coincident/reversed segments.
export function validFit(s){
 const o=s.fitOffsets;if(!o)return true;
 for(let j=1;j<s.numControlJoints;j++){
  const p=s.jointParents[j],v=get(s.jBind,j).sub(get(s.jBind,p)),base=v.clone().sub(get(o,j)).add(get(o,p)),l=base.length();
  if(!v.toArray().every(Number.isFinite)||l>1e-5&&(v.length()<Math.max(.0004,l*.06)||v.length()>l*8||v.dot(base)<-l*v.length()*.85))return false;
 }
 return true;
}
// GNM's actual hand joint is the wrist; all descendants are finger controls.
export function isFitHand(s,j){return j>=0&&/^(left|right)_hand$/.test(s.jointNames[j]||'')}
export function fitGroup(s,j,wholeHand=true){
 if(!Number.isInteger(j)||j<0||j>=J)return [];
 const group=[j];
 if(wholeHand&&isFitHand(s,j)){
  for(let k=j+1;k<J;k++)if(group.includes(s.jointParents[k]))group.push(k);
 }
 return group;
}
export function fitNode(s,state,j,target,mirror=false,wholeHand=true){
 if(!Number.isInteger(j)||j<0||j>=J||!target.toArray().every(Number.isFinite))throw Error('Select a valid fitting node.');
 s.evaluate(state.identity,state.expression,state.rotations,state.translation,true);
 const prev=s.fitOffsets,base=new Float64Array(s.jBind),wanted=new Float64Array(s.worldT);
 if(prev)for(let k=0;k<base.length;k++)base[k]-=prev[k];
 const pair=pairedJoint(s,j),center=s.worldT[(s.jointMap.hips||0)*3],p=target.clone();
 if(mirror&&pair<0&&j!==s.jointMap.hips)p.x=center;
 // Translate the complete hand by one world-space delta, preserving every
 // finger's relative spacing and previous individual edits. Mirrored wrists
 // reach reflected positions while each hand retains its own finger shape.
 function moveGroup(root,to){
  const delta=to.clone().sub(get(wanted,root));
  for(const k of fitGroup(s,root,wholeHand))get(wanted,k).add(delta).toArray(wanted,k*3);
 }
 moveGroup(j,p);
 if(mirror&&pair>=0)moveGroup(pair,new T.Vector3(2*center-p.x,p.y,p.z));
 const next=new Float64Array(J*3),q=new Float64Array(J*3);
 for(let k=0;k<J;k++){
  const par=s.jointParents[k],at=get(wanted,k);
  if(k===0)at.sub(new T.Vector3().fromArray(state.translation));
  else{
   // Invert the actual orthogonal parent world rotation.
   const v=at.sub(get(wanted,par)),r=par*9,m=s.worldR;
   at.set(m[r]*v.x+m[r+3]*v.y+m[r+6]*v.z,m[r+1]*v.x+m[r+4]*v.y+m[r+7]*v.z,m[r+2]*v.x+m[r+5]*v.y+m[r+8]*v.z).add(get(q,par));
  }
  at.toArray(q,k*3);at.sub(get(base,k)).toArray(next,k*3);
 }
 try{
  configureFit(s,next);s.evaluate(state.identity,state.expression,state.rotations,state.translation,true);
  if(!validFit(s))throw Error('Node fit would collapse or over-stretch a bone. Last valid fit kept.');
  return s.fitOffsets;
 }catch(e){configureFit(s,prev);s.evaluate(state.identity,state.expression,state.rotations,state.translation,true);throw e}
}
export function resetFitNode(s,state,j,mirror=false,wholeHand=true){
 const old=s.fitOffsets;if(!old)return null;
 if(!Number.isInteger(j)||j<0||j>=J)throw Error('Select a fitting node.');
 let target;
 try{configureFit(s,null);s.evaluate(state.identity,state.expression,state.rotations,state.translation,true);target=get(s.worldT,j)}
 finally{configureFit(s,old)}
 return fitNode(s,state,j,target,mirror,wholeHand);
}
