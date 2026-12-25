// Weight edits use the actual 88-joint GNM deformation influences. Keep the
// existing eight normalized slots; selected control's twist distribution
// is retained, or use its non-twist owner when adding to an untouched vertex.
import {OWN_K} from './own-rig.js';
import {mirrorDabGroups} from './own-weight-mirror.js?v=P9.3';
export const EDIT_WEIGHT_LIMIT=150000,STROKE_LIMIT=25000;
const clamp=x=>Math.max(0,Math.min(1,x));
export function controlWeight(b,map,i,control){let sum=0;for(let k=0;k<OWN_K;k++)if(map[b.joints[i*OWN_K+k]]===control)sum+=b.weights[i*OWN_K+k];return clamp(sum)}
function owner(map,twist,c){let first=-1;for(let d=0;d<map.length;d++)if(map[d]===c){if(first<0)first=d;if(twist[d]===-1)return d}return first}
export function setControlWeight(b,map,twist,parents,i,c,value){
 if(!Number.isInteger(c)||c<0||c>=parents.length||!Number.isInteger(i)||i<0||i>=b.weights.length/OWN_K||!Number.isFinite(value))return false;
 const o=i*OWN_K,want=clamp(value),old=controlWeight(b,map,i,c);if(Math.abs(want-old)<1e-6)return false;
 const accum=new Map();for(let k=0;k<OWN_K;k++){const w=b.weights[o+k],j=b.joints[o+k];if(w>1e-9)accum.set(j,(accum.get(j)||0)+w)}
 const sort=(a,b)=>b[1]-a[1]||a[0]-b[0];let chosen=[...accum].filter(([d])=>map[d]===c).sort(sort),other=[...accum].filter(([d])=>map[d]!==c).sort(sort);
 if(want>0&&!chosen.length){const d=owner(map,twist,c);if(d<0)return false;chosen=[[d,1]]}
 if(want<1&&!other.length){const d=owner(map,twist,parents[c]);if(d<0)return false;other=[[d,1]]}
 // Reserve a slot for both nonzero groups. Trim smallest influences only,
 // then renormalize each group's distribution to its exact requested total.
 chosen=want>0?chosen.slice(0,want<1?OWN_K-1:OWN_K):[];
 other=want<1?other.slice(0,OWN_K-chosen.length):[];
 const scale=(a,total)=>{const sum=a.reduce((s,x)=>s+x[1],0);return a.map(([d,w])=>[d,w/sum*total])};
 const next=[...scale(chosen,want),...scale(other,1-want)].sort(sort);
 for(let k=0;k<OWN_K;k++){b.joints[o+k]=next[k]?.[0]??0;b.weights[o+k]=next[k]?.[1]??0}
 return true;
}
export function weightAdjacency(mesh){
 const n=mesh.positions.length/3;if(n>EDIT_WEIGHT_LIMIT)throw Error('Weight painting supports up to 150,000 imported vertices.');
 // True polygon edges, deduplicated; disconnected pieces cannot be painted
 // accidentally through one another. Original source indices never change.
 const adj=Array.from({length:n},()=>new Set());
 for(let f=0;f<mesh.faceOffsets.length-1;f++)for(let k=mesh.faceOffsets[f];k<mesh.faceOffsets[f+1];k++){
  const a=mesh.faceIndices[k],b=mesh.faceIndices[k+1===mesh.faceOffsets[f+1]?mesh.faceOffsets[f]:k+1];if(a!==b){adj[a].add(b);adj[b].add(a)}
 }
 return adj.map(s=>Uint32Array.from(s));
}
const dist=(v,a,b)=>Math.hypot(v[a*3]-v[b*3],v[a*3+1]-v[b*3+1],v[a*3+2]-v[b*3+2]);
// Bounded geodesic expansion from the first hit triangle, with smooth falloff.
export function brushVertices(v,adj,seeds,point,radius){
 const heap=[],best=new Map(),out=[];
 function push(i,d){if(d>=radius||d>=(best.get(i)??Infinity))return;best.set(i,d);let k=heap.length;heap.push([i,d]);while(k>0){let p=(k-1)>>1;if(heap[p][1]<=d)break;heap[k]=heap[p];k=p}heap[k]=[i,d]}
 function pop(){const root=heap[0],last=heap.pop();if(heap.length){let k=0;while(k*2+1<heap.length){let c=k*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(last[1]<=heap[c][1])break;heap[k]=heap[c];k=c}heap[k]=last}return root}
 for(const i of seeds)push(i,Math.hypot(v[i*3]-point[0],v[i*3+1]-point[1],v[i*3+2]-point[2]));
 while(heap.length&&out.length<STROKE_LIMIT){const [i,d]=pop();if(d!==best.get(i))continue;const t=clamp(1-d/radius);out.push([i,t*t*(3-2*t)]);for(const j of adj[i])push(j,d+dist(v,i,j))}
 return out;
}
export function makeStroke(){return new Map()}
export function paintDab(b,solver,adj,vertices,c,mode,strength,stroke,mirror=null,other=c){
 const map=solver.rigCtrlIdx,twist=solver.rigTwistDrv,parents=solver.jointParents;
 // Read all smoothing targets before writing either side, avoiding order
 // bias. Preserve each side's existing individual distribution.
 const targets=mirrorDabGroups(vertices,c,other,mirror).map(group=>group.map(([i,control,f])=>{
  const w=controlWeight(b,map,i,control),a=clamp(strength*f);let target=mode==='add'?1:0;
  if(mode==='smooth'){const ns=adj[i];target=ns.length?ns.reduce((s,j)=>s+controlWeight(b,map,j,control),0)/ns.length:w}
  return [i,control,w+(target-w)*a]}));
 let changed=0;
 for(const group of targets){
  // Keep pair atomic when reaching the bounded stroke row budget.
  if(stroke.size+group.filter(([i])=>!stroke.has(i)).length>STROKE_LIMIT)continue;
  for(const [i,control,target] of group){
   const o=i*OWN_K,prior=stroke.has(i)?null:{j:b.joints.slice(o,o+OWN_K),w:b.weights.slice(o,o+OWN_K)};
   if(setControlWeight(b,map,twist,parents,i,control,target)){if(prior)stroke.set(i,prior);changed++}
  }
 }return changed;
}
export function finishStroke(b,stroke){
 if(!stroke.size)return null;
 const ids=Uint32Array.from(stroke.keys()),n=ids.length*OWN_K,bj=new Uint8Array(n),bw=new Float32Array(n),aj=new Uint8Array(n),aw=new Float32Array(n);
 for(let k=0;k<ids.length;k++){const i=ids[k],o=i*OWN_K,p=stroke.get(i);bj.set(p.j,k*OWN_K);bw.set(p.w,k*OWN_K);aj.set(b.joints.subarray(o,o+OWN_K),k*OWN_K);aw.set(b.weights.subarray(o,o+OWN_K),k*OWN_K)}
 return {kind:'weights',ids,bj,bw,aj,aw,bytes:ids.byteLength+bj.byteLength+bw.byteLength+aj.byteLength+aw.byteLength};
}
export function applyWeightPatch(b,p,after){const js=after?p.aj:p.bj,ws=after?p.aw:p.bw;for(let k=0;k<p.ids.length;k++){const o=p.ids[k]*OWN_K;b.joints.set(js.subarray(k*OWN_K,(k+1)*OWN_K),o);b.weights.set(ws.subarray(k*OWN_K,(k+1)*OWN_K),o)}}
