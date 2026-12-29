// H11 surface-aware shaping for the existing editable guide/ribbon owner.
// All lengths are metres. No extra card geometry, project schema or UV owner.
import {TriangleNearest} from '../Studio/own-rig.js?v=P51.0';
import {MAX_GUIDES,ribbon,validateGuide} from './cards.js?v=H19.0';

export const DEFAULT_CARD_SHAPE=Object.freeze({tipLock:false,ridge:0,sink:0,ridgeCenter:.5,ridgeRadius:.35,collision:false,clearance:.002,combX:0,combZ:0});
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),
 scale=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),
 len=a=>Math.hypot(...a),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 unit=a=>{const l=len(a);return l>1e-12?scale(a,1/l):null},
 clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),
 smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},
 reject=(a,n)=>sub(a,scale(n,dot(a,n))),
 array3=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite),
 range=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
export function validateCardShape(options={}){
 if(!options||typeof options!=='object'||Array.isArray(options))throw Error('Invalid card shape options.');
 const o={...DEFAULT_CARD_SHAPE,...options};
 if(typeof o.tipLock!=='boolean'||typeof o.collision!=='boolean')throw Error('Invalid card shape constraint.');
 for(const [key,a,b] of [['ridge',0,1],['sink',0,1],['ridgeCenter',0,1],['ridgeRadius',.08,1],['clearance',.0005,.015],['combX',-1,1],['combZ',-1,1]])if(!range(o[key],a,b))throw Error('Invalid card shape '+key+'.');
 return Object.fromEntries(Object.keys(DEFAULT_CARD_SHAPE).map(k=>[k,o[k]]));
}
// Actual GNM triangles, queried by the existing nearest-triangle BVH. Determine
// the whole mesh winding once (do not flip individual concave triangles toward a
// guessed sphere), and interpolate area-weighted vertex normals at edges.
export function createHairSurface(positions,triangles,center=null){
 if(positions?.attributes?.position){const geometry=positions;positions=geometry.attributes.position.array;triangles=geometry.index?.array}
 if(!ArrayBuffer.isView(positions)||!positions.length||positions.length%3||!ArrayBuffer.isView(triangles)||triangles.length%3||!triangles.length||!positions.every(Number.isFinite)||!triangles.every(i=>Number.isInteger(i)&&i>=0&&i<positions.length/3))throw Error('Invalid scalp triangles.');
 if(!array3(center)){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i++){const k=i%3;lo[k]=Math.min(lo[k],positions[i]);hi[k]=Math.max(hi[k],positions[i])}
  center=lo.map((x,k)=>(x+hi[k])*.5);
 }
 const tree=new TriangleNearest(positions,triangles),normals=new Float64Array(positions.length),vertex=i=>Array.from(positions.subarray(i*3,i*3+3));let winding=0;
 for(let i=0;i<triangles.length;i+=3){
  const ids=triangles.subarray(i,i+3),a=vertex(ids[0]),b=vertex(ids[1]),c=vertex(ids[2]),n=cross(sub(b,a),sub(c,a));
  winding+=dot(n,sub(a,center));
  for(const id of ids)for(let k=0;k<3;k++)normals[id*3+k]+=n[k];
 }
 const sign=winding<0?-1:1;
 for(let j=0;j<normals.length;j+=3){const n=unit(Array.from(normals.subarray(j,j+3)));if(n)normals.set(scale(n,sign),j)}
 return {
  closest(p){
   if(!array3(p))throw Error('Invalid scalp query.');
   const hit=tree.query(...p),ids=hit.indices,weights=hit.bary,a=vertex(ids[0]),b=vertex(ids[1]),c=vertex(ids[2]);
   const point=add(add(scale(a,weights[0]),scale(b,weights[1])),scale(c,weights[2]));
   const face=unit(scale(cross(sub(b,a),sub(c,a)),sign));
   const v=unit(Array.from({length:3},(_,k)=>ids.reduce((s,id,i)=>s+normals[id*3+k]*weights[i],0)));
   const normal=v&&(!face||dot(v,face)>.35)?v:face||v;
   if(!normal)throw Error('Degenerate nearest scalp triangle.');
   const signedDistance=dot(sub(p,point),normal)<0?-hit.distance:hit.distance;
   return {point,normal,distance:hit.distance,signedDistance};
  }
 };
}
function uOf(points){
 const arc=[0];for(let i=1;i<points.length;i++)arc.push(arc.at(-1)+len(sub(points[i],points[i-1])));
 const total=arc.at(-1);return arc.map(x=>x/Math.max(total,1e-12));
}
function sampleRibbon(g,min=16){
 const segments=Math.min(40,Math.max(g.segments,min)),r=ribbon({...g,segments}),p=r.positions,
  coord=(i,j)=>Array.from(p.subarray((i*3+j)*3,(i*3+j)*3+3));
 const rows=Array.from({length:segments+1},(_,i)=>({u:i/segments,points:[coord(i,0),coord(i,1),coord(i,2)]}));
 for(let i=0;i<=segments;i++){
  const t=sub(rows[Math.min(segments,i+1)].points[1],rows[Math.max(0,i-1)].points[1]),side=sub(rows[i].points[2],rows[i].points[0]);
  rows[i].normal=unit(cross(side,t))||g.normal;
 }
 return rows;
}
function pin(i,n,tipLock){return i===0||(tipLock&&i===n-1)}
function validOr(candidate,fallback){try{return validateGuide(candidate)}catch{return fallback}}
function pnorm(g,p,u,rows,surface){
 // Local head tangent frame near the actual scalp, card transported frame
 // farther away, with a smooth blend rather than forcing long locks flat.
 const fallback=rows[Math.round(u*(rows.length-1))].normal;
 if(!surface)return fallback;
 const h=surface.closest(p),a=1-smooth((h.distance-.025)/.065);
 return unit(add(scale(h.normal,a),scale(fallback,1-a)))||fallback;
}
function bump(u,o){return smooth(1-Math.abs(u-o.ridgeCenter)/o.ridgeRadius)*smooth(u/.12)*(o.tipLock?smooth((1-u)/.12):1)}
// If a two-point/very sparse guide has no controllable point in a compact
// ridge region, seed samples of the actual ribbon centreline; no separate spline.
function refineRidge(g,o){
 if(Math.abs(o.ridge-o.sink)<1e-9)return g;
 const us=uOf(g.points);
 if(us.some((u,i)=>!pin(i,us.length,o.tipLock)&&bump(u,o)>.12))return g;
 const rows=sampleRibbon(g,28);
 return validOr({...g,points:rows.map((r,i)=>i===0?g.points[0].slice():i===rows.length-1?g.points.at(-1).slice():r.points[1])},g);
}
function requireSurface(surface){
 if(!surface||typeof surface.closest!=='function')throw Error('Use a reference head for surface constraints.');
}
function reportRows(rows,surface,o){
 let sum=0,max=0,contacts=0,maxLocked=0,lockedContacts=0;
 const corrections=rows.map((row,i)=>{
  let deepest=0,normal=null;
  for(const p of row.points){
   const h=surface.closest(p),deficit=Math.max(0,o.clearance-h.signedDistance);
   if(pin(i,rows.length,o.tipLock)){if(deficit>1e-5)lockedContacts++;maxLocked=Math.max(maxLocked,deficit);continue}
   if(deficit>1e-5){contacts++;sum+=deficit;max=Math.max(max,deficit)}
   if(deficit>deepest){deepest=deficit;normal=h.normal}
  }
  return {u:row.u,deficit:deepest,normal};
 });
 return {contacts,sum,maxPenetration:max,lockedContacts,maxLocked,samples:(rows.length-1-(o.tipLock?1:0))*3,corrections};
}
export function measureGuideCollision(guide,surface,options={}){
 requireSurface(surface);const g=validateGuide(guide),o=validateCardShape(options),{corrections,...report}=reportRows(sampleRibbon(g),surface,o);
 return report;
}
function score(r){return r.maxPenetration+r.sum/Math.max(1,r.samples)}
function constrainOne(candidate,surface,o,passes=4){
 requireSurface(surface);let curr=candidate,rows=sampleRibbon(curr),report=reportRows(rows,surface,o);
 const tolerance=.00008;
 if(report.maxPenetration<=tolerance)return {guide:curr,report};
 // Give sparse guides extra DOF only where the existing ribbon has a clearance
 // deficit. Pinned endpoints remain bit-for-bit. Use actual current ribbon
 // centreline samples so this does not introduce a different path solver.
 if(curr.points.length<Math.min(12,rows.length)){
  const take=rows.filter((r,i)=>i===0||i===rows.length-1||i%2===0);
  curr=validOr({...curr,points:take.map((r,i)=>i===0?curr.points[0].slice():i===take.length-1?curr.points.at(-1).slice():r.points[1])},curr);
  rows=sampleRibbon(curr);report=reportRows(rows,surface,o);
 }
 let best=curr,bestReport=report;
 for(let k=0;k<passes&&bestReport.maxPenetration>tolerance;k++){
  const us=uOf(curr.points),deltas=curr.points.map((p,i)=>{
   if(pin(i,us.length,o.tipLock))return [0,0,0];
   const reach=Math.max(.065,Math.max(us[i]-us[i-1]||0,(us[i+1]??1)-us[i])*.85);
   let d=[0,0,0],mass=0,peak=0;
   for(const c of report.corrections){
    if(!c.normal||!c.deficit)continue;
    const w=smooth(1-Math.abs(us[i]-c.u)/reach);
    if(w<=0)continue;
    const wanted=Math.min(.027,c.deficit+.00025);d=add(d,scale(c.normal,w*w*wanted));mass+=w*w;peak=Math.max(peak,w);
   }
   if(!mass)return d;
   return scale(d,Math.min(1,peak*.96)/mass);
  });
  let next=validOr({...curr,points:curr.points.map((p,i)=>pin(i,us.length,o.tipLock)?p.slice():add(p,deltas[i]))},curr);
  if(next===curr)break;
  let nr=reportRows(sampleRibbon(next),surface,o);
  if(score(nr)>score(report)*1.035){
   // Opposite nearest normals or spline overshoot can conflict. Trial halfway
   // rather than allowing visible movement that increases the deficit.
   next=validOr({...curr,points:curr.points.map((p,i)=>pin(i,us.length,o.tipLock)?p.slice():add(p,scale(deltas[i],.5)))},curr);
   nr=reportRows(sampleRibbon(next),surface,o);
  }
  if(score(nr)>=score(report)-1e-9)break;
  curr=next;report=nr;
  if(score(report)<score(bestReport)){best=curr;bestReport=report}
 }
 return {guide:best,report:bestReport};
}
function constrainedCandidate(before,after,surface,o,passes=4){
 if(!o.collision)return after;
 requireSurface(surface);
 const baseline=reportRows(sampleRibbon(before),surface,o),result=constrainOne(after,surface,o,passes);
 // Best effort local projection. Refuse a worsening candidate rather than
 // silently introducing a new sampled intersection. Locked endpoints excluded.
 if(result.report.maxPenetration>baseline.maxPenetration+.0001||score(result.report)>score(baseline)+.0001)return before;
 return result.guide;
}
export function shapeGuide(guide,options={},surface=null){
 const original=validateGuide(guide),o=validateCardShape(options);
 if(o.collision)requireSurface(surface);
 if(!o.collision&&!o.ridge&&!o.sink&&!o.combX&&!o.combZ)return original;
 const g=refineRidge(original,o),us=uOf(g.points),rows=sampleRibbon(g);
 const points=g.points.map((p,i)=>{
  if(pin(i,g.points.length,o.tipLock))return p.slice();
  const u=us[i],n=pnorm(g,p,u,rows,surface),
   height=(o.ridge-o.sink)*Math.min(.024,g.width*.48)*bump(u,o),
   movement=scale(reject([o.combX,0,o.combZ],n),Math.min(.04,g.width*.85)*smooth(u/.38)*(o.tipLock?smooth((1-u)/.2):1));
  return add(add(p,scale(n,height)),movement);
 });
 const candidate=validOr({...g,points},original);
 return constrainedCandidate(original,candidate,surface,o);
}
export function shapeGuides(guides,options={},surface=null){
 if(!Array.isArray(guides)||guides.length>MAX_GUIDES||new Set(guides.map(g=>g?.id)).size!==guides.length)throw Error('Expected unique bounded card guides.');
 const o=validateCardShape(options);return guides.map(g=>shapeGuide(g,o,surface));
}
// Pencil stroke displacement is projected onto the local tangent near the scalp;
// away from it the original 3D brush remains free. The caller chooses a
// visible/active subset. Enable the optional collision-aware projection separately.
export function surfaceCombGuide(guide,deltas,options={},surface=null){
 const original=validateGuide(guide),o=validateCardShape(options);
 if(!Array.isArray(deltas)||deltas.length!==original.points.length||!deltas.every(array3))throw Error('Invalid brush deltas.');
 requireSurface(surface);
 const points=original.points.map((p,i)=>{
  if(pin(i,original.points.length,o.tipLock))return p.slice();
  const d=deltas[i];if(len(d)<1e-12)return p.slice();
  const h=surface.closest(p),weight=1-smooth((h.distance-.015)/.065);
  return add(p,sub(d,scale(h.normal,dot(d,h.normal)*weight)));
 });
 const candidate=validOr({...original,points},original);
 return constrainedCandidate(original,candidate,surface,o,2);
}

// Also available for collision-aware smoothing and direct node edits: pin
// endpoints relative to the gesture's baseline and pass the actual proposed
// guide, rather than recomputing a brush displacement. Intentional root-handle
// placement may use pinRoot=false; locked tips remain tied to the baseline.
export function constrainCardEdit(before,after,options={},surface=null){
 const o=validateCardShape(options),base=validateGuide(before),next=validateGuide(after);
 if(base.id!==next.id||base.group!==next.group)throw Error('Card edit identity changed.');
 const pinRoot=options.pinRoot!==false;
 const points=next.points.map((p,i)=>i===0&&pinRoot?base.points[0].slice():i===next.points.length-1&&o.tipLock?base.points.at(-1).slice():p.slice());
 const candidate=validOr({...next,normal:pinRoot?base.normal.slice():next.normal,points},base);
 return constrainedCandidate(base,candidate,surface,o,2);
}
