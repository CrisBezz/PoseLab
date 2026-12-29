// H21. Original, deterministic position-based guide settling. Coordinates in
// metres, Y up. Only centreline particles and sampled spline contact are
// constrained; this is not a strand/strand or swept-card collision solver.
// The inactive guide set, material, UV, width, taper and root are untouched.
import {MAX_GUIDES,validateGuide,ribbon} from './cards.js?v=H19.0';
import {detailedScalpContacts,liveBundleContacts,sweptScalpContacts} from './live-guide-contact.js?v=H38.0';

export const DEFAULT_SETTLE=Object.freeze({gravity:1,stiffness:.45,collision:true,clearance:.002,tipLock:false,steps:24});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), sub=(a,b)=>a.map((x,i)=>x-b[i]), length=a=>Math.hypot(...a), distance=(a,b)=>length(sub(a,b)), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), blend=(a,b,t)=>a.map((x,i)=>x*(1-t)+b[i]*t);
const addScaled=(p,d,k)=>{for(let i=0;i<3;i++)p[i]+=d[i]*k};
function finiteRange(x,a,b){return typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b}
export function validateSettleOptions(options={}){
 if(!options||typeof options!=='object'||Array.isArray(options))throw Error('Invalid guide settling options.');
 const o={...DEFAULT_SETTLE,...options};
 for(const [k,a,b] of [['gravity',-1,1],['stiffness',0,1],['clearance',.0005,.008],['steps',4,40]])if(!finiteRange(o[k],a,b))throw Error('Invalid settle '+k+'.');
 if(!Number.isInteger(o.steps)||typeof o.collision!=='boolean'||typeof o.tipLock!=='boolean')throw Error('Invalid guide settling constraint.');
 return Object.fromEntries(Object.keys(DEFAULT_SETTLE).map(k=>[k,o[k]]));
}
function requireSurface(surface){if(!surface||typeof surface.closest!=='function')throw Error('Use a reference head for guide collision.')}
function lengths(p){return p.slice(1).map((q,i)=>distance(q,p[i]))}
function error(p,rest){return Math.max(...lengths(p).map((l,i)=>Math.abs(l-rest[i])/rest[i]),0)}
function avgY(p){return p.slice(1).reduce((s,q)=>s+q[1],0)/Math.max(1,p.length-1)}
function bounded(p){return p.every(q=>q.every(v=>Number.isFinite(v)&&Math.abs(v)<=10))}
function free(i,p,o){return i!==0&&!(o.tipLock&&i===p.length-1)}
// Expand an unusually sparse straight guide into particles, preserving its
// exact polyline arc and endpoints. Ordinary edited guide nodes are retained.
function refine(points){
 if(points.length>=5)return points.map(p=>p.slice());
 const out=[points[0].slice()],ls=lengths(points),total=ls.reduce((a,b)=>a+b,0);
 for(let i=0;i<ls.length;i++){const n=Math.max(1,Math.ceil(ls[i]/Math.max(.004,total/6)));
  for(let j=1;j<=n;j++)out.push(blend(points[i],points[i+1],j/n))}
 return out;
}
function constrainPair(p,i,j,target,amount,o){
 const d=sub(p[j],p[i]),l=length(d);if(l<1e-12)return;
 const a=free(i,p,o)?1:0,b=free(j,p,o)?1:0;if(!a&&!b)return;
 const x=amount*(l-target)/((a+b)*l);
 if(a)addScaled(p[i],d,x*a);if(b)addScaled(p[j],d,-x*b);
}
function constrainLengths(p,ls,o,reverse=false){
 for(let i=0;i<ls.length;i++){const j=reverse?ls.length-1-i:i;constrainPair(p,j,j+1,ls[j],1,o)}
}
function pushContact(p,i,j,t,surface,o,margin,cache){
 const a=free(i,p,o)?1-t:0,b=free(j,p,o)?t:0;
 const den=a*a+b*b;if(den<1e-12)return;
 const q=i===j?p[i]:blend(p[i],p[j],t),key=i*16+(i===j?0:t*4),known=cache.get(key);
 // Distance to actual mesh triangles is 1-Lipschitz. If a previously
 // exterior sample moved less than its safe clearance, no BVH query needed.
 if(known&&known.distance>o.clearance+margin+distance(q,known.point))return;
 const h=surface.closest(q);if(h.signedDistance>o.clearance+margin)cache.set(key,{point:q.slice(),distance:h.distance});else cache.delete(key);
 if(h.signedDistance>=o.clearance+margin)return;
 const correction=Math.min(.022,o.clearance+margin-h.signedDistance)/den;
 if(a)addScaled(p[i],h.normal,a*correction);
 if(b)addScaled(p[j],h.normal,b*correction);
}
function projectContact(p,surface,o,midpoints=true,margin=0,cache){
 if(!o.collision)return;
 for(let i=1;i<p.length;i++)if(free(i,p,o))pushContact(p,i,i,0,surface,o,margin,cache);
 if(midpoints)for(let i=0;i<p.length-1;i++){
  const d=distance(p[i],p[i+1]);if(d>.004)pushContact(p,i,i+1,.5,surface,o,margin,cache);
  if(d>.022){pushContact(p,i,i+1,.25,surface,o,margin,cache);pushContact(p,i,i+1,.75,surface,o,margin,cache)}
 }
}
function collisionSamples(g,surface,o){
 if(!o.collision)return {contacts:0,maxPenetration:0,sum:0,samples:0};
 let contacts=0,maxPenetration=0,sum=0,samples=0;
 const add=p=>{const d=Math.max(0,o.clearance-surface.closest(p).signedDistance);samples++;if(d>.00005){contacts++;maxPenetration=Math.max(maxPenetration,d);sum+=d}};
 // Use the same sampled Catmull-Rom centre that the real export ribbon uses.
 // Root and explicitly locked tip are excluded, but neighboring samples aren't.
 const r=ribbon({...g,segments:Math.min(40,Math.max(20,g.segments,g.points.length*2))});
 const n=r.positions.length/9;
 for(let i=1;i<n-(o.tipLock?1:0);i++)add(Array.from(r.positions.subarray(i*9+3,i*9+6)));
 for(let i=1;i<g.points.length-(o.tipLock?1:0);i++)add(g.points[i]);
 return {contacts,maxPenetration,sum,samples};
}
export function measureSettleCollision(guide,surface,options={}){
 const o=validateSettleOptions(options);if(o.collision)requireSurface(surface);
 return collisionSamples(validateGuide(guide),surface,o);
}
function integrate(g,o,surface){
 const rest=refine(g.points),p=rest.map(q=>q.slice()),prev=p.map(q=>q.slice()),ls=lengths(rest),two=rest.slice(2).map((q,i)=>distance(q,rest[i])),total=ls.reduce((s,l)=>s+l,0);
 // A tiny deterministic lateral seed breaks the exactly vertical buckling
 // singularity without selecting a random hair part.
 if(!o.tipLock&&Math.abs(dot(sub(p.at(-1),p[0]),[0,1,0]))>total*.995){
  let n=[g.normal[0],0,g.normal[2]],l=length(n);if(l<.08){n=[0,0,-1];l=1}
  for(let i=1;i<p.length;i++)addScaled(p[i],n,.0002*i/(l*(p.length-1)));
 }
 const base=collisionSamples(g,surface,o),down=Math.sign(o.gravity),baseY=avgY(rest);
 let best=g,bestMetric=base,bestError=0,bestScore=-Infinity;
 const margin=.001,dt=1/45,cache=new Map();
 // Scores favor correctly directed descent and reject any new deep sampled
 // intersection. For impossible pinned endpoints/locked length, retain input.
 function consider(){
  if(!bounded(p))return;
  const e=error(p,ls);if(e>.008)return;
  let next;try{next=validateGuide({...g,points:p})}catch{return}
  if(next.points.length===g.points.length&&!next.points.some((q,i)=>distance(q,g.points[i])>1e-6))return;
  const m=collisionSamples(next,surface,o);
  if(m.maxPenetration>base.maxPenetration+.00055||m.sum/Math.max(1,m.samples)>base.sum/Math.max(1,base.samples)+.0002)return;
  const drop=down*(baseY-avgY(p)),improvement=base.maxPenetration-m.maxPenetration;
  if(drop<-.0005&&improvement<.001)return;
  const score=drop+Math.max(0,improvement)*.4-m.maxPenetration*2;
  if(score>bestScore){best=next;bestMetric=m;bestError=e;bestScore=score}
 }
 for(let step=0;step<o.steps;step++){
  for(let i=1;i<p.length;i++){
   if(!free(i,p,o))continue;
   const old=p[i].slice(),v=sub(p[i],prev[i]),speed=length(v);
   const damping=(.88-.28*o.stiffness)*Math.min(1,.012/Math.max(speed,1e-12));
   addScaled(p[i],v,damping);
   p[i][1]-=o.gravity*9.81*dt*dt*(1-.80*o.stiffness);
   addScaled(p[i],sub(rest[i],p[i]),.07*o.stiffness*o.stiffness);
   prev[i]=old;
  }
  // Five iterations of position-based stretch/bend constraints. Root emergence
  // is a soft direction preference; the root position itself is immovable.
  for(let it=0;it<5;it++){
   if(o.stiffness>0){
    for(let i=0;i<two.length;i++)constrainPair(p,i,i+2,two[i],o.stiffness*.35,o);
    if(free(1,p,o))addScaled(p[1],sub(rest[1],p[1]),o.stiffness*.10);
   }
   constrainLengths(p,ls,o,(it+step)%2===0);
   if(it===1||it===4)projectContact(p,surface,o,it===4,margin,cache);
  }
  // Record feasible intermediate shapes as fallbacks, rather than returning
  // a suddenly penetrated final iteration. A final pass converges lengths.
  if(step===Math.floor(o.steps/2)||step===o.steps-1){
   const saved=p.map(q=>q.slice());
   for(let j=0;j<22;j++){
    constrainLengths(p,ls,o,j%2===0);if(j%4===1)projectContact(p,surface,o,true,margin,cache);
   }
   // The free-tip chain admits exact forward stretch projection. The pinned
   // tip case uses the symmetric local relaxation instead.
   if(!o.tipLock)for(let i=0;i<ls.length;i++){
    const d=sub(p[i+1],p[i]),l=length(d);if(l>1e-12)p[i+1]=p[i].map((x,k)=>x+d[k]*ls[i]/l)
   }
   consider();
   if(step!==o.steps-1)for(let i=0;i<p.length;i++)p[i]=saved[i];
  }
 }
 return {guide:best,metric:bestMetric,error:bestError,changed:best!==g};
}
/**
 * Settle a chosen subset of guides, retaining the original ids/order. Filter
 * selection/group/visibility in the caller, then replace by id after Apply.
 * Fixed timestep, bounded steps and deterministic particle constraints; no
 * external model or dynamic strand simulation. Report residual sampled contact.
 */
