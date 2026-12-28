// Optional, conservative extension of the existing five-view Own pose guide.
// Use actual triangulated joint centre distances as independent limb-length
// observations. Never change imported vertices, UVs, topology, or weights.
// All rest length candidates pass the existing GNM FK/fit owner.
import {triangulateViews,proposeRenderedPose} from './own-auto-fit.js?v=P60.0';
import {configureFit,validFit} from './own-fit.js?v=P8.1';
import {bounds,TriangleNearest} from './own-rig.js';

export const PROPORTION_VERTEX_LIMIT=150000,PROPORTION_TRIANGLE_LIMIT=300000;
const limbChains=[
 ['left_arm','left_elbow','left_hand',11,13,15],
 ['right_arm','right_elbow','right_hand',12,14,16],
 ['left_leg','left_knee','left_foot',23,25,27],
 ['right_leg','right_knee','right_foot',24,26,28]
];
const distance=(a,b,j,k)=>Math.hypot(a[j*3]-b[k*3],a[j*3+1]-b[k*3+1],a[j*3+2]-b[k*3+2]);
const observedLength=(p,q)=>Math.hypot(p.world.x-q.world.x,p.world.y-q.world.y,p.world.z-q.world.z);
const reliable=p=>p?.confidence>=.65&&!!p.world&&[p.world.x,p.world.y,p.world.z].every(Number.isFinite);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function observedLimbLengths(s,data){
 const segments=[];
 for(const [upper,lower,end,a,b,c] of limbChains){
  const pts=[a,b,c].map(i=>data.points[i]);
  if(!pts.every(reliable))continue;
  const joints=[upper,lower,end].map(name=>s.jointMap[name]),chain=[];
  for(let i=0;i<2;i++){
   const length=distance(s.jBind,s.jBind,joints[i],joints[i+1]),observation=observedLength(pts[i],pts[i+1]),ratio=observation/length;
   if(!Number.isFinite(ratio)||ratio<.35||ratio>2.25||s.jointParents[joints[i+1]]!==joints[i])break;
   chain.push({joint:joints[i+1],name:s.jointNames[joints[i+1]],length,ratio:clamp(ratio,.60,1.55),observed:observation});
  }
  // Never partially refit an ambiguously observed or implausible chain.
  if(chain.length===2)segments.push(...chain);
 }
 return segments;
}
export function limbLengthOffsets(s,prior,segments,amount){
 const n=s.numControlJoints,current=s.jBind,base=Float64Array.from(current),wanted=Float64Array.from(current);
 if(prior)for(let i=0;i<base.length;i++)base[i]-=prior[i];
 const ratios=new Map(segments.map(x=>[x.joint,1+amount*(x.ratio-1)]));
 for(let j=1;j<n;j++){
  const p=s.jointParents[j],ratio=ratios.get(j)??1;
  for(let k=0;k<3;k++)wanted[j*3+k]=wanted[p*3+k]+(current[j*3+k]-current[p*3+k])*ratio;
 }
 for(let i=0;i<wanted.length;i++)wanted[i]-=base[i];
 return wanted;
}
function sampleIds(vertices,limit=1600){
 const n=vertices.length/3;
 return Array.from({length:Math.min(n,limit)},(_,i)=>Math.floor((i+.5)*n/Math.min(n,limit)));
}
function visibleSamples(triangles,limit=1600){
 const ids=[...new Set(triangles)].sort((a,b)=>a-b),n=ids.length;
 return Array.from({length:Math.min(n,limit)},(_,i)=>ids[Math.floor((i+.5)*n/Math.min(n,limit))]);
}
function directionQuality(vertices,ids,bvh,height){
 let total=0,near=0;
 for(const i of ids){const k=i*3,d=bvh.query(vertices[k],vertices[k+1],vertices[k+2]).distance;total+=d;if(d<=height*.05)near++}
 return {mean:total/ids.length,coverage:near/ids.length};
}
function bothQuality(s,target,targetTree,targetIds,guideIds,height){
 const a=directionQuality(target,targetIds,new TriangleNearest(s.vOut,s.visibleTriangles),height),
       b=directionQuality(s.vOut,guideIds,targetTree,height);
 return {mean:(a.mean+b.mean)*.5,coverage:a.coverage,reverse:b.coverage,forwardMean:a.mean,reverseMean:b.mean};
}

export function fitRenderedProportions(s,source,views,target,triangles){
 if(target.length/3>PROPORTION_VERTEX_LIMIT||triangles.length/3>PROPORTION_TRIANGLE_LIMIT)throw Error('Limb-length fitting is limited to 150,000 vertices / 300,000 triangles. Use Auto fit posed mesh then edit nodes, or choose a lighter source.');
 const h=bounds(target).size[1];if(!Number.isFinite(h)||h<1e-6||!triangles.length)throw Error('No usable character surface.');
 const prior=s.fitOffsets,evalState=x=>s.evaluate(x.identity,x.expression,x.rotations,x.translation),data=triangulateViews(views,h);
 if(data.core<10||![11,12,23,24].every(i=>reliable(data.points[i])))throw Error('Not enough matching body joints in multiple views. Existing fit kept.');
 // Fixed deterministic measurements and untouched source; reverse metric
 // also guards against a too-small guide being hidden inside a large mesh.
 const tree=new TriangleNearest(target,triangles),ids=sampleIds(target),guide=visibleSamples(s.visibleTriangles),score=()=>bothQuality(s,target,tree,ids,guide,h);
 try{
  evalState(source);const initial=score(),lengths=observedLimbLengths(s,data);
  if(lengths.length<4||!lengths.some(x=>Math.abs(x.ratio-1)>.055))throw Error('Not enough reliable limb length differences. Use ordinary Auto fit or edit fitting nodes.');
  // Build each candidate from the SAME existing fitted rest joints. No
  // cascading fit or inferred orientation change in rest space.
  const offsets=[.4,.75,1].map(amount=>({amount,offsets:limbLengthOffsets(s,prior,lengths,amount)}));
  const poseOnly=proposeRenderedPose(s,source,views,target);evalState(poseOnly.state);const baseline=score();
  let best=null;
  for(const {amount,offsets:o} of offsets){
   let proposal;
   try{configureFit(s,o);evalState(source);if(!validFit(s))continue;proposal=proposeRenderedPose(s,source,views,target);evalState(proposal.state);if(!validFit(s)||!s.vOut.every(Number.isFinite))continue}catch(e){continue}
   const quality=score();
   // The adaptive rig must improve actual surface proximity compared to
   // BOTH the initial guide and the pose-only result. Neither direction may
   // significantly regress. Keep the user's existing rig if evidence fails.
   if(quality.coverage<.60||quality.reverse<.55||quality.mean>initial.mean*.90||initial.mean-quality.mean<h*.003||
      quality.mean>baseline.mean*.95||baseline.mean-quality.mean<h*.0008||
      [initial,baseline].some(q=>quality.coverage<q.coverage-.03||quality.reverse<q.reverse-.03||quality.forwardMean>q.forwardMean+h*.002||quality.reverseMean>q.reverseMean+h*.002))continue;
   if(!best||quality.mean<best.quality.mean)best={state:proposal.state,offsets:Float64Array.from(o),initial,baseline,quality,core:data.core,amount,segments:lengths.map(x=>({...x,ratio:1+amount*(x.ratio-1)}))};
  }
  if(!best)throw Error('Limb-length estimate did not improve both pose-only and existing guide fit enough. Existing fit kept. Try ordinary Auto fit, then manual fitting nodes.');
  return best;
 }finally{configureFit(s,prior);evalState(source)}
}
