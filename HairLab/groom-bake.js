// Original HairLab groom-to-card / sculptable lock bake.
// One representative card or closed tube per guide, derived from the actual
// generated strand cloud rather than the unmodified input card. Units metres.
import * as T from '../Studio/vendor/three.module.js';
import {GROUPS,MAX_GUIDES,validateGuide} from './cards.js?v=H19.0';
const V=p=>new T.Vector3(...p),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const option=(n,a,b,label)=>{if(typeof n!=='number'||!Number.isFinite(n)||n<a||n>b)throw Error('Invalid '+label+'.');return n};
const integer=(n,a,b,label)=>{if(!Number.isInteger(n))throw Error('Invalid '+label+'.');return option(n,a,b,label)};
const lerp=(a,b,u)=>a+(b-a)*u;
function validateInput(guides,strands){
 if(!Array.isArray(guides)||guides.length>MAX_GUIDES||!Array.isArray(strands)||strands.length>4096)throw Error('Invalid groom bake source.');
 const source=guides.map(validateGuide),byId=new Map(source.map(g=>[g.id,[]]));
 if(byId.size!==source.length)throw Error('Duplicate guide identity.');
 for(const s of strands){
  if(!s||!byId.has(s.guideId)||!Array.isArray(s.points)||s.points.length<2||s.points.length>128||!s.points.every(p=>Array.isArray(p)&&p.length===3&&p.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=10)))throw Error('Invalid generated strand.');
  const p=s.points.map(V),dist=[0];for(let j=1;j<p.length;j++)dist.push(dist[j-1]+p[j].distanceTo(p[j-1]));
  if(dist.at(-1)>1e-5)byId.get(s.guideId).push({p,dist,length:dist.at(-1),flyaway:!!s.flyaway});
 }
 return {source,byId};
}
function at(s,u){
 const t=u*s.length,dist=s.dist,p=s.p;
 if(u<=0)return p[0].clone();if(u>=1)return p.at(-1).clone();
 let lo=0,hi=p.length-1;while(hi-lo>1){let m=(hi+lo)>>1;if(dist[m]<=t)lo=m;else hi=m}
 return p[lo].clone().lerp(p[hi],dist[hi]>dist[lo]?(t-dist[lo])/(dist[hi]-dist[lo]):0);
}
function quantile(values,q){if(!values.length)return 0;values.sort((a,b)=>a-b);const i=(values.length-1)*q,r=Math.floor(i);return lerp(values[r],values[Math.min(values.length-1,r+1)],i-r)}
function resample(g,bundle,count){
 // Stray hairs deliberately do not balloon the representative card/lock.
 // If all are flyaways, their mean is still a usable fallback.
 let core=bundle.filter(s=>!s.flyaway);if(!core.length)core=bundle;
 const curve=new T.CatmullRomCurve3(g.points.map(V),false,'centripetal');
 const sections=Array.from({length:count+1},(_,i)=>core.map(s=>at(s,i/count)));
 const centers=sections.map((sec,i)=>i===0?V(g.points[0]):sec.length?sec.reduce((p,x)=>p.add(x),new T.Vector3()).multiplyScalar(1/sec.length):curve.getPointAt(i/count));
 // A near-degenerate average (e.g. oppositely bent hair) should not produce a
 // collapsed spline. Fall back to the original guide for that local section.
 for(let i=1;i<centers.length;i++)if(centers[i].distanceTo(centers[i-1])<1e-5)centers[i]=curve.getPointAt(i/count);
 return {centers,sections,coreCount:core.length};
}
function frames(centers,normal){
 let side=null,prev=null;
 return centers.map((p,i)=>{
  const d=centers[Math.min(centers.length-1,i+1)].clone().sub(centers[Math.max(0,i-1)]);
  if(d.lengthSq()<1e-12){if(i)d.copy(p).sub(centers[i-1]);if(d.lengthSq()<1e-12&&i+1<centers.length)d.copy(centers[i+1]).sub(p)}
  if(d.lengthSq()<1e-12)throw Error('Groom centreline is too short to bake.');
  const t=d.normalize();
  if(!side){side=t.clone().cross(V(normal));if(side.lengthSq()<1e-10)side.crossVectors(t,Math.abs(t.x)<.8?new T.Vector3(1,0,0):new T.Vector3(0,0,1));side.normalize()}
  else{side.applyQuaternion(new T.Quaternion().setFromUnitVectors(prev,t));side.addScaledVector(t,-side.dot(t)).normalize()}
  prev=t.clone();return {t,side:side.clone(),binormal:t.clone().cross(side).normalize()}
 });
}
function envelopes(g,cloud,frame){
 return cloud.sections.map((sec,i)=>{
  const u=i/(cloud.centers.length-1),fallback=g.width*(1-(1-g.taper)*u)/2;
  if(cloud.coreCount<2)return fallback;
  // Quantile-based cross-sectional radius; reject extreme tail outliers
  // while staying responsive to density, clumping, width & curl changes.
  const {t}=frame[i],p=cloud.centers[i],r=sec.map(v=>{const d=v.clone().sub(p);return d.addScaledVector(t,-d.dot(t)).length()});
  return clamp(quantile(r,.90)*1.12,Math.max(.00035,.12*fallback),.06);
 });
}
export function bakeCards(guides,strands,{widthScale=1}={}){
 option(widthScale,.25,3,'baked width scale');
 const {source,byId}=validateInput(guides,strands);
 return source.map(g=>{
  const bundle=byId.get(g.id);if(!bundle.length)return g;
  const count=Math.min(16,Math.max(6,Math.ceil(g.segments*.75))),cloud=resample(g,bundle,count);
  let frame;try{frame=frames(cloud.centers,g.normal)}catch{return g}
  const radii=envelopes(g,cloud,frame),rootRadius=Math.max(radii[0],quantile(radii.slice(0,Math.max(2,Math.floor(count*.5))),.75)),endRadius=quantile(radii.slice(-Math.max(2,Math.floor(count*.25))),.5);
  const width=clamp(2*rootRadius*widthScale,.004,.12),taper=clamp((2*endRadius*widthScale)/width,.04,1);
  // The existing validated card representation stores a root width plus taper,
  // so a variable-width strand cloud is approximated by one tapered ribbon.
  // Choose only distinct control points; retain source root bit-for-bit.
  const points=[g.points[0].slice()];for(const p of cloud.centers.slice(1))if(p.distanceTo(V(points.at(-1)))>=1e-5)points.push(p.toArray());
  if(points.length<2)return g;
  return validateGuide({...g,width,taper,points,segments:clamp(Math.max(g.segments,count),3,40)});
 });
}
export function bakeLocks(guides,strands,{sides=8,segments=12,widthScale=1,hidden=[]}={}){
 integer(sides,6,16,'lock sides');if(sides%2)throw Error('Use an even number of lock sides for closed quad caps.');
 integer(segments,4,40,'lock segments');option(widthScale,.25,3,'baked width scale');
 if(!Array.isArray(hidden)||hidden.some(n=>!GROUPS.includes(n)))throw Error('Invalid hidden groups.');
 const {source,byId}=validateInput(guides,strands);
 const names=GROUPS.filter(name=>!hidden.includes(name)&&source.some(g=>g.group===name));
 if(!names.length)throw Error('Show at least one hair guide to bake locks.');
 const p=[],uv=[],f=[],fuv=[],off=[0],groups=[],tris=[];
 function q(face,tex,group){f.push(...face);fuv.push(...tex);off.push(f.length);groups.push(group);tris.push(face[0],face[1],face[2],face[0],face[2],face[3])}
 for(const name of names)for(const g of source.filter(g=>g.group===name)){
  const cloud=resample(g,byId.get(g.id),segments),pts=cloud.centers,frame=frames(pts,g.normal),rg=envelopes(g,cloud,frame),vi=p.length/3,ti=uv.length/2,group=names.indexOf(name);
  for(let i=0;i<=segments;i++){
   const {t,side,binormal}=frame[i],point=pts[i];
   const ds=Math.min(i?point.distanceTo(pts[i-1]):Infinity,i<segments?point.distanceTo(pts[i+1]):Infinity);
   if(ds<1e-5)throw Error('A lock has overlapping cross-sections; edit the guide before baking.');
   // Radius limited locally by curvature, to reduce inside-out quads in
   // tightly bent locks. This is not inter-lock collision/union.
   const kink=Math.max(i?Math.sqrt(Math.max(0,(1-t.dot(frame[i-1].t))/2)):0,i<segments?Math.sqrt(Math.max(0,(1-t.dot(frame[i+1].t))/2)):0);
   const curvatureLimit=kink>1e-6?.75*ds/(2*kink):Infinity;
   const r=Math.max(1e-5,Math.min(rg[i]*widthScale,curvatureLimit,.06));
   for(let j=0;j<sides;j++){const angle=2*Math.PI*j/sides;p.push(...point.clone().addScaledVector(side,r*Math.cos(angle)).addScaledVector(binormal,r*.72*Math.sin(angle)).toArray())}
   for(let j=0;j<=sides;j++)uv.push(j/sides,1-i/segments);
   if(i<segments)for(let j=0;j<sides;j++){
    const a=vi+i*sides+j,b=vi+i*sides+(j+1)%sides,c=b+sides,d=a+sides,A=ti+i*(sides+1)+j;
    q([a,b,c,d],[A,A+1,A+sides+2,A+sides+1],group)
   }
  }
  // Closed all-quad caps, with separate radial UV coordinates. No coincident
  // ring vertices at the seam: the UVs alone are split there.
  for(const root of [true,false]){
   const ring=vi+(root?0:segments*sides),center=p.length/3,cap=uv.length/2;
   p.push(...pts[root?0:segments].toArray());uv.push(.5,.5);
   for(let j=0;j<sides;j++){const angle=2*Math.PI*j/sides;uv.push(.5+.49*Math.cos(angle),.5+.49*Math.sin(angle))}
   for(let j=0;j<sides;j+=2){
    const a=j,b=j+1,c=(j+2)%sides,order=root?[c,b,a]:[a,b,c];
    q([center,...order.map(v=>ring+v)],[cap,...order.map(v=>cap+1+v)],group)
   }
  }
 }
 const positions=Float32Array.from(p),quads=Uint32Array.from(f);
 return {name:'HairLab Sculptable Locks',positions,uvs:Float32Array.from(uv),quads,triangles:Uint32Array.from(tris),faceIndices:quads,uvIndices:Int32Array.from(fuv),faceOffsets:Uint32Array.from(off),faceGroups:Uint16Array.from(groups),groups:names,completeUV:true,partialUV:false};
}
