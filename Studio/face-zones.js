// Semantic controls expressed as measured response of the existing GNM basis.
// No vertex offsets are authored by this tool. Coefficient limits remain ±3.
import {FACE_POINTS} from './face-zones-data.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const term=(id,axis,weight=1)=>({id,axis,weight});
const gap=(a,b,axis=1)=>[term(a,axis),term(b,axis,-1)];
// Left/right refer to the character, not the viewing screen.
export const FACE_ZONES=[
 {key:'right-lid',opposite:-0.18,oppositeLabel:'open',label:'Right eyelid · close',anchor:[159,145],family:'right',terms:gap(145,159),limit:.010,radius:.014},
 {key:'left-lid',opposite:-0.18,oppositeLabel:'open',label:'Left eyelid · close',anchor:[386,374],family:'left',terms:gap(374,386),limit:.010,radius:.014},
 {key:'right-brow',opposite:-0.55,oppositeLabel:'lower',label:'Right brow · lift',anchor:[105,52,65],family:'right',terms:[term(105,1,.5),term(52,1,.25),term(65,1,.25)],limit:.009,radius:.020},
 {key:'left-brow',opposite:-0.55,oppositeLabel:'lower',label:'Left brow · lift',anchor:[334,282,295],family:'left',terms:[term(334,1,.5),term(282,1,.25),term(295,1,.25)],limit:.009,radius:.020},
 {key:'right-smile',opposite:-0.5,oppositeLabel:'lower',label:'Right mouth corner · lift',anchor:[61],family:'mouth',terms:[term(61,1)],limit:.009,radius:.016},
 {key:'left-smile',opposite:-0.5,oppositeLabel:'lower',label:'Left mouth corner · lift',anchor:[291],family:'mouth',terms:[term(291,1)],limit:.009,radius:.016},
 {key:'mouth',label:'Lower lip · mouth open',anchor:[14,17],family:'mouth',terms:gap(13,14),limit:.022,radius:.018},
 {key:'pucker',opposite:-0.2,oppositeLabel:'retract',label:'Upper lip · pucker',anchor:[0,13],family:'mouth',terms:[term(0,2,.5),term(13,2,.5)],limit:.009,radius:.014},
 {key:'right-cheek',opposite:-0.32,oppositeLabel:'lower',label:'Right cheek · lift',anchor:[1001],family:'mouth',terms:[term(1001,1)],limit:.006,radius:.018},
 {key:'left-cheek',opposite:-0.32,oppositeLabel:'lower',label:'Left cheek · lift',anchor:[1002],family:'mouth',terms:[term(1002,1)],limit:.006,radius:.018},
 {key:'nose',opposite:-0.22,oppositeLabel:'narrow',label:'Nose · flare',anchor:[98,327],family:'mouth',terms:gap(327,98,0),limit:.005,radius:.014}
];
export function zonePoint(zone,positions){
 const out=[0,0,0];for(const p of zone.anchors)for(let k=0;k<3;k++)for(let a=0;a<3;a++)out[a]+=positions[p.ids[k]*3+a]*p.w[k]/zone.anchors.length;return out;
}
export const zoneValue=(zone,values)=>zone.gradient.reduce((a,v,i)=>a+v*values[i],0)/zone.range;
// Existing fitted/preset values may lie outside the manual range. They are
// always a valid starting point, including with opposite directions disabled.
// A gesture may approach neutral but never push beyond that existing value
// unless the explicit conservative opposite range permits it.
export function faceZoneLimits(zone,current,opposite=false){
 const baseMin=opposite?zone.opposite||0:0;
 return {min:Math.min(baseMin,current),max:Math.max(1,current)};
}
export function applyZone(zone,source,target,{opposite=false}={}){
 const dest=Float32Array.from(source),current=zoneValue(zone,source),range=faceZoneLimits(zone,current,opposite),wanted=clamp(target,range.min,range.max)-current,d=zone.direction;let low=-Infinity,high=Infinity;
 for(let i=0;i<d.length;i++){if(!d[i])continue;const a=(-3-source[i])/d[i],b=(3-source[i])/d[i];low=Math.max(low,Math.min(a,b));high=Math.min(high,Math.max(a,b))}
 const t=clamp(wanted,low,high);for(let i=0;i<d.length;i++)dest[i]=clamp(source[i]+d[i]*t,-3,3);return dest;
}
// Map verified barycentric landmarks into the target topology and compute
// gradients from sparse/dense *actual* expression basis in neutral metres.
export function buildFaceZones({base,labels,delta,vertex=i=>i}){
 const points={};for(const [id,p] of Object.entries(FACE_POINTS)){const ids=p.ids.map(vertex);if(ids.some(i=>!Number.isInteger(i)||i<0||i*3+2>=base.length))throw Error('Missing GNM facial correspondence');points[id]={ids,w:p.w}}
 const sample=(p,axis,mode)=>p.ids.reduce((s,id,k)=>s+p.w[k]*(mode===null?base[id*3+axis]:delta(mode,id,axis)),0);
 const zones=[];
 for(const spec of FACE_ZONES){
  const gradient=labels.map((_,i)=>spec.terms.reduce((s,t)=>s+t.weight*sample(points[t.id],t.axis,i),0));
  const allowed=labels.map((l,i)=>spec.family==='mouth'?l.startsWith('lower_face_region'):l.startsWith(spec.family+'_eye_region'));
  const norm=gradient.reduce((s,g,i)=>s+(allowed[i]?g*g:0),0);if(norm<1e-10)continue;
  let response=gradient.map((g,i)=>allowed[i]?g:0);
  // Keep the other controls in this region as stationary as the loaded
  // PCA basis permits, by projecting away their measured directions.
  const ortho=[];for(const other of FACE_ZONES){if(other===spec||other.family!==spec.family)continue;const side=spec.key.split('-')[0];if((spec.key.endsWith('-smile')||spec.key.endsWith('-cheek'))&&other.key.startsWith(side+'-')&&(other.key.endsWith('-smile')||other.key.endsWith('-cheek')))continue;let v=labels.map((_,i)=>allowed[i]?other.terms.reduce((s,t)=>s+t.weight*sample(points[t.id],t.axis,i),0):0);for(const q of ortho){const d=q.reduce((s,x,i)=>s+x*v[i],0);v=v.map((x,i)=>x-d*q[i])}const n=Math.hypot(...v);if(n>1e-7)ortho.push(v.map(x=>x/n))}
  let projected=response.slice();for(const q of ortho){const d=q.reduce((s,x,i)=>s+x*projected[i],0);projected=projected.map((x,i)=>x-d*q[i])}
  const isolated=gradient.reduce((s,g,i)=>s+g*projected[i],0);
  // Some PCA regions cannot fully isolate every feature. Prefer a visibly
  // responsive control over an almost zero constrained direction.
  const raw=isolated>norm*.0001?projected.map(v=>v/isolated):response.map(v=>v/norm);
  let limit=spec.limit;if(spec.key.endsWith('-lid')){const aperture=-spec.terms.reduce((s,t)=>s+t.weight*sample(points[t.id],t.axis,null),0);if(aperture>0)limit=Math.min(limit,aperture*.90)}
  // Limit the neutral endpoint to 2.4 so combined photo/manual edits have headroom.
  const range=Math.min(limit,2.4/Math.max(...raw.map(Math.abs)));
  if(range<.00045)continue;
  zones.push({...spec,anchors:spec.anchor.map(id=>points[id]),gradient,range,direction:raw.map(d=>d*range)});
 }
 return zones;
}
export function bodyFaceZones(s){
 const sparse=s.exSparse.map(b=>{const map=new Map();for(let i=0;i<b.count;i++)map.set(b.indices[i],i*3);return {map,deltas:b.deltas}});
 const zones=buildFaceZones({base:s.templateVertices,labels:s.raw.expressionLabels,delta:(k,i,a)=>{const n=sparse[k].map.get(i);return n===undefined?0:sparse[k].deltas[n+a]}});
 for(const z of zones)z.field=()=>{const out=new Float32Array(s.templateVertices.length);z.direction.forEach((f,k)=>{if(!f)return;const b=s.exSparse[k];for(let j=0;j<b.count;j++)for(let a=0;a<3;a++)out[b.indices[j]*3+a]+=f*b.deltas[j*3+a]});return out};return zones;
}
export function headFaceZones(m,headMap,exIds){
 const inverse=new Int32Array(37105).fill(-1);headMap.forEach((b,i)=>inverse[b]=i);
 const zones=buildFaceZones({base:m.base,labels:exIds.map(i=>i<100?'left_eye_region':i<200?'right_eye_region':'lower_face_region'),vertex:i=>inverse[i],delta:(k,i,a)=>m.expression[k*m.base.length+i*3+a]});
 for(const z of zones)z.field=()=>{const out=new Float32Array(m.base.length);z.direction.forEach((f,k)=>{if(!f)return;const o=k*out.length;for(let i=0;i<out.length;i++)out[i]+=f*m.expression[o+i]});return out};return zones;
}
