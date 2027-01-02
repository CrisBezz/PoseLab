// Bounded interactive artist finishing over the actual welded drape.
// This is not a new garment solver: the Muslin drape, its sewing and packed
// pattern UVs are authoritative. Only positions move in a small graph patch.
import {nearestSurface} from './diagnostics.js?v=C5.0';
const distance=(p,a,b)=>Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2]);
const point=(p,i)=>[p[i*3],p[i*3+1],p[i*3+2]];
export function localGrab(mesh,tree,vertex,{radius=.15,pins=[],strength=.95}={}){
 const rest=mesh.positions.slice(),p=rest.slice(),prev=rest.slice(),n=p.length/3;
 if(!Number.isInteger(vertex)||vertex<0||vertex>=n||radius<.06||radius>.2)throw Error('Invalid cloth grab.');
 const adjacency=Array.from({length:n},()=>[]),edges=new Map(),locked=new Set(pins);
 if(locked.has(vertex))throw Error('That cloth particle is pinned.');
 for(let i=0;i<mesh.faceIndices.length;i+=3){for(let j=0;j<3;j++){
  const a=mesh.faceIndices[i+j],b=mesh.faceIndices[i+(j+1)%3],c=mesh.faceIndices[i+(j+2)%3],key=Math.min(a,b)+'|'+Math.max(a,b);
  if(!edges.has(key)){const l=distance(rest,a,b);edges.set(key,{a,b,l,opp:[c]});adjacency[a].push([b,l]);adjacency[b].push([a,l]);}else edges.get(key).opp.push(c);
 }}
 const ds=new Float64Array(n).fill(Infinity),done=new Uint8Array(n);ds[vertex]=0;
 for(let k=0;k<n;k++){let v=-1,d=radius;for(let i=0;i<n;i++)if(!done[i]&&ds[i]<d){v=i;d=ds[i]}if(v<0)break;done[v]=1;for(const [w,l] of adjacency[v])ds[w]=Math.min(ds[w],d+l)}
 const weights=Float64Array.from(ds,(d,i)=>locked.has(i)||d>=radius?0:Math.min(1,(1-d/radius)*3));
 const active=Array.from({length:n},(_,i)=>i).filter(i=>weights[i]>0);
 if(active.length>480)throw Error('Grab area too dense; choose a smaller radius.');
 const constraints=[],contactEdges=[],contactFaces=[];
 for(let i=0;i<mesh.faceIndices.length;i+=3){const f=Array.from(mesh.faceIndices.slice(i,i+3));if(f.some(v=>weights[v]>0))contactFaces.push(f);}
 for(const edge of edges.values()){
  const {a,b,l,opp}=edge;if((weights[a]||weights[b])&&l>1e-7){constraints.push({a,b,l,k:strength});contactEdges.push([a,b]);}
  if(opp.length===2){const [u,v]=opp,len=distance(rest,u,v);if((weights[u]||weights[v])&&len>1e-7)constraints.push({a:u,b:v,l:len,k:.12});}
 }
 const origin=point(rest,vertex);let elapsed=0,worst=0,frames=0,held=false;
 const maxTravel=.075;
 const project=(a,b,l,k)=>{
  const aa=a*3,bb=b*3,dx=p[bb]-p[aa],dy=p[bb+1]-p[aa+1],dz=p[bb+2]-p[aa+2],d=Math.hypot(dx,dy,dz),wa=held&&a===vertex?0:weights[a],wb=held&&b===vertex?0:weights[b],w=wa+wb;
  if(d<1e-9||w===0)return;const s=(d-l)/d*k/w;
  for(let j=0;j<3;j++){const x=[dx,dy,dz][j]*s;p[aa+j]+=x*wa;p[bb+j]-=x*wb}
 };
 function collision(i){
  const a=i*3,s=nearestSurface(point(p,i),tree);
  if(s.distance<.001&&s.normal&&s.point){
   for(let j=0;j<3;j++)p[a+j]=s.point[j]+s.normal[j]*.001;
  }
 }
 function patchContact(ids,bary=ids.map(()=>1/ids.length)){
  const q=[0,0,0];for(let j=0;j<ids.length;j++)for(let k=0;k<3;k++)q[k]+=p[ids[j]*3+k]*bary[j];
  const s=nearestSurface(q,tree);if(s.distance>=.001||!s.normal||!s.point)return;
  const den=ids.reduce((a,i,j)=>a+weights[i]*bary[j]*bary[j],0);if(den<=0)return;
  const delta=q.map((x,k)=>s.point[k]+.001*s.normal[k]-x);
  for(let j=0;j<ids.length;j++){const i=ids[j],w=weights[i]*bary[j]/den;for(let k=0;k<3;k++)p[i*3+k]+=Math.max(-.004,Math.min(.004,delta[k]*w));}
 }
 // Final dense contact check: sample quarter-triangle barycentric grid, not
 // just vertex/centroid. Keep the original affected triangle samples as a
 // reference, and reject any new >0.2 mm estimated inward surface crossing.
 const dense=[];for(const f of contactFaces)for(let j=0;j<=4;j++)for(let k=0;k<=4-j;k++){const b=[j/4,k/4,(4-j-k)/4];if(b.some((w,i)=>w>0&&weights[f[i]]>0))dense.push([f,b]);}
 const sample=(data,[ids,bary])=>nearestSurface([0,1,2].map(k=>ids.reduce((x,i,j)=>x+data[i*3+k]*bary[j],0)),tree).distance;
 function finalize(){
  const old=dense.map(x=>sample(rest,x));let corrected=0;
  for(let attempt=0;attempt<4;attempt++){
   let hits=0;for(let i=0;i<dense.length;i++){const d=sample(p,dense[i]);if(d<Math.min(-.0002,old[i]-.0002)){patchContact(...dense[i]);hits++;}}
   corrected+=hits;if(!hits)break;
  }
  const bad=dense.filter((x,i)=>sample(p,x)<Math.min(-.0002,old[i]-.0002)).length;
  if(bad)throw Error('Grab refused: new dense body-contact samples inside the mesh. Try a smaller movement.');
  if(active.some(i=>Math.hypot(...point(p,i).map((x,k)=>x-rest[i*3+k]))>.085))throw Error('Grab contact correction exceeded local movement limit. Try a smaller movement.');
  return {samples:dense.length,corrected};
 }
 function step(target=null){
  const started=performance.now();held=!!target;
  for(const i of active){const a=i*3;for(let j=0;j<3;j++){
   const old=p[a+j],vel=Math.max(-.006,Math.min(.006,(old-prev[a+j])*.55));prev[a+j]=old;p[a+j]+=vel+(j===1?-.00045*weights[i]:0);
  }}
  let goal=null;if(target){if(target.length!==3||!target.every(Number.isFinite))throw Error('Invalid grab target.');const delta=target.map((x,k)=>x-origin[k]),l=Math.hypot(...delta);goal=origin.map((v,k)=>v+delta[k]*Math.min(1,maxTravel/Math.max(l,1e-9)));}
  for(let iter=0;iter<5;iter++){
   for(const c of constraints)project(c.a,c.b,c.l,c.k);
   if(goal){const a=vertex*3,vec=goal.map((v,k)=>v-p[a+k]),len=Math.hypot(...vec),rate=Math.min(1,.012/Math.max(len,1e-9));for(let j=0;j<3;j++)p[a+j]+=vec[j]*rate;}
   for(const i of active){const a=i*3,delta=point(p,i).map((x,k)=>x-rest[a+k]),l=Math.hypot(...delta);if(l>maxTravel){for(let j=0;j<3;j++)p[a+j]=rest[a+j]+delta[j]*maxTravel/l;}
    // The patch is already near a collider; project only real negative/near
    // signed nearest-surface samples and never alter the fixed boundary.
    collision(i);
   }
   // Real triangle-centroid and edge-midpoint contact samples supplement
   // vertex projection. This reduces visible body bleed without claiming
   // continuous triangle/triangle collision or garment self-collision.
   if(iter%2===0){for(const f of contactFaces)patchContact(f);}
   if(iter===4){for(const e of contactEdges)patchContact(e);for(const i of active)collision(i);}
  }
  const ms=performance.now()-started;elapsed+=ms;worst=Math.max(worst,ms);frames++;return p;
 }
 return {positions:p,active,vertex,step,finalize,origin,stats:()=>({frames,meanMs:elapsed/Math.max(1,frames),maxMs:worst,active:active.length})};
}
