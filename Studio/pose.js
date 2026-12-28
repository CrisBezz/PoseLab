import {hasLocalShape,setLocalShape,LOCAL_COUNT,LOCAL_MIN,LOCAL_MAX} from './local-shape.js?v=P51.0';
import {isStylised,setStylised,STYLISED_SHAPE_LIMIT} from './shape-mode.js?v=P51.0';
import * as T from './vendor/three.module.js';
export function vectorAt(a,i){return new T.Vector3().fromArray(a,i*3)}
export function matrixAt(a,i){return new T.Matrix3().set(...a.slice(i*9,i*9+9))}
export function quatAt(a,i){const v=vectorAt(a,i),l=v.length();return l<1e-10?new T.Quaternion():new T.Quaternion().setFromAxisAngle(v.divideScalar(l),l)}
function qFromM(m){let e=m.elements;return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1))}
export function axisAngle(q){q=q.clone().normalize();if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);let l=Math.hypot(q.x,q.y,q.z);return l<1e-10?new T.Vector3():new T.Vector3(q.x,q.y,q.z).multiplyScalar(2*Math.atan2(l,q.w)/l)}
export function getFrame(s,j){let p=s.jointParents[j], parent=p<0?new T.Quaternion():qFromM(matrixAt(s.worldR,p));return parent.multiply(qFromM(matrixAt(s.boneOrientations,j)))}
export function addWorldRotation(s,rot,j,delta){let frame=getFrame(s,j),local=frame.clone().invert().multiply(delta).multiply(frame).multiply(quatAt(rot,j));axisAngle(local).toArray(rot,j*3)}
export function applyPreset(s,rot,key){rot.fill(0);let values=GNMBodyDemo.POSE_PRESETS[key];if(!values)throw Error('Unknown preset');for(const group of GNMBodyDemo.POSE_GROUPS)for(const item of group.items)if(values[item.key]!==undefined)for(const [name,axis,scale] of item.joints)rot[s.jointMap[name]*3+axis]+=values[item.key]*scale*Math.PI/180}
export function chainFor(s,j){if(!/^(left|right)_(hand|foot)$/.test(s.jointNames[j]))return null;let mid=s.jointParents[j];return [s.jointParents[mid],mid,j]}
// Analytical two-segment IK, choosing the existing bend plane (or anatomical forward/back when straight).
export function solveIK(s,state,j,target,{jointsOnly=false,bendTarget=null}={}){let chain=chainFor(s,j);if(!chain)return Infinity;let [a,b,c]=chain,evalPose=()=>s.evaluate(state.identity,state.expression,state.rotations,state.translation,jointsOnly);evalPose();let p=vectorAt(s.worldT,a),m=vectorAt(s.worldT,b),e=vectorAt(s.worldT,c),l1=p.distanceTo(m),l2=m.distanceTo(e),v=target.clone().sub(p),dist=v.length();if(dist<1e-8)v.set(0,-1,0);else v.divideScalar(dist);let d=T.MathUtils.clamp(dist,Math.abs(l1-l2)+1e-5,l1+l2-1e-5);let x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-x*x));let bend=(bendTarget||m).clone().sub(p);bend.addScaledVector(v,-bend.dot(v));if(bend.length()<1e-4&&bendTarget){bend=m.clone().sub(p);bend.addScaledVector(v,-bend.dot(v));}if(bend.length()<1e-4){bend.set(0,0,s.jointNames[j].endsWith('foot')?1:-1);bend.addScaledVector(v,-bend.dot(v));if(bend.length()<1e-4){bend.set(1,0,0);bend.addScaledVector(v,-bend.dot(v));}}bend.normalize();let desiredMid=p.clone().addScaledVector(v,x).addScaledVector(bend,h),desiredEnd=p.clone().addScaledVector(v,d);
 let q=new T.Quaternion().setFromUnitVectors(m.clone().sub(p).normalize(),desiredMid.clone().sub(p).normalize());addWorldRotation(s,state.rotations,a,q);evalPose();m=vectorAt(s.worldT,b);e=vectorAt(s.worldT,c);q.setFromUnitVectors(e.clone().sub(m).normalize(),desiredEnd.clone().sub(m).normalize());addWorldRotation(s,state.rotations,b,q);evalPose();return vectorAt(s.worldT,c).distanceTo(target)}
export function newState(s){return {identity:new Float32Array(s.numIdentity),expression:new Float32Array(s.numExpression),rotations:new Float32Array(s.numControlJoints*3),translation:new Float32Array(3)}}
export const P4_BASIS='gnm-p4-physique-v1';
export const serialize=s=>JSON.stringify({format:'PoseLab',version:s.identity.length===42?1:hasLocalShape(s.identity)?4:isStylised(s.identity)?3:2,model:'GNM Body v4 interactive',...(s.identity.length===42?{}:{basis:P4_BASIS}),...(isStylised(s.identity)?{stylised:true}:{}),...(hasLocalShape(s.identity)?{localShape:Array.from(s.identity.localShape)}:{}),...Object.fromEntries(Object.entries(s).map(([k,v])=>[k,Array.from(v)]))});
export function deserialize(s,text){
 let x=JSON.parse(text);
 if(x.format!=='PoseLab'||x.model!=='GNM Body v4 interactive'||![1,2,3,4].includes(x.version)||x.version!==1&&x.basis!==P4_BASIS||x.version>=3&&x.stylised!==true||x.version<3&&x.stylised!==undefined||x.version!==4&&x.localShape!==undefined||x.version===4&&(!Array.isArray(x.localShape)||x.localShape.length!==LOCAL_COUNT||x.localShape.some(v=>!Number.isFinite(v)||v<LOCAL_MIN-1e-6||v>LOCAL_MAX+1e-6)))throw Error('Unsupported project format');
 const legacy=x.version===1,stylised=x.version>=3,limits={identity:stylised?STYLISED_SHAPE_LIMIT:3,expression:3,rotations:Math.PI*2,translation:20};
 if(!legacy&&(s.identity.length!==96||s.expression.length!==43))throw Error('Expanded physique project requires PoseLab P4 or later.');
 for(let k of Object.keys(s)){
  const n=legacy?({identity:42,expression:16,rotations:192,translation:3}[k]):s[k].length;
  if(!Array.isArray(x[k])||x[k].length!==n||s[k].length<n||x[k].some(v=>!Number.isFinite(v)||Math.abs(v)>limits[k]+1e-7))throw Error('Invalid '+k);
 }
 // All fields validated before mutation. Legacy projects zero-fill only
 // appended modes, without altering any accepted coefficient or retarget.
 for(let k of Object.keys(s)){s[k].fill(0);s[k].set(x[k])}
 setStylised(s.identity,stylised);setLocalShape(s.identity,x.localShape);
}