export function settleGuides(guides,options={},surface=null){
 const o=validateSettleOptions(options);
 if(!Array.isArray(guides)||guides.length>MAX_GUIDES||new Set(guides.map(g=>g?.id)).size!==guides.length)throw Error('Expected unique bounded HairLab guides.');
 if(o.collision)requireSurface(surface);
 const report={changed:0,retained:0,contacts:0,maxPenetration:0,maxRelativeLengthError:0};
 const result=guides.map(raw=>{
  const g=validateGuide(raw);
  if(!o.gravity){report.retained++;const m=collisionSamples(g,surface,o);report.contacts+=m.contacts;report.maxPenetration=Math.max(report.maxPenetration,m.maxPenetration);return g}
  const r=integrate(g,o,surface);
  report[r.changed?'changed':'retained']++;
  report.contacts+=r.metric.contacts;
  report.maxPenetration=Math.max(report.maxPenetration,r.metric.maxPenetration);
  report.maxRelativeLengthError=Math.max(report.maxRelativeLengthError,r.error);
  return r.guide;
 });
 return {guides:result,report};
}

// Optional collective bundle contact, run once across the complete chosen scope
// after individual gravity integration. Sampled control particles only: not
// swept-segment, solid ribbon, hair/hair friction, or continuous simulation.
export function spreadGuideContacts(guides,options={},surface=null){
 const o=validateSettleOptions(options),gap=options.guideGap??.006;
 if(!finiteRange(gap,.002,.014))throw Error('Choose a guide gap between 2 and 14 mm.');
 if(!Array.isArray(guides)||guides.length>MAX_GUIDES||new Set(guides.map(g=>g?.id)).size!==guides.length)throw Error('Expected unique bounded HairLab guides.');
 if(o.collision)requireSurface(surface);
 const base=guides.map(validateGuide),p=base.map(g=>refine(g.points)),rest=p.map(lengths);
 const count=p.reduce((n,q)=>n+q.length-1,0);
 if(count>16000)throw Error('Bundle contact exceeds 16,000 guide controls. Settle a smaller visible layer.');
 // Recreate this list each pass, since exact stretch projection may replace
 // particle arrays. Sparse spatial hash bounds pair search to adjacent cells.
 function contact(pass,apply){
  const nodes=p.flatMap((q,g)=>q.slice(1).map((point,k)=>({g,i:k+1,point,delta:[0,0,0],hits:0})));
  const grid=new Map(),cell=q=>q.map(v=>Math.floor(v/gap)),key=(x,y,z)=>x+','+y+','+z;
  let pairs=0,sum=0,max=0,checks=0;
  for(const a of nodes){
   const [x,y,z]=cell(a.point);
   for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
    for(const b of grid.get(key(x+dx,y+dy,z+dz))??[]){
     if(a.g===b.g)continue;
     if(++checks>2000000)throw Error('Bundle contact is too dense. Settle a smaller layer or reduce spacing.');
     let d=sub(a.point,b.point),l=length(d),deficit=gap-l;if(deficit<=0.00005)continue;
     pairs++;sum+=deficit;max=Math.max(max,deficit);
     if(!apply)continue;
     const wa=free(a.i,p[a.g],o)?1:0,wb=free(b.i,p[b.g],o)?1:0;
     if(!wa&&!wb)continue;
     if(l<1e-10){
      d=sub(p[a.g][0],p[b.g][0]);l=length(d);
      if(l<1e-10){d=[1,0,0];l=1}
     }
     const k=.85*deficit/((wa+wb)*l);
     if(wa){addScaled(a.delta,d,k);a.hits++}
     if(wb){addScaled(b.delta,d,-k);b.hits++}
    }
   }
   const id=key(x,y,z);if(!grid.has(id))grid.set(id,[]);grid.get(id).push(a);
  }
  if(apply)for(const n of nodes)if(n.hits)addScaled(n.point,n.delta,Math.min(1/n.hits,.004/Math.max(length(n.delta),1e-12)));
  return {pairs,sum,maxPenetration:max};
 }
 const initial=contact(0,false);let best=null,bestMetric=initial;
 if(base.length<2||!initial.pairs)return {guides:base,report:{before:initial,after:initial,changed:0}};
 const caches=p.map(()=>new Map());
 for(let iteration=0;iteration<14;iteration++){
  contact(iteration,true);
  for(let i=0;i<p.length;i++){
   for(let j=0;j<(o.tipLock?16:4);j++)constrainLengths(p[i],rest[i],o,j%2===0);
   projectContact(p[i],surface,o,true,0,caches[i]);
   for(let j=0;j<(o.tipLock?16:4);j++)constrainLengths(p[i],rest[i],o,j%2===0);
   if(!o.tipLock)for(let j=0;j<rest[i].length;j++){
    const d=sub(p[i][j+1],p[i][j]),l=length(d);if(l>1e-12)p[i][j+1]=p[i][j].map((v,k)=>v+d[k]*rest[i][j]/l)
   }
  }
  const m=contact(iteration,false);
  if(m.sum<bestMetric.sum-1e-7&&p.every((q,i)=>bounded(q)&&error(q,rest[i])<=.008)){
   best=p.map(q=>q.map(v=>v.slice()));bestMetric=m;
  }
 }
 if(!best)return {guides:base,report:{before:initial,after:initial,changed:0}};
 let changed=0,next;try{
  next=base.map((g,i)=>{
   const q=best[i],ref=refine(g.points);
   if(!q.some((v,j)=>distance(v,ref[j])>1e-6))return g;
   const n=validateGuide({...g,points:q});
   if(o.collision){
    const a=collisionSamples(g,surface,o),b=collisionSamples(n,surface,o);
    if(b.maxPenetration>a.maxPenetration+.00055||b.sum/Math.max(1,b.samples)>a.sum/Math.max(1,a.samples)+.0002)throw Error('Unsafe head contact');
   }
   changed++;return n;
  })
 }catch{return {guides:base,report:{before:initial,after:initial,changed:0}}}
 return {guides:next,report:{before:initial,after:bestMetric,changed}};
}


