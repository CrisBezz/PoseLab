// Original capture retargeting. No independent deformation kernel:
// all character transforms use the same GNM FK/skin and pose owner as P1/P2.
import * as T from './vendor/three.module.js';
import {newState,vectorAt,matrixAt,quatAt,axisAngle,addWorldRotation} from './pose.js';
import {photoLandmarks,fitPhotoPose} from './photo-pose.js?v=P34.0';
const clamp=T.MathUtils.clamp,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const FACE_DIMS=13;
export const copyState=(s,source)=>{const a=newState(s);for(const k of Object.keys(a))a[k].set(source[k]);return a};
const evaluate=(s,a,only=false)=>s.evaluate(a.identity,a.expression,a.rotations,a.translation,only);
const valid=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
const fromMP=(p,aspect=1)=>V(p.x*aspect,-p.y,-p.z*aspect);
function basis(x,y){
 if(x.lengthSq()<1e-10||y.lengthSq()<1e-10)return null;
 x=x.clone().normalize();y=y.clone().addScaledVector(x,-y.dot(x));if(y.lengthSq()<1e-10)return null;
 y.normalize();let z=x.clone().cross(y).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
function handFrame(p){return basis(p(5).sub(p(17)),p(9).sub(p(0)))}
function jointQuat(s,j){const e=matrixAt(s.worldR,j).elements;return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1))}
function worldAim(s,a,name,child,target){
 const j=s.jointMap[name],k=s.jointMap[child];if(j===undefined||k===undefined||target.lengthSq()<1e-10)return false;
 a.rotations.fill(0,j*3,j*3+3);evaluate(s,a,true);
 const from=vectorAt(s.worldT,k).sub(vectorAt(s.worldT,j));if(from.lengthSq()<1e-10)return false;
 addWorldRotation(s,a.rotations,j,new T.Quaternion().setFromUnitVectors(from.normalize(),target.clone().normalize()));evaluate(s,a,true);return true;
}
// Prefer wrist association against the body (unmirrored input), not the displayed preview.
export function associateHands(result,body){
 const found=[],used=new Set(),wrists=body?.landmarks?.[0];
 for(let i=0;i<(result?.worldLandmarks?.length||0);i++){
  const world=result.worldLandmarks[i],image=result.landmarks?.[i],category=(result.handedness?.[i]||result.handednesses?.[i])?.[0];
  if(world?.length!==21||!world.every(valid)||image?.length!==21||!image.every(valid))continue;
  let side=category?.categoryName?.toLowerCase();
  if(wrists){
   const dist=idx=>{const w=wrists[idx];return w&&valid(w)&&(w.visibility??0)>.45?Math.hypot(w.x-image[0].x,w.y-image[0].y):Infinity};
   let l=dist(15),r=dist(16);if(Math.min(l,r)<.2)side=l<r?'left':'right';
  }
  if(!['left','right'].includes(side)||(!wrists&&(category?.score??0)<.5)||used.has(side))continue;
  used.add(side);found.push({side,world,image});
 }
 return found;
}
export function selectedHands(result,body,side='both'){
 return associateHands(result,body).filter(hand=>side==='both'||hand.side===side);
}
// Timed capture must have a fresh reliable observation of the requested
// channel(s), not merely a pose accumulated earlier in the session.
export function canFreezeTimed(stats,channels,side='both'){
 if(!Array.isArray(channels)||!channels.length)return false;
 return channels.every(channel=>{
  if(channel==='body')return stats.body>=8;
  if(channel==='face')return stats.face===true;
  if(channel==='hands'){
   const sides=stats.handSides||[];
   return side==='both'?sides.includes('left')&&sides.includes('right'):sides.includes(side);
  }
  return false;
 });
}
export function fitHand(s,a,hand){
 const side=hand.side,world=hand.world;if(!['left','right'].includes(side)||world.length!==21||!world.every(valid))return 0;
 const p=i=>fromMP(world[i]),target=handFrame(p);if(!target)return 0;
 const prefix=side+'_hand',wrist=s.jointMap[prefix];evaluate(s,a,true);
 const at=n=>vectorAt(s.worldT,s.jointMap[n]),from=basis(at(prefix+'_index_1').sub(at(prefix+'_pinky_1')),at(prefix+'_middle_1').sub(at(prefix)));
 if(!from)return 0;
 addWorldRotation(s,a.rotations,wrist,target.clone().multiply(from.invert()));evaluate(s,a,true);
 let changed=1;
 for(const [finger,base] of [['thumb',1],['index',5],['middle',9],['ring',13],['pinky',17]])for(let j=1;j<=3;j++){
  if(worldAim(s,a,prefix+'_'+finger+'_'+j,prefix+'_'+finger+'_'+(j+1),p(base+j).sub(p(base+j-1))))changed++;
 }
 return changed;
}
// Head-local landmarks, with scale removed by the outer eye-corner span.
// 2D local X/Y expression fitting deliberately excludes monocular relative Z.
function faceFrame(points){
 const left=points[263],right=points[33],top=points[10],bridge=points[6];
 if(!left||!right||!top||!bridge)return null;
 const span=left.distanceTo(right),origin=left.clone().add(right).multiplyScalar(.5),q=basis(left.clone().sub(right),top.clone().sub(bridge));
 return q&&span>1e-5?{q,span,origin}:null;
}
export function faceFeatures(points,ids){
 const f=faceFrame(points);if(!f)return null;
 const inv=f.q.clone().invert(),features=[];
 for(const i of ids){let p=points[i];if(!p)return null;let d=p.clone().sub(f.origin).applyQuaternion(inv).multiplyScalar(1/f.span);features.push(d.x,d.y)}
 return {...f,features};
}
// MediaPipe Face Landmarker v0.10.21 exposes actual independent look
// and blink coefficients. These are relative gaze signals, not metric angles.
export function gazeSignals(result){
 const categories=result?.faceBlendshapes?.[0]?.categories;
 if(!Array.isArray(categories))return null;
 const values=Object.fromEntries(categories.map(c=>[c.categoryName,c.score])),out={};
 for(const side of ['left','right']){
  const suffix=side==='left'?'Left':'Right',get=name=>values[name+suffix],keys=['eyeLookOut','eyeLookIn','eyeLookUp','eyeLookDown','eyeBlink'];
  if(!keys.every(k=>Number.isFinite(get(k))))continue;
  const sign=side==='left'?1:-1;
  out[side]={x:sign*(clamp(get('eyeLookOut'),0,1)-clamp(get('eyeLookIn'),0,1)),y:clamp(get('eyeLookUp'),0,1)-clamp(get('eyeLookDown'),0,1),blink:clamp(get('eyeBlink'),0,1)};
 }
 return Object.keys(out).length?out:null;
}
export function observeFace(result,aspect,ids){
 const data=result?.faceLandmarks?.[0];if(!data||data.length<468||!Number.isFinite(aspect)||aspect<=0||!ids.every(i=>valid(data[i])))return null;
 const features=faceFeatures(Object.fromEntries(ids.map(i=>[i,fromMP(data[i],aspect)])),ids);return features?{...features,gaze:gazeSignals(result)}:null;
}
export function bindingPoints(vertices,binding){
 const result={};
 for(const [i,{ids,w}] of Object.entries(binding.points)){
  if(ids.length!==3||w.length!==3||!ids.every(j=>Number.isInteger(j)&&j>=0&&j*3+2<vertices.length)||!w.every(Number.isFinite))throw Error('Invalid face binding.');
  const p=V();for(let k=0;k<3;k++)p.addScaledVector(vectorAt(vertices,ids[k]),w[k]);result[i]=p;
 }return result;
}
export function buildFaceFit(s,source,binding){
 const ids=Object.keys(binding.points).map(Number).sort((a,b)=>a-b),a=copyState(s,source);a.rotations.fill(0);a.translation.fill(0);
 const features=()=>faceFeatures(bindingPoints(evaluate(s,a),binding),ids).features;
 const base=features(),columns=[];
 for(let j=0;j<FACE_DIMS;j++){
  const original=a.expression[j];a.expression[j]=original+.5;const plus=features();a.expression[j]=original-.5;const minus=features();a.expression[j]=original;
  columns.push(plus.map((v,i)=>v-minus[i]));
 }
 evaluate(s,source);
 return {ids,base,columns};
}
// Ridge least squares on actual GNM expression response columns. The input is
// neutral-relative observed landmark motion, not invented ARKit/PCA weights.
export function solveExpression(fit,baseline,observed,strength=1){
 const n=fit.columns.length,m=observed.length;
 if(m!==baseline.length||m!==fit.base.length||!observed.every(Number.isFinite)||!baseline.every(Number.isFinite))return null;
 const delta=observed.map((x,i)=>clamp(x-baseline[i],-.22,.22)*strength),A=[],b=[];
 for(let j=0;j<n;j++){
  const col=fit.columns[j];A[j]=Array.from({length:n},(_,k)=>col.reduce((sum,v,i)=>sum+v*fit.columns[k][i],0)+(j===k?.0015:0));
  b[j]=col.reduce((sum,v,i)=>sum+v*delta[i],0);
 }
 for(let i=0;i<n;i++){
  let pivot=i;for(let k=i+1;k<n;k++)if(Math.abs(A[k][i])>Math.abs(A[pivot][i]))pivot=k;
  [A[i],A[pivot]]=[A[pivot],A[i]];[b[i],b[pivot]]=[b[pivot],b[i]];const d=A[i][i];
  if(!Number.isFinite(d)||Math.abs(d)<1e-10)return null;
  for(let k=i;k<n;k++)A[i][k]/=d;b[i]/=d;
  for(let j=0;j<n;j++)if(j!==i){const r=A[j][i];for(let k=i;k<n;k++)A[j][k]-=r*A[i][k];b[j]-=r*b[i]}
 }
 return b.map(v=>clamp(v,-3,3));
}
export function calibrateFace(s,state,observation){
 if(!observation)return null;evaluate(s,state,true);
 return {features:observation.features.slice(),frame:observation.q.clone(),head:jointQuat(s,s.jointMap.head),expression:state.expression.slice(),gaze:observation.gaze??null,eyeRotations:Object.fromEntries(['left','right'].map(side=>{const i=s.jointMap[side+'_eye']*3;return [side,state.rotations.slice(i,i+3)]}))};
}
export function fitGaze(s,a,neutral,observation){
 let count=0;
 for(const side of ['left','right']){
  const origin=neutral?.gaze?.[side],current=observation?.gaze?.[side],base=neutral?.eyeRotations?.[side];
  // Closed / occluded eyes hold their last valid orientation.
  if(!origin||!current||!base||origin.blink>.55||current.blink>.65)continue;
  const k=s.jointMap[side+'_eye'],yaw=clamp(current.x-origin.x,-1,1)*Math.PI/6,pitch=-clamp(current.y-origin.y,-1,1)*25*Math.PI/180;
  if(Math.abs(yaw)+Math.abs(pitch)<1e-7){a.rotations.set(base,k*3);count++;continue}
  // The gaze delta is in head-template coordinates; transform it into
  // the solver's actual bone-aligned local eye rotation frame.
  const e=matrixAt(s.boneOrientations,k).elements;
  const basisQ=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1));
  const delta=new T.Quaternion().setFromAxisAngle(V(0,1,0),yaw).multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),pitch));
  const neutralLocal=quatAt(base,0);
  axisAngle(basisQ.clone().invert().multiply(delta).multiply(basisQ).multiply(neutralLocal)).toArray(a.rotations,k*3);count++;
 }
 return count;
}
export function fitFace(s,a,fit,neutral,observation,strength=1,trackEyes=true){
 if(!neutral||!observation)return {head:false,expression:false,eyes:0};
 const delta=observation.q.clone().multiply(neutral.frame.clone().invert()),angle=delta.angleTo(new T.Quaternion());
 if(!Number.isFinite(angle)||angle>Math.PI*.7)return {head:false,expression:false,eyes:0};
 evaluate(s,a,true);const j=s.jointMap.head,desired=delta.clone().multiply(neutral.head);
 addWorldRotation(s,a.rotations,j,desired.multiply(jointQuat(s,j).invert()));
 // Large out-of-plane head turns make monocular expression fit unreliable.
 let expression=false;
 if(angle<Math.PI/3){
  const coeff=solveExpression(fit,neutral.features,observation.features,strength);
  if(coeff){for(let i=0;i<FACE_DIMS;i++)a.expression[i]=clamp(neutral.expression[i]+coeff[i],-3,3);expression=true}
 }
 return {head:true,expression,eyes:trackEyes&&angle<Math.PI/3?fitGaze(s,a,neutral,observation):0};
}
export function blendCapture(s,previous,target,alpha){
 const a=copyState(s,previous);alpha=clamp(alpha,0,1);
 for(let j=0;j<s.numControlJoints;j++){
  const k=j*3;
  if(previous.rotations[k]===target.rotations[k]&&previous.rotations[k+1]===target.rotations[k+1]&&previous.rotations[k+2]===target.rotations[k+2])continue;
  if(alpha===1){a.rotations.set(target.rotations.subarray(k,k+3),k);continue}
  axisAngle(quatAt(previous.rotations,j).slerp(quatAt(target.rotations,j),alpha)).toArray(a.rotations,k)
 }
 for(const key of ['translation','expression'])for(let i=0;i<a[key].length;i++)a[key][i]=previous[key][i]+alpha*(target[key][i]-previous[key][i]);
 return a;
}
export function captureFrame(s,source,{body,hands,face},options){
 let a=copyState(s,source),stats={body:0,hands:0,handSides:[],face:false,expression:false,eyes:0};
 if(body)try{const fitted=fitPhotoPose(s,a,photoLandmarks(body,options.aspect),{threshold:options.threshold,ground:options.ground,limitBends:true,fastFK:true});a=fitted.state;stats.body=fitted.changed.length}catch{}
 for(const hand of selectedHands(hands,body,options.handSide)){if(fitHand(s,a,hand)>0){stats.hands++;stats.handSides.push(hand.side)}}
 if(face&&options.faceFit&&options.neutral){
  const f=fitFace(s,a,options.faceFit,options.neutral,observeFace(face,options.aspect,options.faceFit.ids),options.expressionStrength,options.trackEyes!==false);
  stats.face=f.head;stats.expression=f.expression;stats.eyes=f.eyes;
 }
 if(!Object.values(a).every(v=>v.every(Number.isFinite)))throw Error('Invalid capture frame.');
 evaluate(s,source);
 return {state:blendCapture(s,source,a,options.snapWhen?.(stats)?1:options.alpha),stats};
}
