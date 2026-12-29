// H38. Bounded, opt-in detailed centreline contact for interactive gravity.
// Actual straight control segments, not the full interpolated card or fibres.
// Scalp samples adapt to unsigned distance; guide pairs use exact nearest
// points of finite segments at each solver iteration (not continuous time).
const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),
 scale=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),len=a=>Math.hypot(...a),
 cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 mix=(a,b,t)=>add(a,scale(sub(b,a),t)),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const movable=(p,i,tipLock)=>i!==0&&!(tipLock&&i===p.length-1);
const move=(p,d,k)=>{for(let i=0;i<3;i++)p[i]+=d[i]*k};
// Dense local sampling only where the mesh-distance bound doesn't rule out a
// contact. Maximum 127 BVH queries per segment, resolution ~2mm near head for
// ordinary guides. Larger segments are explicitly reported as budget-limited.
export function scalpSegmentContact(a,b,surface,clearance,t0=0,t1=1){
 let deepest=0,normal=null,tBest=0,samples=0,limited=false;
 const l=len(sub(b,a)),tol=.002;
 function visit(lo,hi,depth){
  const t=(lo+hi)*.5,q=mix(a,b,t),h=surface.closest(q);samples++;
  const deficit=clearance-h.signedDistance;
  if(deficit>deepest){deepest=deficit;normal=h.normal;tBest=t}
  const radius=l*(hi-lo)*.5;
  // The true nearest distance is 1-Lipschitz. Exterior approximation uses
  // the same nearest-normal sign as the existing H33 mesh surface.
  if(h.signedDistance>clearance+radius)return;
  if(radius<=tol*.5)return;
  if(depth>=6){limited=true;return}
  visit(lo,t,depth+1);visit(t,hi,depth+1);
 }
 if(t1>t0)visit(t0,t1,0);
 return {deficit:deepest,t:tBest,normal,samples,limited};
}
export function detailedScalpContacts(points,surface,{clearance=.002,tipLock=false,apply=false}={}){
 let maxPenetration=0,sum=0,contacts=0,samples=0,limited=0;
 // Root/tip themselves can be pinned inside the margin: retain a tiny collar
 // and sample the rest, including the first/last segment.
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],l=len(sub(b,a));
  if(l<1e-10)continue;
  const t0=i===0?Math.min(.49,.001/l):0,t1=tipLock&&i===points.length-2?1-Math.min(.49,.001/l):1;
  const hit=scalpSegmentContact(a,b,surface,clearance,t0,t1);
  samples+=hit.samples;limited+=Number(hit.limited);
  if(hit.deficit<=.00005)continue;
  contacts++;sum+=hit.deficit;maxPenetration=Math.max(maxPenetration,hit.deficit);
  if(apply){
   const wa=movable(points,i,tipLock)?1-hit.t:0,wb=movable(points,i+1,tipLock)?hit.t:0,den=wa*wa+wb*wb;
   if(den>1e-12){const amount=Math.min(.008,hit.deficit)/den;
    if(wa)move(a,hit.normal,amount*wa);if(wb)move(b,hit.normal,amount*wb)}
  }
 }
 return {maxPenetration,sum,contacts,samples,limited};
}
// Sample each moving particle's swept path against the actual scalp. A
// particle already touching may move away, but a new deeper transient along
// the line between two accepted frames is held. Not a swept ribbon/segment
// surface in spacetime; this specifically guards centreline control motion.
export function sweptScalpContacts(previous,next,surface,{clearance=.002,tipLock=false}={}){
 let newlyPenetrating=0,limited=0;
 for(let i=1;i<next.length;i++){
  if(!movable(next,i,tipLock))continue;
  const a=previous[i],b=next[i],travel=len(sub(b,a));if(travel<.001)continue;
  const da=surface.closest(a).signedDistance,db=surface.closest(b).signedDistance;
  if(Math.min(da,db)>clearance+travel*.5)continue;
  const hit=scalpSegmentContact(a,b,surface,clearance);
  newlyPenetrating=Math.max(newlyPenetrating,hit.deficit-Math.max(0,clearance-da,clearance-db));
  limited+=Number(hit.limited);
 }
 return {newlyPenetrating,limited};
}
// Closest pair on two finite centreline segments. Handles parallel and nearly
// point-like segments; the two clamped barycentric locations drive corrections.
export function nearestSegments(a,b,c,d){
 const u=sub(b,a),v=sub(d,c),r=sub(a,c),uu=dot(u,u),vv=dot(v,v),uv=dot(u,v),ur=dot(u,r),vr=dot(v,r);
 let s=0,t=0;
 if(uu>1e-20&&vv>1e-20){
  const den=uu*vv-uv*uv;
  if(den>1e-12*uu*vv)s=clamp((uv*vr-ur*vv)/den,0,1);
  t=(uv*s+vr)/vv;
  if(t<0){t=0;s=clamp(-ur/uu,0,1)}
  else if(t>1){t=1;s=clamp((uv-ur)/uu,0,1)}
 }else if(uu>1e-20)s=clamp(-ur/uu,0,1);
 else if(vv>1e-20)t=clamp(vr/vv,0,1);
 const delta=sub(mix(a,b,s),mix(c,d,t));
 return {s,t,delta,distance:len(delta)};
}
export function liveBundleContacts(paths,{gap=.006,tipLock=false,apply=false}={}){
 if(!Number.isFinite(gap)||gap<.002||gap>.014)throw Error('Choose a guide gap between 2 and 14 mm.');
 if(paths.reduce((n,q)=>n+q.length-1,0)>360)throw Error('Live bundle contact exceeds 360 segments.');
 const segs=[],deltas=paths.map(q=>q.map(()=>({d:[0,0,0],hits:0})));
 for(let g=0;g<paths.length;g++)for(let i=0;i<paths[g].length-1;i++){
  const a=paths[g][i],b=paths[g][i+1],l=len(sub(b,a));if(l<1e-10)continue;
  // Root collar retains density/parting on tightly spaced scalp roots.
  const t0=i===0?Math.min(.8,gap/l):0,A=mix(a,b,t0);
  segs.push({g,i,a:A,b,t0,lo:A.map((x,k)=>Math.min(x,b[k])),hi:A.map((x,k)=>Math.max(x,b[k]))});
 }
 segs.sort((a,b)=>a.lo[0]-b.lo[0]||a.g-b.g||a.i-b.i);
 let pairs=0,sum=0,maxPenetration=0,checks=0;
 for(let i=0;i<segs.length;i++){
  const a=segs[i];
  for(let j=i+1;j<segs.length;j++){
   const b=segs[j];if(b.lo[0]>a.hi[0]+gap)break;
   if(a.g===b.g||[1,2].some(k=>a.lo[k]>b.hi[k]+gap||b.lo[k]>a.hi[k]+gap))continue;
   checks++;
   const h=nearestSegments(a.a,a.b,b.a,b.b),deficit=gap-h.distance;
   if(deficit<=.00005)continue;
   pairs++;sum+=deficit;maxPenetration=Math.max(maxPenetration,deficit);
   if(!apply)continue;
   let dir=h.delta,l=h.distance;
   // At an exact crossing use a perpendicular direction consistent with
   // relative roots; deterministic fallback for co-linear coincident paths.
   if(l<1e-8){
    const root=sub(paths[a.g][0],paths[b.g][0]),u=sub(a.b,a.a),v=sub(b.b,b.a);
    dir=cross(u,v);l=len(dir);
    if(l<1e-9){dir=sub(root,scale(u,dot(root,u)/Math.max(dot(u,u),1e-20)));l=len(dir)}
    if(l<1e-9){dir=cross(u,Math.abs(u[1])<Math.abs(u[0])?[0,1,0]:[1,0,0]);l=len(dir)}
    if(l<1e-12)continue;
    if(dot(dir,root)<0)dir=scale(dir,-1);
   }
   const s=a.t0+(1-a.t0)*h.s,t=b.t0+(1-b.t0)*h.t;
   const nodes=[[a.g,a.i,1-s],[a.g,a.i+1,s],[b.g,b.i,t-1],[b.g,b.i+1,-t]]
    .filter(([g,k,w])=>w&&movable(paths[g],k,tipLock));
   const den=nodes.reduce((n,[g,k,w])=>n+w*w,0);
   if(den<1e-12)continue;
   const amount=.85*deficit/(l*den);
   for(const [g,k,w] of nodes){const node=deltas[g][k];move(node.d,dir,w*amount);node.hits++}
  }
 }
 if(apply)for(let g=0;g<paths.length;g++)for(let k=1;k<paths[g].length;k++){
  const {d,hits}=deltas[g][k];if(hits)move(paths[g][k],d,Math.min(1/hits,.005/Math.max(len(d),1e-12)));
 }
 return {pairs,sum,maxPenetration,checks};
}
