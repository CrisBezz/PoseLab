// Original local static grooming operations. No dynamics or scalp collision
// simulation. All operations work on the authoritative editable guide spine.
import * as T from '../Studio/vendor/three.module.js';
import {MAX_POINTS,validateGuide} from '../Studio/hair-cards.js?v=H19.0';
const V=p=>new T.Vector3(...p),A=v=>v.toArray();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=v=>{const t=clamp(v,0,1);return t*t*(3-2*t)};
const axis=[1,0,0],finite=p=>p?.length===3&&Array.from(p).every(Number.isFinite);
const length=g=>g.points.reduce((l,p,i)=>i?l+V(p).distanceTo(V(g.points[i-1])):0,0);
const rnd=(id,seed,salt=0)=>{let n=Math.imul(id+27961,0x9e3779b1)^Math.imul(seed+salt+811,0x85ebca77);n=Math.imul(n^(n>>>16),0x21f0aaad);n=Math.imul(n^(n>>>15),0x735a2d97);return ((n^(n>>>15))>>>0)/4294967296};
const eligible=(g,group,hidden)=>!hidden.includes(g.group)&&(!group||g.group===group);
const finiteNumber=(n,d,a,b)=>typeof n==='number'&&Number.isFinite(n)?clamp(n,a,b):d;
function getWeight(weights,id){if(weights==null)return 1;return finiteNumber(weights instanceof Map?weights.get(id):weights[id],0,0,1)}
function pointSegment2D(p,a,b){
 if(!a||!b||a.length<2||b.length<2||![...a,...b].every(Number.isFinite))return Infinity;
 const dx=b[0]-a[0],dy=b[1]-a[1],d2=dx*dx+dy*dy;
 const t=d2<1e-12?0:clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d2,0,1);
 return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)
}
/** Screen-space falloff for brush selection against visible guide spines. */
export function screenGuideWeights(guides,{project,point,radius=32,group=null,hidden=[]}={}){
 if(!Array.isArray(guides)||typeof project!=='function'||!point||point.length!==2||!point.every(Number.isFinite)||!Number.isFinite(radius)||radius<=0)throw Error('Invalid local groom brush.');
 const selected=new Map();
 for(const g of guides){
  if(!eligible(g,group,hidden))continue;
  const pp=g.points.map(project);let d=Infinity;
  for(let i=1;i<pp.length;i++)d=Math.min(d,pointSegment2D(point,pp[i-1],pp[i]));
  if(d<radius)selected.set(g.id,sm(1-d/radius));
 }
 return selected;
}
function curve(g){return new T.CatmullRomCurve3(g.points.map(V),false,'centripetal')}
function pathParams(g){
 const d=[0];for(let i=1;i<g.points.length;i++)d.push(d[i-1]+V(g.points[i]).distanceTo(V(g.points[i-1])));
 const l=d.at(-1);return {length:l,u:d.map(v=>v/l)}
}
function maxDelta(delta,m){const d=delta.length();if(d>m&&d>0)delta.multiplyScalar(m/d);return delta}
function guardRoot(g,points){
 // Preserve the outward first-segment emergence if the pre-groom guide
 // originally emerged outward; this is only a root-plane safeguard.
 const root=V(g.points[0]),n=V(g.normal).normalize(),rest=V(g.points[1]).sub(root).dot(n),first=points[1].clone().sub(root).dot(n);
 if(rest>=0&&first<0)points[1].addScaledVector(n,-first);
}
function checkGeometry(g,out){
 const valid=validateGuide(out),baseLength=length(g),actualLength=length(valid);
 if(actualLength<baseLength*.62||actualLength>baseLength*1.5)throw Error('Excess local guide deformation.');
 if(!valid.points.every(finite))throw Error('Invalid local groom point.');
 return {...g,...valid};
}
function chooseReference(g,source,selected){
 if(selected)return selected;
 let best=null,dist=Infinity;
 for(const candidate of source){
  if(candidate.id===g.id)continue;const d=V(g.points[0]).distanceToSquared(V(candidate.points[0]));
  // Prefer the nearest equivalent directional neighbour to avoid cross-
  // scalp pull. Tie-break by id for deterministic local clusters.
  const aligned=V(candidate.normal).dot(V(g.normal)),cost=d*(1+Math.max(0,1-aligned)*2);
  if(cost<dist||(cost===dist&&best&&candidate.id<best.id)){dist=cost;best=candidate}
 }
 return best;
}
function clumpGuide(g,target,amount){
 const c=curve(target),{length:L,u}=pathParams(g);
 const root=V(g.points[0]);
 // Refuse long-distance clumping beyond a reasonable guide length. The
 // explicit reference may be on the other side of the scalp.
 if(root.distanceTo(V(target.points[0]))>Math.max(.085,L*.95))return null;
 const points=g.points.map((p,i)=>{
  if(!i)return root.clone();
  const t=u[i],base=V(p),dest=c.getPointAt(t),d=dest.sub(base);
  const offset=maxDelta(d,Math.min(.05,L*.46));
  return base.addScaledVector(offset,.90*amount*sm(t));
 });
 guardRoot(g,points);
 return {...g,points:points.map(A)};
}
function frizzGuide(g,amount,{frequency,frizzAmplitude,seed}){
 const c=curve(g),L=c.getLength();
 if(!Number.isFinite(L)||L<1e-5)return null;
 // Bounded true arc sampling, not display-only random noise. Limit slope
 // so short guides don't turn into tightly doubled-up unstable ribbons.
 const amplitude=Math.min(frizzAmplitude,L/(2*Math.PI*frequency)*.75)*amount;
 if(amplitude<1e-7)return null;
 const count=Math.min(MAX_POINTS,Math.max(g.points.length,frequency*8+1,9));
 const phase=rnd(g.id,seed,23)*Math.PI*2,phase2=rnd(g.id,seed,53)*Math.PI*2;
 let normal=V(g.normal).normalize(),side=null,prev=null;const points=[];
 for(let i=0;i<count;i++){
  const u=i/(count-1),p=i?c.getPointAt(u):V(g.points[0]),t=c.getTangentAt(u).normalize();
  if(!side){
   side=new T.Vector3().crossVectors(t,normal);
   if(side.lengthSq()<1e-9)side.crossVectors(t,Math.abs(t.x)<.8?new T.Vector3(1,0,0):new T.Vector3(0,0,1));
   side.normalize();
  }else{
   side.applyQuaternion(new T.Quaternion().setFromUnitVectors(prev,t));side.addScaledVector(t,-side.dot(t)).normalize();
  }
  prev=t.clone();const up=new T.Vector3().crossVectors(t,side).normalize();
  const fade=sm(u/.27)*(.72+.28*Math.sin(Math.PI*u));
  p.addScaledVector(side,amplitude*fade*Math.sin(u*frequency*2*Math.PI+phase));
  p.addScaledVector(up,amplitude*.56*fade*Math.sin(u*(frequency*.83+1)*2*Math.PI+phase2));
  points.push(p);
 }
 points[0]=V(g.points[0]);guardRoot(g,points);return {...g,points:points.map(A)};
}
function partGuide(g,amount,{partPoint,partNormal,partWidth,spread}){
 const root=V(g.points[0]),planeNormal=V(partNormal).normalize(),normal=V(g.normal).normalize();
 const signed=root.clone().sub(V(partPoint)).dot(planeNormal),dist=Math.abs(signed);
 if(dist>=partWidth)return null;
 const dir=planeNormal.clone().addScaledVector(normal,-planeNormal.dot(normal));
 if(dir.lengthSq()<1e-8)return null;dir.normalize();
 const sign=signed<0?-1:signed>0?1:g.id%2?1:-1;
 dir.multiplyScalar(sign);
 const {length:L,u}=pathParams(g),falloff=sm(1-dist/partWidth);
 const move=Math.min(spread,L*.45)*amount*falloff;
 const points=g.points.map((p,i)=>i?V(p).addScaledVector(dir,move*sm(u[i]/.65)):root.clone());
 guardRoot(g,points);return {...g,points:points.map(A)};
}
function equalPoints(a,b){return a.length===b.length&&a.every((p,i)=>p.every((v,k)=>Object.is(v,b[i][k])||v===b[i][k]))}
/**
 * Evaluate from the original guides. The caller owns fixed rest snapshot,
 * preview/cancel and Apply transaction. Untouched guides are the very same
 * objects (not revalidated/re-normalised), all ids and roots remain exact.
 */
