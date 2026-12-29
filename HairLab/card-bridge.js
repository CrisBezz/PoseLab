// H16: bridge between two editable card guides on the actual reference scalp.
// Existing H1 ribbon, UV and project formats remain authoritative.
import {MAX_GUIDES,GROUPS,ribbon,validateGuide,makeGuide,mirrorGuide,reRoot} from './cards.js?v=H19.0';
import {tileFor} from './appearance.js?v=H4.0';

const minRootSpacing=.00065, maxRootSpan=.15, maxRootShift=.045;
const lerp=(a,b,t)=>a+(b-a)*t,mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),scale=(a,k)=>a.map(x=>x*k);
const len=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=len(a);if(l<=1e-10||!Number.isFinite(l))throw Error('Bridge root normals do not align.');return scale(a,1/l)};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const triple=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const pathLength=pts=>pts.reduce((n,p,i)=>n+(i?len(sub(p,pts[i-1])):0),0);

function optionsFor(input={},surface,count,source=[]){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid bridge settings.');
 const {nextId,clearance=.002,existingGuides=[],projectRoot}=input;
 if(!integer(nextId,1,Number.MAX_SAFE_INTEGER-count)||!Number.isFinite(clearance)||clearance<.0005||clearance>.008||
  !Array.isArray(existingGuides)||existingGuides.length>MAX_GUIDES||projectRoot!==undefined&&typeof projectRoot!=='function'||
  (!projectRoot&&(!surface||typeof surface.closest!=='function')))throw Error('Choose a valid reference scalp and new guide identities.');
 if(new Set(existingGuides.map(g=>g?.id)).size!==existingGuides.length)throw Error('Duplicate existing guide IDs.');
 const known=new Map();
 for(const raw of [...existingGuides,...source]){
  const g=validateGuide(raw),old=known.get(g.id);
  if(old&&JSON.stringify(old)!==JSON.stringify(g))throw Error('Conflicting guide identities.');
  known.set(g.id,g);
 }
 if(known.size+count>MAX_GUIDES)throw Error(MAX_GUIDES+' card limit reached. Reduce bridge count.');
 for(let i=0;i<count;i++)if(known.has(nextId+i))throw Error('Bridge guide IDs overlap existing cards.');
 return {nextId,clearance,rootFn:projectRoot,known:[...known.values()],surface};
}
function confirmSource(g,surface){
 if(!surface||typeof surface.closest!=='function')return;
 const h=surface.closest(g.points[0]);
 if(!Number.isFinite(h.distance)||h.distance>.02||h.signedDistance<-.004||dot(unit(h.normal),g.normal)<.1)throw Error('Select guides rooted on this reference scalp.');
}
function project(p,n,o){
 const found=o.rootFn?o.rootFn(p.slice(),n.slice()):null;
 let point,normal;
 if(o.rootFn){
  if(!found||!triple(found.point)||!triple(found.normal))throw Error('No intermediate scalp root. Choose closer guide roots.');
  point=found.point.slice();normal=unit(found.normal);
 }else{
  const h=o.surface.closest(p);
  if(!h||!triple(h.point)||!triple(h.normal)||!Number.isFinite(h.distance))throw Error('No intermediate scalp root.');
  normal=unit(h.normal);point=add(h.point,scale(normal,o.clearance));
 }
 if(len(sub(point,p))>maxRootShift||dot(normal,n)<.25)throw Error('Bridge would cross an incompatible scalp region. Choose neighboring cards.');
 // Independent check of the final offset location, when the nearest-triangle
 // surface is supplied. The root should remain in its local exterior shell.
 if(o.surface&&typeof o.surface.closest==='function'){
  const h=o.surface.closest(point);
  if(!Number.isFinite(h.distance)||h.distance>.012||h.signedDistance<-.00015||dot(unit(h.normal),normal)<.15)throw Error('Projected bridge root is not on the compatible scalp.');
 }
 return {point,normal};
}
function checkSpacing(point,others){
 for(const g of others)if(len(sub(point,g.points[0]))<minRootSpacing)throw Error('Bridge roots overlap. Choose fewer cards or a wider gap.');
}
// Reuse the exact H1 card centreline samples rather than an independent spline.
// Reroot rotates each source into the new local scalp frame before blending.
function sampled(g,n){
 const r=ribbon({...g,segments:n}),res=[];
 for(let i=0;i<=n;i++){
  if(i===0)res.push(g.points[0].slice());
  else if(i===n)res.push(g.points.at(-1).slice());
  else res.push(Array.from(r.positions.subarray(i*9+3,i*9+6)));
 }
 return res;
}
function ensureCard(g){
 const r=ribbon(g);
 if(!r.positions.every(Number.isFinite)||!r.uvs.every(v=>v>=0&&v<=1)||r.quads.length!==g.segments*8)throw Error('Bridge did not produce a finite editable card.');
 // Refuse collapsed faces, not merely invalid guide control-point positions.
 for(let k=0;k<r.triangles.length;k+=3){
  const p=[0,1,2].map(i=>Array.from(r.positions.subarray(r.triangles[k+i]*3,r.triangles[k+i]*3+3)));
  if(len(cross(sub(p[1],p[0]),sub(p[2],p[0])))<1e-12)throw Error('Bridge would collapse between opposite guide paths. Choose neighboring cards.');
 }
 return g;
}
/**
 * Fill a neighboring root gap with n new editable guides. No existing source
 * object changes. Options nextId (required), count 1..24, group, segments,
 * existingGuides (for the guide cap/root spacing), clearance in metres.
 * Supply the H11 createHairSurface result or projectRoot(point,normal)
 * callback returning an already-offset real scalp point and normal.
 */
