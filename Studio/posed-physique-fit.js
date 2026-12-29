// Guided known-pose physique fit. All projection is from actual posed GNM
// geometry; silhouette rows and explicitly marked joint centres are 2D
// observations, never monocular invented depth. Rotations stay fixed.
import {newState,applyPreset} from './pose.js';
import {fuseOrthographicPose,fitPhotoPose} from './photo-pose.js?v=P34.0';
import {validatePhysique} from './physique.js';
import {linearSolve,bodyHeight,yawSilhouette,ROWS} from './physique-fit.js?v=P62.0';
import {buildComparison,fullSilhouetteIoU} from './physique-compare.js?v=P60.0';
import {installLocalShape,setLocalShape,LOCAL_COUNT,LOCAL_MIN,LOCAL_MAX} from './local-shape.js?v=P51.0';
import {setStylised} from './shape-mode.js?v=P51.0';

export const JOINT_GUIDES=Object.freeze(['left_arm','right_arm','left_elbow','right_elbow','left_hand','right_hand','left_leg','right_leg','left_knee','right_knee','left_foot','right_foot']);
export const JOINT_LABELS=['L shoulder','R shoulder','L elbow','R elbow','L wrist','R wrist','L hip','R hip','L knee','R knee','L ankle','R ankle'];
export const GUIDE_LINKS=[[0,1],[0,2],[2,4],[1,3],[3,5],[0,6],[1,7],[6,7],[6,8],[8,10],[7,9],[9,11]];
const sum=a=>a.reduce((x,y)=>x+y,0),rms=(a,b)=>Math.sqrt(sum(a.map((v,i)=>(v-b[i])**2))/Math.max(1,a.length));
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const rowLength=ROWS.length*3;

