// Original HairLab rooted scalp fields. The picked triangle is the brush
// origin; shortest paths along actual triangulated surface edges prevent
// a paint stroke from jumping between geometrically close separate surfaces.
import {TriangleNearest} from '../Studio/own-rig.js';
import {MAX_GUIDES,MAX_POINTS,GROUPS,defaultStyle,makeGuide,reRoot,validateGuide} from '../Studio/hair-cards.js?v=H19.0';
const NEUTRAL=.5,MAX_BYTE=254,CHANNELS=['density','length'];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);return l>1e-12?mul(a,1/l):null};
const lerp=(a,b,t)=>a+(b-a)*t;
const finitePoint=p=>p?.length===3&&Array.from(p).every(Number.isFinite);
const random=(id,salt=0)=>{let n=Math.imul(id+1733,0x9e3779b1)^Math.imul(salt+811,0x85ebca77);n=Math.imul(n^(n>>>16),0x21f0aaad);n=Math.imul(n^(n>>>15),0x735a2d97);return ((n^(n>>>15))>>>0)/4294967296};
const vertex=(v,i)=>Array.from(v.subarray(i*3,i*3+3));
function countCheck(n){if(!Number.isInteger(n)||n<1||n>1000000)throw Error('Invalid scalp mask vertex count.')}
export function createScalpMasks(vertexCount){
 countCheck(vertexCount);return {density:new Float32Array(vertexCount).fill(NEUTRAL),length:new Float32Array(vertexCount).fill(NEUTRAL)}
}
function maskCheck(m,n){
 if(!m||CHANNELS.some(k=>!(m[k] instanceof Float32Array)||m[k].length!==n))throw Error('Scalp mask does not match this source head.');
}
export function serializeScalpMasks(masks){
 const n=masks?.density?.length;countCheck(n);maskCheck(masks,n);
 const raw={version:1,count:n};let nonNeutral=false;
 for(const k of CHANNELS){
  const f=masks[k],bytes=new Uint8Array(n);
  let painted=false;
  for(let i=0;i<n;i++){
   if(!Number.isFinite(f[i])||f[i]<0||f[i]>1)throw Error('Invalid scalp mask value.');
   bytes[i]=Math.round(f[i]*MAX_BYTE);if(bytes[i]!==127)painted=true;
  }
  if(painted){let str='';for(let i=0;i<n;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));raw[k]=btoa(str);nonNeutral=true}
 }
 return nonNeutral?raw:null;
}
export function validateScalpMasks(raw,vertexCount){
 const result=createScalpMasks(vertexCount);if(raw==null)return result;
 if(raw.version!==1||raw.count!==vertexCount||typeof raw!=='object')throw Error('Scalp masks do not match this source head.');
 for(const k of CHANNELS){
  const s=raw[k];if(s===undefined)continue;
  if(typeof s!=='string'||s.length!==4*Math.ceil(vertexCount/3)||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw Error('Invalid packed scalp mask.');
  let v;try{v=atob(s)}catch{throw Error('Invalid packed scalp mask.')}
  if(v.length!==vertexCount||btoa(v)!==s)throw Error('Invalid packed scalp mask length.');
  for(let i=0;i<vertexCount;i++){const q=v.charCodeAt(i);if(q>MAX_BYTE)throw Error('Invalid scalp mask value.');result[k][i]=q/MAX_BYTE}
 }
 return result;
}
export function maskColors(masks,channel){
 const f=masks?.[channel];if(!(f instanceof Float32Array)||!CHANNELS.includes(channel))throw Error('Unknown scalp mask.');
 const out=new Float32Array(f.length*3),low=[.88,.12,.22],mid=[.40,.46,.52],high=[.08,.94,.55];
 for(let i=0;i<f.length;i++){
  const x=f[i],a=x<.5?low:mid,b=x<.5?mid:high,t=x<.5?x*2:(x-.5)*2;
  for(let k=0;k<3;k++)out[i*3+k]=lerp(a[k],b[k],t);
 }
 return out;
}
class Heap{
 constructor(){this.v=[]}
 push(index,d){const a=this.v;let i=a.length;a.push([index,d]);while(i>0){const p=(i-1)>>1;if(a[p][1]<=d)break;a[i]=a[p];i=p}a[i]=[index,d]}
 pop(){const a=this.v,top=a[0],last=a.pop();if(a.length){let i=0;for(;;){let l=i*2+1;if(l>=a.length)break;if(l+1<a.length&&a[l+1][1]<a[l][1])l++;if(a[l][1]>=last[1])break;a[i]=a[l];i=l}a[i]=last}return top}
 get length(){return this.v.length}
}
export function createScalpBrush(positions,quads,sourceTriangles=null){
 if(!positions?.length||positions.length%3||!quads?.length||quads.length%4)throw Error('Invalid scalp mesh.');
 const v=Float32Array.from(positions),n=v.length/3;countCheck(n);
 if(v.some(x=>!Number.isFinite(x)))throw Error('Invalid scalp positions.');
 const triangles=new Uint32Array(quads.length/4*6),neighbours=Array.from({length:n},()=>new Map()),center=[0,0,0];
 for(let i=0;i<n;i++)for(let k=0;k<3;k++)center[k]+=v[i*3+k]/n;
 function edge(a,b){
  if(a===b||neighbours[a].has(b))return;
  const d=distance(vertex(v,a),vertex(v,b));neighbours[a].set(b,d);neighbours[b].set(a,d);
 }
 for(let i=0,j=0;i<quads.length;i+=4,j+=6){
  const q=Array.from(quads.slice(i,i+4));
  if(q.some(x=>!Number.isInteger(x)||x<0||x>=n))throw Error('Invalid scalp face.');
  triangles.set([q[0],q[1],q[2],q[0],q[2],q[3]],j);
  edge(q[0],q[1]);edge(q[1],q[2]);edge(q[2],q[3]);edge(q[3],q[0]);edge(q[0],q[2]);
 }
 const surfaceTriangles=sourceTriangles??triangles;
 if(!surfaceTriangles.length||surfaceTriangles.length%3||!surfaceTriangles.every(i=>Number.isInteger(i)&&i>=0&&i<n))throw Error('Invalid scalp triangles.');
 const adj=neighbours.map(m=>Array.from(m.entries())),tree=new TriangleNearest(v,surfaceTriangles),dist=new Float64Array(n);
 function query(point){
  if(!finitePoint(point))throw Error('Invalid scalp brush point.');
  return tree.query(...point)
 }
 function pointFromHit(hit){return [0,1,2].map(k=>hit.indices.reduce((a,id,i)=>a+v[id*3+k]*hit.bary[i],0))}
 function surface(point,{offset=.002,normalHint=null}={}){
  const h=query(point);
  if(h.distance>.025)return null;
  let normal=unit(cross(sub(vertex(v,h.indices[1]),vertex(v,h.indices[0])),sub(vertex(v,h.indices[2]),vertex(v,h.indices[0]))));
  const p=pointFromHit(h);
  if(!normal)return null;
  const hint=finitePoint(normalHint)?normalHint:sub(p,center);
  if(dot(normal,hint)<0)normal=mul(normal,-1);
  return {point:add(p,mul(normal,offset)),normal};
 }
 function paint(masks,channel,{point,faceIndex,radius=.025,target=0,strength=1}={}){
  maskCheck(masks,n);if(!CHANNELS.includes(channel))throw Error('Unknown scalp mask.');
  if(!finitePoint(point)||![radius,target,strength].every(Number.isFinite))throw Error('Invalid scalp brush.');
  radius=clamp(radius,.001,.15);target=clamp(target,0,1);strength=clamp(strength,0,1);
  if(strength===0)return 0;
  let ids,p=Array.from(point);
  if(Number.isInteger(faceIndex)&&faceIndex>=0&&faceIndex<surfaceTriangles.length/3){
   ids=surfaceTriangles.subarray(faceIndex*3,faceIndex*3+3);
  }else{
   const h=query(p);if(h.distance>Math.min(radius,.02))return 0;
   ids=h.indices;p=pointFromHit(h);
  }
  // Start from all three triangle vertices whose geodesic distances from
  // the picked interior point are known. Dijkstra is truncated by radius.
  dist.fill(Infinity);
  const heap=new Heap(),field=masks[channel];let changed=0;
  for(const i of ids){const d=distance(p,vertex(v,i));if(d<dist[i]){dist[i]=d;heap.push(i,d)}}
  while(heap.length){
   const [i,d]=heap.pop();if(d>radius)break;if(d!==dist[i])continue;
   const u=1-d/radius,w=u*u*(3-2*u)*strength;
   const value=Math.fround(Math.round(lerp(field[i],target,w)*MAX_BYTE)/MAX_BYTE);
   if(value!==field[i]){field[i]=value;changed++}
   for(const [j,len] of adj[i]){const e=d+len;if(e<=radius&&e<dist[j]){dist[j]=e;heap.push(j,e)}}
  }
  return changed;
 }
 function sample(masks,point,channel){
  maskCheck(masks,n);if(!CHANNELS.includes(channel))throw Error('Unknown scalp mask.');
  const h=query(point);if(h.distance>.025)return NEUTRAL;
  return clamp(h.indices.reduce((a,id,i)=>a+masks[channel][id]*h.bary[i],0),0,1);
 }
 return {vertexCount:n,paint,sample,point:i=>{if(!Number.isInteger(i)||i<0||i>=n)throw Error('Scalp vertex is outside the source.');return vertex(v,i)},surface};
}
export function guideArcLength(guide){let sum=0;for(let i=1;i<guide.points.length;i++)sum+=distance(guide.points[i-1],guide.points[i]);return sum}
// Arc-length cut, or true tip extension along the terminal segment. The
// original root and all retained control points remain exactly in place.
export function trimGrowGuide(guide,factor){
 const g=validateGuide(guide);
 if(!Number.isFinite(factor))throw Error('Invalid hair length.');
 factor=clamp(factor,.15,1.85);if(Math.abs(factor-1)<1e-6)return g;
 const total=guideArcLength(g),target=Math.max(.000011,total*factor);
 if(target<total){
  const points=[g.points[0].slice()];let remain=target;
  for(let i=1;i<g.points.length;i++){
   const a=g.points[i-1],b=g.points[i],len=distance(a,b);
   if(remain>=len){points.push(b.slice());remain-=len;continue}
   if(remain>=.00001)points.push(add(a,mul(sub(b,a),remain/len)));
   // Keep two valid controls even for pathological tiny input guides.
   if(points.length===1)points.push(add(a,mul(sub(b,a),Math.min(1,.000011/len))));
   break;
  }
  return validateGuide({...g,points});
 }
 const points=g.points.map(p=>p.slice()),end=points.at(-1),d=unit(sub(end,points.at(-2)));
 if(!d)return g;
 const tip=add(end,mul(d,target-total));
 if(points.length<MAX_POINTS)points.push(tip);else points[points.length-1]=tip;
 return validateGuide({...g,points});
}
function lengthFactor(v){return 1+clamp((v-.5)*2,-1,1)*.85}
/**
 * Preview/commit a painted field against a fixed supplied set of guides.
 * Density erasure never removes existing guides unless remove=true is
 * explicitly requested; returns actual IDs for UI confirmation/undo.
 * Positive masks add scalp-projected neighbours from the closest style,
 * or a short neutral seed guide in a genuinely empty painted area.
 * Caller must reset consumed channels after Apply for non-cumulative use.
 */
export function applyScalpMasks(guides,masks,brush,{applyDensity=true,applyLength=true,remove=false,nextId,group='Crown',hidden=[],protectedIds=[],projectRoot=null,maxGuides=MAX_GUIDES}={}){
 if(!Array.isArray(guides)||!brush?.vertexCount)throw Error('Invalid scalp groom.');
 maskCheck(masks,brush.vertexCount);
 const source=guides.map(validateGuide);let current=source.slice();
 const usedIds=new Set(source.map(g=>g.id));if(usedIds.size!==source.length)throw Error('Duplicate guide identity.');
 nextId=Math.max(Number.isInteger(nextId)?nextId:1,1,...source.map(g=>g.id+1));
 maxGuides=clamp(Number.isInteger(maxGuides)?maxGuides:MAX_GUIDES,0,MAX_GUIDES);
 const active=g=>!hidden.includes(g.group),protectedSet=new Set(protectedIds),removed=[],added=[],changed=[];let skipped=0;
 const templates=source.filter(active);
 if(applyDensity&&remove){
  current=current.filter(g=>{
   if(!active(g)||protectedSet.has(g.id))return true;
   const w=brush.sample(masks,g.points[0],'density'),keep=clamp(w*2,0,1);
   if(keep===0||keep<1&&random(g.id,2)>keep){removed.push(g.id);return false}
   return true;
  });
 }
 if(applyDensity&&current.length<maxGuides){
  const candidates=[];
  for(let i=0;i<brush.vertexCount;i++){
   const d=(masks.density[i]-.5)*2;
   if(d>.015&&random(i,4)<d)candidates.push([i,d]);
  }
  candidates.sort((a,b)=>(b[1]-a[1])+(.08*(random(b[0],3)-random(a[0],3)))||a[0]-b[0]);
  const fallbackGroup=GROUPS.includes(group)&&!hidden.includes(group)?group:GROUPS.find(k=>!hidden.includes(k));
  if(fallbackGroup)for(const [i,d] of candidates){
   if(current.length>=maxGuides)break;
   // Strong density strokes may seed approximately 5 mm-spaced roots;
   // weaker strokes retain the broad spacing and respect existing roots.
   const p=brush.point(i),spacing=.005+(1-d)*.015;
   if(current.some(g=>distance(g.points[0],p)<spacing))continue;
   let template=null,best=Infinity;for(const g of templates){const e=distance(g.points[0],p);if(e<best){best=e;template=g}}
   const hit=projectRoot?projectRoot(p):brush.surface(p,{normalHint:template?.normal});
   if(!hit||!finitePoint(hit.point)||!finitePoint(hit.normal)||distance(hit.point,p)>.012||brush.sample(masks,hit.point,'density')<=.5||current.some(g=>distance(g.points[0],hit.point)<spacing*.85)){skipped++;continue}
   try{
    let g;
    if(template&&best<=.10)g=reRoot(template,nextId,hit.point,hit.normal);
    else{
     const normal=unit(hit.normal),side=unit(cross(normal,[0,1,0]))||unit(cross(normal,[1,0,0]));
     if(!normal||!side)throw Error('Invalid scalp normal.');
     const tangent=unit(cross(side,normal)),t=unit(add(mul(normal,.65),mul(tangent,.75)));
     g=makeGuide(nextId,fallbackGroup,[hit.point,add(hit.point,mul(normal,.010)),add(hit.point,mul(t,.028))],normal,{...defaultStyle(),width:.018});
    }
    current.push(g);added.push(nextId);nextId++;
   }catch{skipped++}
  }
 }
 if(applyLength){
  current=current.map(g=>{
   if(!active(g))return g;
   const factor=lengthFactor(brush.sample(masks,g.points[0],'length'));
   if(Math.abs(factor-1)<1e-6)return g;
   try{const out=trimGrowGuide(g,factor);changed.push(g.id);return out}catch{skipped++;return g}
  });
 }
 return {guides:current,added,removed,changed,nextId,skipped};
}