export function bridgeGuides(a,b,input={},surface=null){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid bridge settings.');
 a=validateGuide(a);b=validateGuide(b);
 if(a.id===b.id)throw Error('Select two different cards to bridge.');
 const {count=3,group=a.group,segments=Math.max(a.segments,b.segments)}=input;
 if(!integer(count,1,24)||!integer(segments,3,40)||!GROUPS.includes(group))throw Error('Invalid bridge count, group or resolution.');
 const o=optionsFor(input,surface,count,[a,b]),span=len(sub(a.points[0],b.points[0]));
 if(span>maxRootSpan||span<minRootSpacing*(count+1)||dot(a.normal,b.normal)<.1)throw Error('Choose nearby non-overlapping scalp roots for the bridge.');
 confirmSource(a,surface);confirmSource(b,surface);
 const n=clamp(Math.max(a.points.length-1,b.points.length-1,Math.ceil(segments*.8),6),6,32),out=[];
 for(let i=0;i<count;i++){
  const t=(i+1)/(count+1),approx=mix(a.points[0],b.points[0],t),desired=unit(mix(a.normal,b.normal,t)),root=project(approx,desired,o),id=o.nextId+i;
  checkSpacing(root.point,[...o.known,...out]);
  const aa=sampled(reRoot(a,id,root.point,root.normal),n),bb=sampled(reRoot(b,id,root.point,root.normal),n);
  const points=aa.map((p,j)=>j?mix(p,bb[j],t):root.point.slice());
  const expected=lerp(pathLength(aa),pathLength(bb),t),actual=pathLength(points);
  if(actual<Math.max(.002,expected*.38)||points.some((p,j)=>j&&len(sub(p,points[j-1]))<.00001))throw Error('Bridge would collapse between opposing guide directions.');
  const chosen=t<=.5?a:b;
  out.push(ensureCard(makeGuide(id,group,points,root.normal,{
   width:lerp(a.width,b.width,t),taper:lerp(a.taper,b.taper,t),
   twist:lerp(a.twist,b.twist,t),arch:lerp(a.arch,b.arch,t),
   segments,tile:tileFor(chosen)
  })));
 }
 return out;
}
/**
 * Optional mirror of a newly interpolated bundle on a head aligned to X
 * symmetry. Existing rooted geometry remains unmodified. Asymmetric heads
 * use actual nearest projection of each mirrored root, not assumed exact
 * geometric symmetry. Refuse a centerline overlap or incompatible root.
 */
export function mirrorBridgeGuides(guides,input={},surface=null){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid mirror settings.');
 if(!Array.isArray(guides)||guides.length<1||guides.length>24||new Set(guides.map(g=>g?.id)).size!==guides.length)throw Error('Choose a unique bridge bundle to mirror.');
 const {center=0,group}=input;if(!Number.isFinite(center)||Math.abs(center)>10||group!==undefined&&!GROUPS.includes(group))throw Error('Invalid mirror settings.');
 const originals=guides.map(validateGuide),o=optionsFor(input,surface,originals.length,originals),out=[];
 for(let i=0;i<originals.length;i++){
  const source=originals[i],id=o.nextId+i;
  confirmSource(source,surface);
  if(Math.abs(source.points[0][0]-center)<minRootSpacing)throw Error('Cannot mirror a bridge directly on the centreline.');
  const m=mirrorGuide(source,id,center),root=project(m.points[0],m.normal,o);
  checkSpacing(root.point,[...o.known,...out]);
  // Keep source atlas selection. An explicit tile is required when the
  // original used deterministic Auto, since mirror receives a different ID.
  out.push(ensureCard(validateGuide({...reRoot(m,id,root.point,root.normal),group:group??source.group,tile:tileFor(source)})));
 }
 return out;
}