export function projectedBounds(v,angle){
 const t=angle*Math.PI/180,c=Math.cos(t),d=Math.sin(t);let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(let i=0;i<v.length;i+=3){const x=c*v[i]+d*v[i+2],y=v[i+1];minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
 const h=maxY-minY;if(!Number.isFinite(h)||h<.15)throw Error('Current pose projection is too short to calibrate.');
 return {mid:(minX+maxX)/2,minY,h,width:maxX-minX,c,d};
}
function projectJoint(s,name,b){
 const i=s.jointMap[name]*3,p=s.worldT;
 return [(b.c*p[i]+b.d*p[i+2]-b.mid)/b.h,(p[i+1]-b.minY)/b.h];
}
// Markers stored as normalised image coordinates (edge origin, Y down).
export function projectedGuides(s,v,frame,angle){
 const b=projectedBounds(v,angle),mid=(frame.x0+frame.x1+1)/2,sign=frame.flip?-1:1;
 return Object.fromEntries(JOINT_GUIDES.map(name=>{const [x,y]=projectJoint(s,name,b);return [name,{x:(mid+sign*x*frame.height)/frame.w,y:(frame.y1+1-y*frame.height)/frame.h}]}));
}
export function markerConstraints(views){
 if(!Array.isArray(views)||views.length!==2)throw Error('Provide front and side views of the same known pose.');
 const all=views.map(({frame:f,points},i)=>{
  if(!f||!points||typeof points!=='object'||Array.isArray(points))throw Error('Invalid landmark guide.');
  const a=[];
  for(const [name,p] of Object.entries(points)){
   if(!JOINT_GUIDES.includes(name)||!p||![p.x,p.y].every(Number.isFinite)||p.x<0||p.x>1||p.y<0||p.y>1)throw Error('Invalid anatomical landmark.');
   const x=(p.x*f.w-(f.x0+f.x1+1)/2)/f.height*(f.flip?-1:1),y=(f.y1+1-p.y*f.h)/f.height;
   if(y<-.12||y>1.12||Math.abs(x)>2)throw Error('Marked '+name.replaceAll('_',' ')+' lies outside the registered figure.');
   a.push({name,x,y,view:i});
  }
  if(a.length<4||Math.max(...a.map(p=>p.y))-Math.min(...a.map(p=>p.y))<.18)throw Error('Mark at least four identifiable joint centres covering upper and lower body in each photo.');
  return a;
 });
 const common=all[0].filter(p=>all[1].some(q=>q.name===p.name));
 if(common.length<3)throw Error('Mark at least three of the same joints in both views; omit occluded points instead of guessing.');
 const errors=common.map(p=>Math.abs(p.y-all[1].find(q=>q.name===p.name).y));
 if(Math.max(...errors)>.12||Math.sqrt(sum(errors.map(v=>v*v))/errors.length)>.055)throw Error('Marked joints disagree vertically between photos. Check same pose, side direction and crop.');
 return all.flat();
}
function viewFrameValid(f,m,i){
 if(!(f&&[f.w,f.h,f.x0,f.x1,f.y0,f.y1,f.height].every(Number.isInteger)&&f.w>=64&&f.h>=64&&f.w<=768&&f.h<=768&&f.x0>=0&&f.y0>=0&&f.x1<f.w&&f.y1<f.h&&f.x1>=f.x0&&f.height===f.y1-f.y0+1&&f.height>=64&&typeof f.flip==='boolean'&&(!i?!f.flip:true)&&m instanceof Uint8Array&&m.length===f.w*f.h))return false;
 let x0=f.w,x1=-1,y0=f.h,y1=-1,count=0;for(let k=0;k<m.length;k++){const a=m[k];if(a>1)return false;if(a){const x=k%f.w,y=Math.floor(k/f.w);count++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}}
 return count>=.008*f.w*f.h&&x0===f.x0&&x1===f.x1&&y0===f.y0&&y1===f.y1;
}
function maskRows(f,m){
 const mid=(f.x0+f.x1+1)/2,out=[];
 for(const t of ROWS){
  const row=Math.max(f.y0,Math.min(f.y1,Math.floor(f.y1+1-t*f.height)));let lo=f.w,hi=-1,n=0;
  for(let x=f.x0;x<=f.x1;x++)if(m[row*f.w+x]){lo=Math.min(lo,x);hi=Math.max(hi,x);n++}
  if(!n){out.push(0,0,0);continue}
  const a=(lo-mid)/f.height,b=(hi+1-mid)/f.height;out.push(f.flip?-b:a,f.flip?-a:b,n/f.height*.65);
 }
 return out;
}
function validateRequest(s,request){
 const {rotations,identity,height,views,localRefine,estimatePose}=request;
 if(!Array.isArray(identity)||identity.length!==s.numIdentity||!identity.every(x=>Number.isFinite(x)&&Math.abs(x)<=3)||!Array.isArray(rotations)||rotations.length!==s.numControlJoints*3||!rotations.every(x=>Number.isFinite(x)&&Math.abs(x)<=Math.PI*2)||!Number.isFinite(height)||height<.6||height>2.6||!Array.isArray(views)||views.length!==2||!views.every((v,i)=>viewFrameValid(v.frame,v.mask,i))||typeof localRefine!=='boolean'||estimatePose!==undefined&&typeof estimatePose!=='boolean')throw Error('Invalid known-pose physique request.');
 return markerConstraints(views);
}
const BODY_SLOTS=Array.from({length:82},(_,i)=>i).filter(i=>i<24||(i>=42&&i<=54)||i>=58);
// Optional P58 reference-ONLY pose estimate from complete complementary
// manual joint-centre correspondences. The existing P34 orthographic
// registration & FK retargeter are the only depth/pose owners.
const PHOTO_JOINT_MAP={left_arm:11,right_arm:12,left_elbow:13,right_elbow:14,left_hand:15,right_hand:16,left_leg:23,right_leg:24,left_knee:25,right_knee:26,left_foot:27,right_foot:28};
export function estimateReferencePose(s,source,views,height){
 markerConstraints(views);
 if(!views.every(v=>JOINT_GUIDES.every(name=>v.points[name])))throw Error('To estimate the reference pose, mark all twelve body joint centres in both views. If a limb is hidden, pose it manually and use current pose.');
 const data=views.map(({frame,points})=>{
  const byIndex=Object.fromEntries(Object.entries(points).map(([name,p])=>[PHOTO_JOINT_MAP[name],p]));
  // Physical scale only used by the existing directional FK solver's
  // plausibility tests. We never invent image Z for any observation.
  return {aspect:frame.w/frame.h,scale:height*frame.h/frame.height,points:Array.from({length:33},(_,i)=>{
   const p=byIndex[i],q={x:p?.x??.5,y:p?.y??.5,z:0,visibility:p?1:0,presence:p?1:0};return {image:q,world:{x:0,y:0,z:0},confidence:p?1:0,edited:false};
  })};
 });
 const fused=fuseOrthographicPose(data[0],data[1],{profile:views[1].frame.flip?'left':'right'});
 const result=fitPhotoPose(s,source,fused.data,{ground:false,limitBends:true,orientWrists:false,fastFK:true});
 if(result.limited.length)throw Error('Reference limb bends exceed the safe automatic pose range. Pose manually and retry in current pose.');
 return {rotations:Array.from(result.state.rotations),report:fused.report,changed:result.changed};
}
function validReferenceBends(s,st){
 if(!validatePhysique(s,st))return false;
 const at=n=>Array.from(s.worldT.subarray(3*s.jointMap[n],3*s.jointMap[n]+3));
 for(const [a,b,c,max] of [['left_arm','left_elbow','left_hand',155],['right_arm','right_elbow','right_hand',155],['left_leg','left_knee','left_foot',160],['right_leg','right_knee','right_foot',160]]){
  const x=at(a),y=at(b),z=at(c),u=y.map((v,i)=>v-x[i]),v=z.map((w,i)=>w-y[i]),d=Math.hypot(...u)*Math.hypot(...v);if(d<1e-8||sum(u.map((w,i)=>w*v[i]))/d<Math.cos(max*Math.PI/180)-1e-6)return false;
 }
 return true;
}
// Existing finite-difference least-squares and bounded line-search pattern,
// but no pose nuisance variables: solve only actual body coefficients.
function optimize(slots,measure,valid,passes,goal,progress,guard=()=>true){
 let f=measure(),score=rms(f.vector,goal);
 for(let pass=0;pass<passes;pass++){
  progress(pass,passes,score);
  const n=slots.length,old=slots.map(s=>s.get()),columns=slots.map((s,i)=>{
   const next=old[i]+.12>s.hi?old[i]-.12:old[i]+.12;s.set(next);
   const d=measure().vector.map((x,k)=>(x-f.vector[k])/(next-old[i]));s.set(old[i]);return d;
  });
  const A=Array.from({length:n},()=>new Float64Array(n)),b=new Float64Array(n);
  for(let i=0;i<n;i++){
   for(let j=0;j<=i;j++){let v=0;for(let k=0;k<goal.length;k++)v+=columns[i][k]*columns[j][k];A[i][j]=A[j][i]=v}
   A[i][i]+=slots[i].lambda+.0003;
   for(let k=0;k<goal.length;k++)b[i]+=columns[i][k]*(goal[k]-f.vector[k]);
   b[i]-=slots[i].lambda*(old[i]-slots[i].prior);
  }
  const delta=linearSolve(A,b);if(!delta)break;let accepted=false;
  for(const step of [1,.5,.25,.125]){
   slots.forEach((s,i)=>s.set(clamp(old[i]+clamp(delta[i],-1,1)*step,s.lo,s.hi)));
   if(!valid())continue;
   const next=measure(),e=rms(next.vector,goal);
   if(e<score*.999&&guard(next)){f=next;score=e;accepted=true;break}
  }
  if(!accepted){slots.forEach((s,i)=>s.set(old[i]));break}
 }
 return measure();
}
export function fitPosedPhysique(s,request,progress=()=>{}){
 const constraints=validateRequest(s,request),views=request.views,st=newState(s);st.identity.set(request.identity);st.rotations.set(request.rotations);
 let referenceEstimate=null;
 if(request.estimatePose===true){referenceEstimate=estimateReferencePose(s,st,views,request.height);st.rotations.set(referenceEstimate.rotations)}
 // The reference pose is copied and never edited; no expression/root
 // optimisation. Neutral height is body bind height, not posed extents.
 const targetRows=views.flatMap(v=>maskRows(v.frame,v.mask)),targetGuides=constraints.flatMap(p=>[p.x,p.y]),landmarkWeight=2.8,heightWeight=2.8;
 const goal=[...targetRows,...targetGuides.map(x=>x*landmarkWeight),request.height*.7*heightWeight];
 const measure=()=>{
  const v=s.evaluate(st.identity,st.expression,st.rotations,st.translation),bounds=[0,90].map(a=>projectedBounds(v,a)),rows=[0,90].flatMap(a=>yawSilhouette(v,s.visibleTriangles,a)),joints=constraints.flatMap(p=>projectJoint(s,p.name,bounds[p.view])),h=bodyHeight(s.vBind);
  return {rows,joints,h,vector:[...rows,...joints.map(x=>x*landmarkWeight),h*.7*heightWeight]};
 };
 const diagnostics=(f,v)=>{
  const perView=[0,1].map(i=>rms(f.rows.slice(i*rowLength,(i+1)*rowLength),targetRows.slice(i*rowLength,(i+1)*rowLength)));
  const landmarkRMS=rms(f.joints,targetGuides),landmarkMax=Math.max(...constraints.map((p,i)=>Math.hypot(f.joints[i*2]-p.x,f.joints[i*2+1]-p.y)));
  return {perView,outlineRMS:rms(f.rows,targetRows),landmarkRMS,landmarkMax,heightError:Math.abs(f.h-request.height),overlap:views.map(({frame,mask},i)=>fullSilhouetteIoU(v,s.visibleTriangles,frame,mask,i*90))};
 };
 // Refine the existing P34 estimate against observed centres and projected
 // silhouette while freezing the user's starting identity. Keep bounded
 // deviations and never publish these reference rotations as the scene pose.
 if(referenceEstimate){
  const names=['hips','spine_1','spine_2','spine_3','left_arm','right_arm','left_elbow','right_elbow','left_leg','right_leg','left_knee','right_knee'].filter(n=>s.jointMap[n]!==undefined);
  const poseSlots=names.flatMap(name=>[0,1,2].map(axis=>{const i=3*s.jointMap[name]+axis,b=st.rotations[i];return {get:()=>st.rotations[i],set:v=>st.rotations[i]=v,lo:Math.max(-6.28,b-.35),hi:Math.min(6.28,b+.35),lambda:.003,prior:b}}));
  optimize(poseSlots,measure,()=>validReferenceBends(s,st),4,goal,(i,n)=>progress('Calibrating reference limb pose only',i,n));
  referenceEstimate.rotations=Array.from(st.rotations);
 }
 const start=measure(),startV=s.vOut.slice(),before=diagnostics(start,startV);
 if(before.landmarkRMS>.17||before.landmarkMax>.37)throw Error('Current GNM pose differs too much from the marked reference. Use Photo front+side or manual posing first.');
 const slots=BODY_SLOTS.map(i=>({get:()=>st.identity[i],set:v=>st.identity[i]=v,lo:-3,hi:3,lambda:.0012,prior:st.identity[i]}));
 let final=optimize(slots,measure,()=>validatePhysique(s,st),7,goal,(i,n)=>progress('Fitting actual GNM body morphs',i,n));
 let after=diagnostics(final,s.vOut),localShape=null,localNote='';
 if(request.localRefine){
  const baseline=after,local=new Float32Array(LOCAL_COUNT);
  installLocalShape(s);setStylised(st.identity,true);
  const localMeasure=()=>{setLocalShape(st.identity,local);return measure()};
  const localSlots=Array.from({length:11},(_,i)=>({get:()=>local[i],set:v=>local[i]=v,lo:LOCAL_MIN,hi:LOCAL_MAX,lambda:.00035,prior:0}));
  const refined=optimize(localSlots,localMeasure,()=>{setLocalShape(st.identity,local);return validatePhysique(s,st)},5,goal,(i,n)=>progress('Refining guarded local body fields',i,n),f=>rms(f.rows,targetRows)<=baseline.outlineRMS+.0001&&rms(f.joints,targetGuides)<=baseline.landmarkRMS+.0007&&Math.abs(f.h-request.height)<=baseline.heightError+.002);
  const check=diagnostics(refined,s.vOut);
  if(local.some(v=>Math.abs(v)>.02)&&check.outlineRMS<baseline.outlineRMS*.96&&check.landmarkRMS<=baseline.landmarkRMS+.0007&&check.perView.every((x,i)=>x<=baseline.perView[i]+.0003)&&check.overlap.every((x,i)=>x>=.70&&x>=baseline.overlap[i]-.003)&&sum(check.overlap)>sum(baseline.overlap)+.002){final=refined;after=check;localShape=Array.from(local);localNote='Guarded local refinement accepted.'}
  else{setLocalShape(st.identity,null);setStylised(st.identity,false);final=measure();after=baseline;localNote='Local refinement did not improve both views safely; realistic fit retained.'}
 }
 const acceptable=after.overlap.every((x,i)=>x>=.70&&x>=before.overlap[i]-.01)&&sum(after.overlap)>=sum(before.overlap)+.006&&after.outlineRMS<=.035&&after.landmarkRMS<=.028&&after.landmarkMax<=.085&&after.landmarkRMS<=before.landmarkRMS+.004&&after.heightError<=.075&&(!referenceEstimate||(after.overlap.every(v=>v>=.85)&&after.outlineRMS<=.020&&after.landmarkRMS<=.012&&after.landmarkMax<=.045));
 const comparisons=views.map(({frame},i)=>buildComparison(startV,s.vOut,s.visibleTriangles,frame,i*90,i*90));
 return {identity:Array.from(st.identity),localShape,localNote,before,after,acceptable,comparisons,referenceEstimate,points:views.map(({frame},i)=>projectedGuides(s,s.vOut,frame,i*90))};
}
// A local, live generated GNM teaching sample, corresponding exactly to
// the current pose but a different actual body physique. No user image is
// uploaded or substituted. Render masks from GNM triangles.
export function posedPhysiqueSample(s,request){
 if(!Array.isArray(request.identity)||request.identity.length!==s.numIdentity||!request.identity.every(x=>Number.isFinite(x)&&Math.abs(x)<=3)||!Array.isArray(request.rotations)||request.rotations.length!==s.numControlJoints*3||!request.rotations.every(x=>Number.isFinite(x)&&Math.abs(x)<=Math.PI*2))throw Error('Invalid known-pose sample request.');
 const st=newState(s);st.identity.set(request.identity);st.rotations.set(request.rotations);
 let differentPose=null;
 if(request.differentPose===true){
  const poses=['stride','wave'].map(key=>{const r=new Float32Array(st.rotations.length);applyPreset(s,r,key);return {key,r,d:sum(Array.from(r,(x,i)=>(x-st.rotations[i])**2))}});
  poses.sort((a,b)=>b.d-a.d);differentPose=poses[0].key;st.rotations.set(poses[0].r);
 }
 for(const [i,d] of [[0,.85],[5,.7],[11,-.5],[15,.55],[45,.6],[62,.4]])st.identity[i]=clamp(st.identity[i]+d,-3,3);
 if(!validatePhysique(s,st))throw Error('Known-pose sample cannot be generated safely from this shape.');
 const v=s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice(),height=bodyHeight(s.vBind);
 const samples=[0,90].map(angle=>{
  const b=projectedBounds(v,angle),scale=Math.min(560/b.h,560/Math.max(.02,b.width)),height=Math.max(64,Math.round(scale*b.h)),width=Math.max(1,Math.round(scale*b.width)),f={w:640,h:640,x0:Math.floor((640-width)/2),x1:Math.floor((640-width)/2)+width-1,y0:Math.floor((640-height)/2),y1:Math.floor((640-height)/2)+height-1,height,flip:false};
  const c=buildComparison(v,v,s.visibleTriangles,f,angle,angle),mask=new Uint8Array(f.w*f.h);
  for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){const xx=x-c.ox,yy=y-c.oy;if(xx>=0&&xx<c.w&&yy>=0&&yy<c.h)mask[y*f.w+x]=c.after[yy*c.w+xx]}
  // Resolve the raster's measured bounds for calibration, then use the
  // original render registration for exact sample joint locations.
  let x0=f.w,x1=-1,y0=f.h,y1=-1;for(let i=0;i<mask.length;i++)if(mask[i]){const x=i%f.w,y=Math.floor(i/f.w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  return {frame:{...f,x0,x1,y0,y1,height:y1-y0+1},mask,points:projectedGuides(s,v,f,angle)};
 });
 return {samples,height,differentPose};
}