// H33 interactive fixed-timestep guide preview. Shares the static settle's
// exact length, bend, root and actual sampled head-contact constraints.
// States and accepted samples are kept only in memory until Apply.
export const LIVE_SETTLE_LIMITS=Object.freeze({guides:24,controls:360,dt:1/45});
export function createGuideSimulation(guides,options={},surface=null){
 const initial=validateSettleOptions(options),states=[];
 const detailed=options.detailedContact??false,bundles=options.bundleContact??false,gap=options.guideGap??.006;
 // Bound additional BVH queries per preview step independently of the
 // existing frame-time guard. Reaching this limit holds the entire frame.
 let detailedQueries=0;
 const detailedSurface={closest(q){if(++detailedQueries>3000)throw Error('Detailed contact sample budget reached. Select fewer or shorter guides.');return surface.closest(q)}};
 if(typeof detailed!=='boolean'||typeof bundles!=='boolean'||!finiteRange(gap,.002,.014))throw Error('Invalid live contact options.');
 if(!Array.isArray(guides)||!guides.length||guides.length>LIVE_SETTLE_LIMITS.guides||new Set(guides.map(g=>g?.id)).size!==guides.length)throw Error('Live gravity is limited to 24 guides. Choose a selected guide or smaller layer; static Settle supports larger groups.');
 if(initial.collision)requireSurface(surface);
 for(const raw of guides){
  const g=validateGuide(raw),rest=refine(g.points),p=rest.map(q=>q.slice()),ls=lengths(rest);
  const total=ls.reduce((s,l)=>s+l,0);
  if(!initial.tipLock&&Math.abs(dot(sub(p.at(-1),p[0]),[0,1,0]))>total*.995){
   let n=[g.normal[0],0,g.normal[2]],l=length(n);if(l<.08){n=[0,0,-1];l=1}
   for(let i=1;i<p.length;i++)addScaled(p[i],n,.0002*i/(l*(p.length-1)));
  }
  const baseline=collisionSamples(g,surface,initial),detailBaseline=detailed&&initial.collision?detailedScalpContacts(rest,detailedSurface,initial):null;
  states.push({g,rest,p,detailBaseline,detailSafe:detailBaseline,prev:rest.map(q=>q.slice()),ls,two:rest.slice(2).map((q,i)=>distance(q,rest[i])),total,baseline,current:g,safe:rest.map(q=>q.slice()),safeMetric:baseline,cache:new Map()});
 }
 const controls=states.reduce((n,s)=>n+s.p.length-1,0);
 if(controls>LIVE_SETTLE_LIMITS.controls)throw Error('Live gravity is limited to 360 moving controls. Choose a smaller layer.');
 let ticks=0,grab=null;
 let bundleSafe=bundles?liveBundleContacts(states.map(s=>s.safe),{gap,tipLock:initial.tipLock}):null;
 const bundleBaseline=bundleSafe;
 function output(){return states.map(s=>s.current)}
 function grabPoint(id,index,target){
  const s=states.find(s=>s.g.id===id);
  if(!s||!Number.isInteger(index)||index<=0||index>=s.current.points.length||initial.tipLock&&index===s.current.points.length-1||!Array.isArray(target)||target.length!==3||!target.every(x=>finiteRange(x,-10,10)))return false;
  const at=Math.min(s.p.length-1,Math.max(1,Math.round(index*(s.p.length-1)/(s.current.points.length-1))));
  grab={id,index:at,target:target.slice()};return true
 }
 function moveGrab(target){if(grab&&Array.isArray(target)&&target.length===3&&target.every(x=>finiteRange(x,-10,10)))grab.target=target.slice()}
 function step(changes={}){
  detailedQueries=0;
  const checkpoint=detailed||bundles?states.map(s=>({current:s.current,safe:s.safe,safeMetric:s.safeMetric,detailSafe:s.detailSafe,p:s.p.map(q=>q.slice()),prev:s.prev.map(q=>q.slice())})):null,checkpointBundle=bundleSafe;
  try{
  const o=validateSettleOptions({...initial,gravity:changes.gravity??initial.gravity,stiffness:changes.stiffness??initial.stiffness});
  const damping=changes.damping??.55,friction=changes.friction??.5;
  if(!finiteRange(damping,0,1)||!finiteRange(friction,0,1))throw Error('Invalid live damping or surface friction.');
  let changed=0,guarded=0,maxPenetration=0,maxRelativeLengthError=0,contacts=0;
  const prior=bundles?states.map(s=>({current:s.current,safe:s.safe,safeMetric:s.safeMetric,detailSafe:s.detailSafe})):null;
  for(const s of states){
   const {g,p,prev,rest,ls,two,cache}=s,dt=LIVE_SETTLE_LIMITS.dt;
   for(let i=1;i<p.length;i++){
    if(!free(i,p,o))continue;
    const old=p[i].slice(),v=sub(p[i],prev[i]),speed=length(v);
    const d=(.96-.66*damping)*Math.min(1,.012/Math.max(speed,1e-12));
    addScaled(p[i],v,d);
    p[i][1]-=o.gravity*9.81*dt*dt*(1-.80*o.stiffness);
    addScaled(p[i],sub(rest[i],p[i]),.07*o.stiffness*o.stiffness);
    prev[i]=old;
   }
   for(let it=0;it<5;it++){
    if(grab?.id===g.id&&free(grab.index,p,o)){
     const q=p[grab.index],delta=sub(grab.target,q),v=length(delta);addScaled(q,delta,Math.min(.45,.012/Math.max(v,1e-12)));
    }
    if(o.stiffness>0){
     for(let i=0;i<two.length;i++)constrainPair(p,i,i+2,two[i],o.stiffness*.35,o);
     if(free(1,p,o))addScaled(p[1],sub(rest[1],p[1]),o.stiffness*.10);
    }
    constrainLengths(p,ls,o,(it+ticks)%2===0);
    if(it===1||it===4)projectContact(p,surface,o,it===4,.001,cache);
   }
   for(let j=0;j<(o.tipLock?22:10);j++){
    constrainLengths(p,ls,o,j%2===0);
    if(j%4===1)projectContact(p,surface,o,true,.001,cache);
   }
   if(detailed&&o.collision){
    for(let j=0;j<2;j++){detailedScalpContacts(p,detailedSurface,{...o,clearance:o.clearance+.0005,apply:true});for(let k=0;k<(o.tipLock?16:4);k++)constrainLengths(p,ls,o,k%2===0)}
   }
   if(!o.tipLock)for(let i=0;i<ls.length;i++){
    const d=sub(p[i+1],p[i]),l=length(d);if(l>1e-12)p[i+1]=p[i].map((x,k)=>x+d[k]*ls[i]/l)
   }
   const e=error(p,ls);
   let candidate=null,m=null,dm=null;
   if(bounded(p)&&e<=.008){
    try{
     candidate=validateGuide({...g,points:p});m=collisionSamples(candidate,surface,o);
     if(m.maxPenetration>s.baseline.maxPenetration+.00055||m.sum/Math.max(1,m.samples)>s.baseline.sum/Math.max(1,s.baseline.samples)+.0002)candidate=null;
     if(candidate&&detailed&&o.collision){dm=detailedScalpContacts(p,detailedSurface,o);if(dm.maxPenetration>Math.min(s.detailBaseline.maxPenetration,s.detailSafe.maxPenetration)+.00055||dm.sum>Math.min(s.detailBaseline.sum,s.detailSafe.sum)+.00055||sweptScalpContacts(s.safe,p,detailedSurface,o).newlyPenetrating>.00055)candidate=null}
    }catch{candidate=null}
   }
   if(candidate){
    changed+=Number(candidate.points.some((q,i)=>!s.current.points[i]||distance(q,s.current.points[i])>1e-7));
    s.current=candidate;s.safe=p.map(q=>q.slice());s.safeMetric=m;if(dm)s.detailSafe=dm;
    maxRelativeLengthError=Math.max(maxRelativeLengthError,e);
    // Coulomb-like tangential velocity attenuation at near-surface control
    // samples. No swept segment or strand-strand friction is claimed.
    if(o.collision&&friction)for(let i=1;i<p.length;i++)if(free(i,p,o)){
     const h=surface.closest(p[i]);if(h.signedDistance<=o.clearance+.0025){
      const v=sub(p[i],prev[i]),normal=dot(v,h.normal);
      for(let k=0;k<3;k++)prev[i][k]+=friction*(v[k]-normal*h.normal[k]);
     }
    }
   }else{
    guarded++;
    // Roll back to last feasible shape and clear injected velocity rather
    // than display or commit an unsafe transient.
    for(let i=0;i<p.length;i++){p[i]=s.safe[i].slice();prev[i]=s.safe[i].slice()}
    cache.clear();
   }
   contacts+=s.safeMetric.contacts;maxPenetration=Math.max(maxPenetration,s.safeMetric.maxPenetration);
  }
  if(bundles){
   const p=states.map(s=>s.safe.map(q=>q.slice())),opts={gap,tipLock:o.tipLock};
   let current=liveBundleContacts(p,opts),best=null,bestMetric=null;
   // A non-deepening inter-guide contact constraint over the entire changed
   // scope, preserving exactly the currently pinned roots/tips and rest arcs.
   for(let pass=0;pass<5;pass++){
    if(pass){liveBundleContacts(p,{...opts,apply:true});
     for(let i=0;i<states.length;i++){
      const {ls}=states[i],q=p[i];
      if(o.collision){if(detailed)detailedScalpContacts(q,detailedSurface,{...o,clearance:o.clearance+.0005,apply:true});else projectContact(q,surface,o,true,.001,new Map())}
      for(let j=0;j<(o.tipLock?20:5);j++)constrainLengths(q,ls,o,j%2===0);
      if(!o.tipLock)for(let j=0;j<ls.length;j++){const d=sub(q[j+1],q[j]),l=length(d);if(l>1e-12)q[j+1]=q[j].map((x,k)=>x+d[k]*ls[j]/l)}
     }
     current=liveBundleContacts(p,opts);
    }
    // Keep residual crowding honest and never introduce a materially deeper
    // pair crossing than the previous accepted frame.
    if(current.maxPenetration>Math.min(bundleBaseline.maxPenetration,bundleSafe.maxPenetration)+.00035||current.sum>Math.min(bundleBaseline.sum,bundleSafe.sum)+.00055||
      bestMetric&&current.sum>=bestMetric.sum-1e-8)continue;
    try{
     const trial=states.map((s,i)=>{
      const q=p[i],e=error(q,s.ls);if(!bounded(q)||e>.008)throw Error('Stretch guard');
      const g=validateGuide({...s.g,points:q}),m=collisionSamples(g,surface,o);
      if(m.maxPenetration>s.baseline.maxPenetration+.00055||m.sum/Math.max(1,m.samples)>s.baseline.sum/Math.max(1,s.baseline.samples)+.0002)throw Error('Head guard');
      const dm=detailed&&o.collision?detailedScalpContacts(q,detailedSurface,o):null;
      if(dm&&(dm.maxPenetration>Math.min(s.detailBaseline.maxPenetration,prior[i].detailSafe.maxPenetration)+.00055||dm.sum>Math.min(s.detailBaseline.sum,prior[i].detailSafe.sum)+.00055||sweptScalpContacts(prior[i].safe,q,detailedSurface,o).newlyPenetrating>.00055))throw Error('Detailed head guard');
      return {g,m,dm,e,q:q.map(v=>v.slice())};
     });
     best=trial;bestMetric=current;
    }catch{}
    if(bestMetric&&!bestMetric.pairs)break;
   }
   changed=0;guarded=0;contacts=0;maxPenetration=0;maxRelativeLengthError=0;
   if(best){
    bundleSafe=bestMetric;
    for(let i=0;i<states.length;i++){
     const s=states[i],r=best[i];changed+=Number(r.g.points.some((q,k)=>!prior[i].current.points[k]||distance(q,prior[i].current.points[k])>1e-7));
     // Discard injected velocity from contact correction, but retain actual
     // pre-contact motion so gravity remains animated across safe frames.
     for(let j=0;j<s.p.length;j++){const d=sub(r.q[j],s.p[j]);addScaled(s.prev[j],d,1);s.p[j]=r.q[j].slice()}
     s.current=r.g;s.safe=r.q;s.safeMetric=r.m;if(r.dm)s.detailSafe=r.dm;
     maxRelativeLengthError=Math.max(maxRelativeLengthError,r.e);
    }
   }else{
    guarded=states.length;
    for(let i=0;i<states.length;i++){const s=states[i],r=prior[i];Object.assign(s,r);for(let j=0;j<s.p.length;j++){s.p[j]=r.safe[j].slice();s.prev[j]=r.safe[j].slice()}s.cache.clear()}
   }
   for(const s of states){contacts+=s.safeMetric.contacts;maxPenetration=Math.max(maxPenetration,s.safeMetric.maxPenetration)}
  }
  if(detailedQueries>3000)throw Error('Detailed contact sample budget reached. Select fewer or shorter guides.');
  ticks++;
  const detailedReport=detailed&&o.collision?states.reduce((r,s)=>({contacts:r.contacts+s.detailSafe.contacts,maxPenetration:Math.max(r.maxPenetration,s.detailSafe.maxPenetration),limited:r.limited+s.detailSafe.limited}),{contacts:0,maxPenetration:0,limited:0}):null;
  return {guides:output(),report:{ticks,changed,guarded,contacts,maxPenetration,maxRelativeLengthError,controls,detail:detailedReport,bundle:bundleSafe}};
  }catch(e){
   if(checkpoint)for(let i=0;i<states.length;i++){Object.assign(states[i],checkpoint[i]);states[i].cache.clear()}
   bundleSafe=checkpointBundle;throw e;
  }
 }
 return {guides:output,step,grab:grabPoint,drag:moveGrab,release(){grab=null},controls,count:states.length};
}
