// H51: original offline zone composer. Reuses the existing authored starter
// curves, actual scalp surface, exact guide schema and existing fibre/card owners.
// Fixed roots from one dense cap keep coverage and identities stable as choices change.
import * as T from '../Studio/vendor/three.module.js';
import {buildStarterStyle} from './starter-styles.js?v=H20.0';
import {TriangleNearest} from '../Studio/own-rig.js?v=P51.0';
import {makeGuide,reRoot,MAX_GUIDES} from './cards.js?v=H19.0';

const p=(id,label,source)=>Object.freeze({id,label,source});
const cropped=p('cropped','Cropped','pixie'),shaved=p('shaved','Shaved',null);
const sideChoices=Object.freeze([cropped,p('tucked','Tucked','slickback'),p('bob','Bob','frenchbob'),p('long','Long','silk'),shaved]);
export const STYLE_ZONES=Object.freeze([
 {id:'fringe',label:'Fringe',choices:[p('swept','Side swept','sidepart'),p('blunt','Blunt fringe','frenchbob'),p('curtain','Curtain','centrepart'),p('quiff','Quiff','pompadour'),p('none','Brushed back','slickback')]},
 {id:'crown',label:'Crown',choices:[p('flat','Slicked back','slickback'),p('raised','Raised','pompadour'),p('parted','Parted','sidepart'),p('curly','Tight curls','coils'),p('long','Long layers','layers')]},
 {id:'left',label:'Left side',choices:sideChoices},{id:'right',label:'Right side',choices:sideChoices},
 {id:'back',label:'Back',choices:[p('tapered','Tapered','pixie'),p('bob','Bob','frenchbob'),p('flowing','Flowing','silk'),p('tail','Gathered tail','ponytail'),p('waves','Wavy layers','layers'),shaved]}
].map(z=>Object.freeze({...z,choices:Object.freeze(z.choices)})));
const defaults={fringe:'swept',crown:'parted',left:'cropped',right:'cropped',back:'tapered'};
export const defaultComposition=()=>Object.fromEntries(STYLE_ZONES.map(z=>[z.id,{choice:defaults[z.id],length:1,volume:0,curl:0}]));
const V=a=>new T.Vector3(...a),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const groupOf=z=>z==='left'||z==='right'?'Sides':z==='fringe'?'Fringe':z==='back'?'Back':'Crown';
function zoneOf(g,c){return g.group==='Sides'?(g.points[0][0]>c[0]?'left':'right'):g.group.toLowerCase()}
export function validateCompositionRecipe(recipe){
 const out={};
 for(const z of STYLE_ZONES){const r=recipe?.[z.id],choice=z.choices.find(c=>c.id===r?.choice);
  if(!choice||!Number.isFinite(r.length)||r.length<.35||r.length>1.5||!Number.isFinite(r.volume)||r.volume<-.5||r.volume>1||!Number.isFinite(r.curl)||r.curl<0||r.curl>1)throw Error('Invalid '+z.label+' settings.');
  out[z.id]={choice:r.choice,length:r.length,volume:r.volume,curl:r.curl};
 }
 return out;
}
// Optional portable recipe metadata. It never owns or evaluates saved guides.
export function validateSavedComposition(data){
 if(!data||data.version!==1||!Number.isFinite(data.blend)||data.blend<0||data.blend>1)throw Error('Invalid saved Make-a-Style recipe.');
 return {version:1,recipe:validateCompositionRecipe(data.recipe),blend:data.blend};
}
const combo=(id,label,choices,parameters={},blend=.65)=>({id,label,recipe:Object.fromEntries(STYLE_ZONES.map((z,i)=>[z.id,{choice:choices[i],length:1,volume:0,curl:0,...parameters[z.id]}])),blend});
const both=p=>({left:p,right:p});
export const STYLE_COMBINATIONS=Object.freeze([
 combo('paris','Paris bob',['blunt','parted','bob','bob','bob'],{fringe:{length:.85},...both({length:1.1}),back:{length:.95}}),
 combo('quiff-cut','Undercut quiff',['quiff','raised','shaved','shaved','tapered'],{fringe:{volume:.55},crown:{volume:.45},back:{length:.65}},.45),
 combo('curtain-long','Long curtains',['curtain','long','long','long','flowing'],{...both({length:1.2}),back:{length:1.15},crown:{length:1.15}}),
 combo('coiled-top','Coiled top',['swept','curly','cropped','cropped','tapered'],{fringe:{length:.75,volume:.3,curl:.85},crown:{volume:.65,curl:.35},...both({length:.65}),back:{length:.6}},.75),
 combo('side-shave','Asymmetric sweep',['swept','parted','long','shaved','waves'],{left:{length:1.3,curl:.1},crown:{volume:.2},back:{length:.8}},.45),
 combo('sleek-tail','Sleek ponytail',['none','flat','tucked','tucked','tail'],{back:{length:1.2},crown:{volume:-.15}},.8)
].map(s=>Object.freeze(s)));
const d2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
function samplePath(g,amount){
 const v=g.points.map(V),dist=[0];for(let j=1;j<v.length;j++)dist.push(dist.at(-1)+v[j].distanceTo(v[j-1]));
 const total=dist.at(-1),last=v.at(-1),tangent=last.clone().sub(v.at(-2)).normalize();
 if(amount>=1)return last.clone().addScaledVector(tangent,total*(amount-1));
 let j=1;const at=amount*total;while(j<dist.length-1&&dist[j]<at)j++;
 return v[j-1].clone().lerp(v[j],(at-dist[j-1])/Math.max(1e-9,dist[j]-dist[j-1]));
}
// Reuse the existing indexed triangle BVH; exact triangle intersections
// accelerate the thousands of starter surface samples without a proxy scalp.
export function createComposerRay(positions,triangles,center,{surface=null}={}){
 const tree=new TriangleNearest(positions,triangles),ray=new T.Ray(),o=V(center),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3(),dir=new T.Vector3();
 function bounds(node,best){let lo=0,hi=best;
  for(let k=0;k<3;k++){const origin=ray.origin.getComponent(k),d=ray.direction.getComponent(k);
   if(Math.abs(d)<1e-14){if(origin<node.lo[k]-1e-9||origin>node.hi[k]+1e-9)return false;continue}
   const x=(node.lo[k]-1e-9-origin)/d,y=(node.hi[k]+1e-9-origin)/d;lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));if(lo>hi)return false}
  return true;
 }
 return (direction,offset)=>{
  dir.fromArray(direction).normalize();ray.origin.copy(o).add(dir);ray.direction.copy(dir).negate();
  let best=Infinity,face=-1,point=null,normal=null;
  function search(node){
   if(!bounds(node,best))return;
   if(node.ids){for(const f of node.ids){
    a.fromArray(positions,triangles[f*3]*3);b.fromArray(positions,triangles[f*3+1]*3);c.fromArray(positions,triangles[f*3+2]*3);
    if(!ray.intersectTriangle(a,b,c,false,hit))continue;
    const t=hit.distanceTo(ray.origin);
    if(t<best-1e-10||Math.abs(t-best)<=1e-10&&f<face){best=t;face=f;point=hit.clone();normal=T.Triangle.getNormal(a,b,c,new T.Vector3())}
   }}else{search(node.left);search(node.right)}
  }search(tree.root);
  if(!point)return null;
  if(surface)normal.fromArray(surface.closest(point.toArray()).normal);
  else if(normal.dot(point.clone().sub(o))<0)normal.negate();
  return {point:point.addScaledVector(normal,offset).toArray(),normal:normal.toArray()};
 };
}
export function createStyleComposer({scalpRay,scale=1,center,surface=null}={}){
 if(!center||center.length!==3||!center.every(Number.isFinite)||typeof scalpRay!=='function'||!Number.isFinite(scale)||scale<.3||scale>3)throw Error('Choose an aligned scalp first.');
 const cache=new Map(),source=id=>{if(!cache.has(id))cache.set(id,buildStarterStyle(id,{scalpRay,scale}));return cache.get(id)};
 // French bob has a dense, continuous cap with no shaved mohawk lane.
 const roots=source('frenchbob').map(g=>({root:g,zone:zoneOf(g,center)}));
 if(roots.length<100||roots.length>MAX_GUIDES)throw Error('Insufficient scalp coverage for composing hair.');
 for(const r of roots){
  let nearest=null,dist=Infinity;
  for(const other of roots){if(other.zone===r.zone)continue;const d=d2(other.root.points[0],r.root.points[0]);if(d<dist){dist=d;nearest=other.zone}}
  r.neighbor=nearest;r.distance=Math.sqrt(dist);
 }
 const transported=new Map();
 function capture(index,id){
  const key=index+':'+id;if(transported.has(key))return transported.get(key);
  const {root,zone}=roots[index],all=source(id),same=all.filter(g=>zoneOf(g,center)===zone),pool=same.length?same:all;
  let best=null,dist=Infinity;
  for(const g of pool){const d=d2(root.points[0],g.points[0]);if(d<dist){dist=d;best=g}}
  const guide=reRoot(best,root.id,root.points[0],root.normal);transported.set(key,guide);return guide;
 }
 function build(recipe,blend=.65){
  const clean=validateCompositionRecipe(recipe),r=Object.fromEntries(STYLE_ZONES.map(z=>[z.id,{...clean[z.id],source:z.choices.find(c=>c.id===clean[z.id].choice).source}]));if(!Number.isFinite(blend)||blend<0||blend>1)throw Error('Invalid zone blending.');
  const result=[];
  for(let index=0;index<roots.length;index++){
   const {root,zone,neighbor,distance}=roots[index],a=r[zone];if(!a.source)continue;
   const g=capture(index,a.source),b=r[neighbor],w=b?.source&&blend>0?.5*blend*(1-smooth(distance/(.036*scale))):0;
   const h=w>0?capture(index,b.source):null,rootV=V(root.points[0]),n=V(root.normal),points=[root.points[0]];
   const count=20,phase=index*2.399963;
   for(let k=1;k<=count;k++){
    const u=k/count,pt=samplePath(g,u*a.length);if(h)pt.lerp(samplePath(h,u*b.length),w);
    const volume=a.volume*(1-w)+(b?.volume??0)*w,curl=a.curl*(1-w)+(b?.curl??0)*w;
    // Outward lift, zero at the scalp; extra curl is a bounded real curve.
    const radial=pt.clone().sub(V(center));radial.y=Math.max(0,radial.y);if(radial.lengthSq()<1e-8)radial.copy(n);radial.normalize();
    pt.addScaledVector(radial,volume*.023*scale*smooth(u*2));
    if(curl>0){
     const t=samplePath(g,Math.min(u*a.length+.015,1.51)).sub(samplePath(g,Math.max(0,u*a.length-.015))).normalize();
     const side=new T.Vector3().crossVectors(t,radial);if(side.lengthSq()<1e-6)side.crossVectors(t,new T.Vector3(0,0,1));side.normalize();
     const up=new T.Vector3().crossVectors(t,side).normalize(),amp=.008*scale*curl*smooth(u*3),angle=phase+u*Math.PI*6;
     pt.addScaledVector(side,amp*Math.cos(angle)).addScaledVector(up,amp*Math.sin(angle));
    }
    if(surface){for(let pass=0;pass<2;pass++){const hit=surface.closest(pt.toArray());if(hit.signedDistance>=.0015*scale)break;pt.copy(V(hit.point)).addScaledVector(V(hit.normal),.002*scale)}}
    if(pt.distanceTo(V(points.at(-1)))>.00012*scale)points.push(pt.toArray());
   }
   if(points.length<2)throw Error('A guide collapsed; try a longer style.');
   result.push(makeGuide(root.id,groupOf(zone),points,root.normal,{width:clamp(g.width*(1-w)+(h?.width??g.width)*w,.004,.12),taper:clamp(g.taper*(1-w)+(h?.taper??g.taper)*w,.04,1),twist:g.twist,segments:Math.max(16,g.segments),arch:g.arch,...(g.tile!==undefined?{tile:g.tile}:{})}));
  }
  return result;
 }
 return {build,rootCount:roots.length};
}
