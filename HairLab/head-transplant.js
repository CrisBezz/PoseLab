// Guarded scalp-root transfer between actual aligned reference heads.
// Authoritative rigid guide transport; no index, skin or inferred anatomical
// correspondence. A result always contains every supplied guide, or throws.
import {MAX_GUIDES,validateGuide,reRoot} from './cards.js?v=H19.0';
import {fitHeadLandmarks} from './head-landmarks.js?v=H48.0';
import {createHairSurface} from './card-shape.js?v=H19.0';
const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),mul=(a,s)=>a.map(x=>x*s),
 dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),norm=a=>Math.hypot(...a),distance=(a,b)=>norm(sub(a,b)),
 unit=a=>{const l=norm(a);if(l<1e-12)throw Error('Invalid scalp direction.');return mul(a,1/l)};
const finite=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
export function transplantReference(positions,triangles,surface=null){
 if(!ArrayBuffer.isView(positions)||positions.length<9||positions.length%3||!positions.every(Number.isFinite))throw Error('Invalid transfer head geometry.');
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<positions.length;i++){const k=i%3;lo[k]=Math.min(lo[k],positions[i]);hi[k]=Math.max(hi[k],positions[i]);}
 const size=sub(hi,lo),center=mul(add(lo,hi),.5),scalp=[center[0],hi[1]-size[1]*.28,center[2]-size[2]*.10];
 if(size.some(v=>v<.01||v>1)||size[1]<.10||size[1]>.70)throw Error('Use an isolated, upright head at real-world scale.');
 return {lo,hi,size,center,scalp,surface:surface??createHairSurface(positions,triangles)};
}
// Broad scalp-only guard, permitting custom hairlines and low napes.
function upperScalp(p,r){
 const y=(p[1]-r.lo[1])/r.size[1],z=(p[2]-r.center[2])/r.size[2];
 return y>(z>.13 ? .52 : z<-.16 ? .30 : .40);
}
function pathSamples(points,count=16){
 const arc=[0];for(let i=1;i<points.length;i++)arc.push(arc.at(-1)+distance(points[i-1],points[i]));
 const out=[];let j=1;for(let i=1;i<=count;i++){
  const at=arc.at(-1)*i/count;while(j<arc.length-1&&arc[j]<at)j++;
  const t=(at-arc[j-1])/Math.max(1e-12,arc[j]-arc[j-1]);out.push(add(mul(points[j-1],1-t),mul(points[j],t)));
 }
 return out;
}
export function assessTransferContacts(before,after,source,target){
 if(before.length!==after.length)throw Error('Transfer lost guide identities.');
 let maxExtraPenetration=0,contactGuides=0;
 for(let n=0;n<after.length;n++){
  if(before[n].id!==after[n].id)throw Error('Transfer changed guide identity.');
  let change=0;
  const sourcePoints=pathSamples(before[n].points),targetPoints=pathSamples(after[n].points);
  for(let i=0;i<targetPoints.length;i++){
   const oldDepth=Math.max(0,-source.surface.closest(sourcePoints[i]).signedDistance),
         newDepth=Math.max(0,-target.surface.closest(targetPoints[i]).signedDistance);
   change=Math.max(change,newDepth-oldDepth);
  }
  if(change>.018)throw Error('Guide '+after[n].id+' would penetrate deeply into the new head. Try another alignment or refine its shape first.');
  if(change>.002)contactGuides++;
  maxExtraPenetration=Math.max(maxExtraPenetration,change);
 }
 return {maxExtraPenetration,contactGuides};
}
export function transplantGuides(guides,source,target,{offset=[0,0,0],landmarks=null}={}){
 if(!Array.isArray(guides)||!guides.length||guides.length>MAX_GUIDES||!finite(offset)||offset.some(v=>Math.abs(v)>.035))throw Error('Invalid scalp transfer settings.');
 const input=guides.map(validateGuide);
 if(new Set(input.map(g=>g.id)).size!==input.length)throw Error('Duplicate guide identity.');
 if(!source?.surface?.closest||!target?.surface?.closest)throw Error('Missing aligned transfer references.');
 const ratios=target.size.map((x,k)=>x/source.size[k]);
 if(ratios.some(x=>!Number.isFinite(x)||x<.55||x>1.8))throw Error('Head proportions differ too far for this guarded transfer. Check upright orientation and height.');
 const anatomical=landmarks?fitHeadLandmarks(source,target,landmarks.source,landmarks.target):null;
 let maxProjection=0,maxRootOffset=0;
 const output=[],maxSnap=Math.min(.035,target.size[1]*.095);
 for(const g of input){
  const a=source.surface.closest(g.points[0]);
  if(a.distance>.012||a.signedDistance<-.005||!upperScalp(a.point,source)||dot(unit(g.normal),a.normal)<.15)
   throw Error('Guide '+g.id+' is not a reliable scalp root. Remove facial/loose guides before transferring.');
  const mapped=add(anatomical?anatomical.map(a.point):add(target.center,sub(a.point,source.center).map((x,k)=>x*ratios[k])),offset);
  const b=target.surface.closest(mapped),expected=anatomical?anatomical.mapNormal(a.normal):unit(a.normal.map((x,k)=>x/ratios[k]));
  if(b.distance>maxSnap||dot(expected,b.normal)<.43||!upperScalp(b.point,target))
   throw Error('Guide '+g.id+' has no reliable matching scalp surface. Check head orientation or reduce alignment offset.');
  const wanted=unit(sub(mapped,target.scalp)),actual=unit(sub(b.point,target.scalp));
  if(dot(wanted,actual)<.88||dot(expected,actual)<-.28)
   throw Error('Guide '+g.id+' projects around the wrong side of the head. Try a closer alignment.');
  const root=add(b.point,mul(b.normal,Math.max(.001,Math.min(.004,a.distance))));
  const check=target.surface.closest(root);
  if(check.distance>.005||check.signedDistance<-.0001)
   throw Error('Guide '+g.id+' cannot be anchored outside the target scalp.');
  const moved=reRoot(g,g.id,root,b.normal);
  for(let i=0;i<output.length;i++){
   if(distance(output[i].points[0],root)<.0008&&distance(input[i].points[0],g.points[0])>.002)
    throw Error('Transferred roots crowd together near guide '+g.id+'. Check head scale/alignment.');
  }
  maxRootOffset=Math.max(maxRootOffset,check.distance);maxProjection=Math.max(maxProjection,b.distance);
  output.push(moved);
 }
 return {guides:output,report:{count:output.length,maxProjection,maxRootOffset,...assessTransferContacts(input,output,source,target),ratios,...(anatomical?anatomical.report:{})}};
}
