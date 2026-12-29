// Optional local sculpt refinement of a completed realistic GNM fit. Freeze
// fitted identity, standing pose and camera calibration; search only the
// eleven guarded P51 body fields (not facial identity or expression).
import {newState,applyPreset} from './pose.js';
import {standingReferencePose,yawSilhouette,bodyHeight,linearSolve,ROWS} from './physique-fit.js?v=P62.0';
import {projectedRegionFeatures} from './physique-regions.js?v=P60.0';
import {setStylised} from './shape-mode.js?v=P51.0';
import {installLocalShape,setLocalShape,LOCAL_COUNT,LOCAL_MIN,LOCAL_MAX} from './local-shape.js?v=P51.0';
import {validatePhysique} from './physique.js';
import {fullSilhouetteIoU} from './physique-compare.js?v=P60.0';
import {featureConfidence,weightedRMS} from './physique-focus.js?v=P60.0';
import {validateLocalRegions,localRegionFields} from './local-refinement-regions.js?v=P60.0';
const rms=(a,b)=>Math.sqrt(a.reduce((z,x,i)=>z+(x-b[i])**2,0)/a.length);
export function refineLocalPhysique(s,target,pose,normal,extraAngles=[],regions=[],frames=[],masks=[],progress=()=>{},localRegions=null){
 localRegions=validateLocalRegions(localRegions);
 const fields=localRegionFields(localRegions);
 const decline=reason=>({...normal,localRefinement:{applied:false,reason,before:normal.shapeRMSAfter,after:normal.shapeRMSAfter,...(localRegions?{regions:localRegions}:{})}});
 const focus=normal.focus??null,before=normal.shapeRMSAfter,viewCount=2+extraAngles.length,row=ROWS.length*3,angles=normal.cameraAngles??[0,90,...extraAngles];
 const weights=focus?featureConfidence(ROWS,viewCount,focus):null, factor=i=>weights?Math.sqrt(weights[i]):1;
 if(frames.length!==viewCount||masks.length!==viewCount)return decline('Complete reference masks required; realistic fit retained.');
 if(!Number.isFinite(before)||before<.00065||before>.045)return decline('Realistic fit already close, or references too inconsistent for safe local refinement.');
 installLocalShape(s);
 const st=newState(s);st.identity.set(normal.identity);setStylised(st.identity,true);
 if(pose==='standing')standingReferencePose(s,st.rotations,normal.referenceStance);else applyPreset(s,st.rotations,pose);
 const current=new Float32Array(LOCAL_COUNT),n=fields.length,shapeScale=Math.sqrt(2/viewCount)*(weights?Math.sqrt(weights.length/weights.reduce((a,b)=>a+b,0)):1),regionWeight=.85,heightWeight=pose==='standing'?4:1;
 function measure(values){
  setLocalShape(st.identity,values);
  const v=s.evaluate(st.identity,st.expression,st.rotations,st.translation),f=angles.flatMap(a=>yawSilhouette(v,s.visibleTriangles,a));
  const h=pose==='standing'?bodyHeight(s.vBind):bodyHeight(v);
  const reg=projectedRegionFeatures(s,v,regions,angles[0],yawSilhouette);
  return {f,h,reg,g:[...f.map((x,i)=>x*shapeScale*factor(i)),h*.7*heightWeight,...reg.map(x=>x*regionWeight)]};
 }
 const goal=[...target.slice(0,-1).map((x,i)=>x*shapeScale*factor(i)),target.at(-1)*heightWeight,...regions.flatMap(x=>[x.lo*regionWeight,x.hi*regionWeight])];
 let fit=measure(current);const base=fit,baseVertices=s.vOut.slice();let err=rms(fit.g,goal);
 const log=[err],goalShape=target.slice(0,-1),viewErrors=x=>Array.from({length:viewCount},(_,i)=>weightedRMS(x.f.slice(i*row,(i+1)*row),goalShape.slice(i*row,(i+1)*row),weights?.slice(i*row,(i+1)*row)));
 const baseView=viewErrors(base),baseHeight=Math.abs(base.h-target.at(-1)/.7),baseRegion=regions.length?rms(base.reg,goal.slice(target.length).map(x=>x/regionWeight)):null;
 for(let pass=0;pass<5;pass++){
  progress(pass,5);
  const cols=[],eps=.10,old=current.slice();
  for(let i=0;i<n;i++){
   const k=fields[i],t=old.slice();t[k]=old[k]+eps>LOCAL_MAX?old[k]-eps:old[k]+eps;const r=measure(t);
   cols.push(r.g.map((v,j)=>(v-fit.g[j])/(t[k]-old[k])));
  }
  const A=Array.from({length:n},()=>new Float64Array(n)),b=new Float64Array(n);
  for(let i=0;i<n;i++){const ci=cols[i],lambda=.00035;for(let j=0;j<=i;j++){let a=0;for(let k=0;k<goal.length;k++)a+=ci[k]*cols[j][k];A[i][j]=A[j][i]=a}A[i][i]+=lambda;for(let k=0;k<goal.length;k++)b[i]+=ci[k]*(goal[k]-fit.g[k]);b[i]-=lambda*old[fields[i]]}
  const dx=linearSolve(A,b);if(!dx)break;
  let accepted=false;
  for(const step of [1,.5,.25,.125]){
   const next=old.slice();for(let i=0;i<n;i++){const k=fields[i];next[k]=Math.max(LOCAL_MIN,Math.min(LOCAL_MAX,old[k]+Math.max(-.6,Math.min(.6,dx[i]))*step))}
   setLocalShape(st.identity,next);if(!validatePhysique(s,st))continue;
   const f=measure(next),e=rms(f.g,goal),views=viewErrors(f),height=Math.abs(f.h-target.at(-1)/.7),r=regions.length?rms(f.reg,goal.slice(target.length).map(x=>x/regionWeight)):null;
   if(e<err*.999&&views.every((v,i)=>v<=baseView[i]+.00010)&&height<=baseHeight+.001&&(r===null||r<=baseRegion+.0002)){
    current.set(next);fit=f;err=e;accepted=true;log.push(err);break;
   }
  }
  if(!accepted)break;
 }
 const final=measure(current),after=weightedRMS(final.f,goalShape,weights),views=viewErrors(final),improvement=before-after;
 if(!current.some(v=>Math.abs(v)>.02)||!(improvement>=Math.max(.00012,before*.04)))return decline('No meaningful safe local improvement; realistic fit retained.');
 // Whole-mask acceptance is an independent check of all pixels, not just
 // sampled rows. Reject a local solution that makes a real view worse.
 let overlapBefore=null,overlapAfter=null;
 if(frames.length===viewCount&&masks.length===viewCount){
  overlapBefore=frames.map((f,i)=>fullSilhouetteIoU(baseVertices,s.visibleTriangles,f,masks[i],angles[i]));
  overlapAfter=frames.map((f,i)=>fullSilhouetteIoU(s.vOut,s.visibleTriangles,f,masks[i],angles[i]));
  if(overlapAfter.some((v,i)=>v<.70||v<overlapBefore[i]-.003)||overlapAfter.reduce((a,b)=>a+b,0)<=overlapBefore.reduce((a,b)=>a+b,0)+.002)return decline('Full reference masks did not improve safely; realistic fit retained.');
 }
 return {...normal,localShape:Array.from(current),fitFeatures:[...final.f,final.h*.7],shapeRMSAfter:after,...(focus?{fullShapeRMSAfter:rms(final.f,goalShape)}:{}),heightError:Math.abs(final.h-target.at(-1)/.7),viewRMSAfter:views,regionRMS:regions.length?rms(final.reg,goal.slice(target.length).map(x=>x/regionWeight)):null,error:err,localRefinement:{applied:true,before,after,overlapBefore,overlapAfter,log,...(localRegions?{regions:localRegions}:{})}};
}