export function applyLocalGroom(guides,{kind='clump',strength=.5,weights=null,group=null,hidden=[],referenceId=null,partPoint=[0,0,0],partNormal=axis,partWidth=.035,spread=.03,frizzAmplitude=.004,frequency=4,seed=1}={}){
 if(!Array.isArray(guides)||!['clump','frizz','part'].includes(kind))throw Error('Unknown local groom operation.');
 strength=finiteNumber(strength,.5,0,1);frequency=Math.round(finiteNumber(frequency,4,1,8));
 frizzAmplitude=finiteNumber(frizzAmplitude,.004,0,.012);seed=Number.isInteger(seed)?seed:1;
 partWidth=finiteNumber(partWidth,.035,.003,.12);spread=finiteNumber(spread,.03,0,.065);
 if(!finite(partPoint)||!finite(partNormal)||V(partNormal).lengthSq()<1e-8)throw Error('Invalid hair parting plane.');
 const changed=[],skipped=[];if(strength===0)return {guides:guides.slice(),changed,skipped};
 const source=guides.filter(g=>eligible(g,group,hidden)),reference=referenceId==null?null:guides.find(g=>g.id===referenceId&&!hidden.includes(g.group));
 if(kind==='clump'&&referenceId!=null&&!reference)throw Error('Select a visible clump reference guide.');
 const output=guides.map(g=>{
  if(!eligible(g,group,hidden)||kind==='clump'&&reference&&g.id===reference.id)return g;
  const weight=getWeight(weights,g.id);if(!weight)return g;
  const target=kind==='clump'?chooseReference(g,source,reference):null;
  if(kind==='clump'&&!target)return g;
  for(let i=0;i<6;i++){
   const amount=strength*weight*Math.pow(.5,i);
   try{
    const candidate=kind==='clump'?clumpGuide(g,target,amount):kind==='frizz'?frizzGuide(g,amount,{frequency,frizzAmplitude,seed}):partGuide(g,amount,{partPoint,partNormal,partWidth,spread});
    if(!candidate)return g;
    const out=checkGeometry(g,candidate);
    if(equalPoints(g.points,out.points))return g;
    // Explicitly preserve guide identity/root/metadata at exact endpoints.
    out.points[0]=g.points[0].slice();changed.push(g.id);return out;
   }catch{if(i===5)skipped.push(g.id)}
  }
  return g;
 });
 return {guides:output,changed,skipped};
}
