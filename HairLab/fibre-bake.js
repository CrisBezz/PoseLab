// Bake the actual seeded fibre centreline field as independent capped 3D tubes.
// No camera facing ribbons, alpha maps, shader or screen-space widening.
import * as T from '../Studio/vendor/three.module.js';
import {GROUPS} from './cards.js?v=H19.0';
import {generateRenderStrands,validateStrandOptions,validateLayerStrandOverrides} from './strands.js?v=H29.0';
import {anchorRenderRoots} from './fibre-render.js?v=H29.0';
const LEVEL={draft:[3,4096],studio:[6,8192],fine:[12,16384]};
export const FIBRE_FACE_BUDGET=360000;
const SIDES=4;
const V=p=>new T.Vector3(...p);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function fibreBakePlan(guides,strandSettings,{quality='draft',diameter=.42,segments=12}={}){
 const o=validateStrandOptions(strandSettings),overrides=validateLayerStrandOverrides(strandSettings.layerOverrides??{}),guideCount=Array.isArray(guides)?guides.length:guides;
 if(!Number.isInteger(guideCount)||guideCount<0||guideCount>720||!Object.hasOwn(LEVEL,quality)||!Number.isFinite(diameter)||diameter<.06||diameter>2||!Number.isInteger(segments)||segments<8||segments>32)throw Error('Invalid fibre bake settings.');
 const [mult,cap]=LEVEL[quality],requested=Math.min(cap,(Array.isArray(guides)?guides.reduce((n,g)=>n+(overrides[g.group]?.density??o.density),0):guideCount*o.density)*mult);
 const facesPer=SIDES*segments+2,count=Math.min(requested,Math.floor(FIBRE_FACE_BUDGET/facesPer));
 return {requested,count,segments,diameter,quality,faces:count*facesPer,vertices:count*SIDES*(segments+1),limited:count<requested};
}
function sample(points,segments){
 // Use same longitudinal parameter as fibre renderer; preserve original path
 // vertices when detail matches its source sample count.
 const p=points.map(V),res=[];
 for(let i=0;i<=segments;i++){const t=i*(p.length-1)/segments,j=Math.floor(t);res.push(p[j].clone().lerp(p[Math.min(j+1,p.length-1)],t-j));}
 // Degenerate coincident sections are not valid closed tubes.
 for(let i=1;i<res.length;i++)if(res[i].distanceToSquared(res[i-1])<1e-14)throw Error('A fibre has coincident path samples. Try a less detailed bake or adjust the guides.');
 return res;
}
function selectedStrands(strands,count){
 const byGuide=new Map();
 for(const s of strands){if(!byGuide.has(s.guideId))byGuide.set(s.guideId,[]);byGuide.get(s.guideId).push(s);}
 // Stable round-robin allocation ensures no visible guide/group is starved.
 const out=[];for(let i=0;out.length<count;i++)for(const group of byGuide.values()){if(i<group.length)out.push(group[i]);if(out.length===count)break;}
 return out;
}
export function bakeFibres(guides,strandSettings,{quality='draft',diameter=.42,segments=12,coverage=.7,hidden=[],headGeometry=null}={}){
 const source=guides.filter(g=>!hidden.includes(g.group)),plan=fibreBakePlan(source,strandSettings,{quality,diameter,segments});
 if(!plan.count)throw Error('Show at least one hair guide before baking fibres.');
 const strands=selectedStrands(generateRenderStrands(source,strandSettings,quality,coverage),plan.count);
 const anchored=anchorRenderRoots(strands,source,headGeometry);
 const normals=new Map(source.map(g=>[g.id,g.normal]));
 const names=GROUPS.filter(name=>source.some(g=>g.group===name));
 const positions=new Float32Array(plan.vertices*3),faceIndices=new Uint32Array(plan.faces*4),faceOffsets=new Uint32Array(plan.faces+1),faceGroups=new Uint16Array(plan.faces),uvIndices=new Int32Array(plan.faces*4);uvIndices.fill(-1);
 let vi=0,fi=0;
 function quad(a,b,c,d,group){faceIndices.set([a,b,c,d],fi*4);faceOffsets[fi]=fi*4;faceGroups[fi++]=group;}
 for(const s of strands){
  const points=sample(s.points,segments),base=vi,group=names.indexOf(s.group);
  let prev=null,side=null;
  for(let i=0;i<=segments;i++){
   const p=points[i],t=points[Math.min(segments,i+1)].clone().sub(points[Math.max(0,i-1)]);
   if(t.lengthSq()<1e-14)t.copy(i?points[i].clone().sub(points[i-1]):points[1].clone().sub(p));
   t.normalize();
   if(!side){side=t.clone().cross(V(normals.get(s.guideId)));if(side.lengthSq()<1e-10)side.crossVectors(t,Math.abs(t.x)<.8?new T.Vector3(1,0,0):new T.Vector3(0,1,0));side.normalize();}
   else{side.applyQuaternion(new T.Quaternion().setFromUnitVectors(prev,t));side.addScaledVector(t,-side.dot(t)).normalize();}
   prev=t.clone();
   const bin=t.clone().cross(side),u=i/segments,w=clamp((u-.68)/.32,0,1);
   const r=.0005*diameter*(.68+.64*s.colorFactor)*(1-.93*w*w*(3-2*w));
   // Radius limited by adjacent sample spacing so very short curves remain valid.
   const limit=.2*Math.min(i?p.distanceTo(points[i-1]):Infinity,i<segments?p.distanceTo(points[i+1]):Infinity);
   const radius=Math.min(r,limit);
   for(let j=0;j<SIDES;j++){const a=2*Math.PI*j/SIDES;const q=p.clone().addScaledVector(side,radius*Math.cos(a)).addScaledVector(bin,radius*Math.sin(a));q.toArray(positions,vi++*3);}
   if(i<segments)for(let j=0;j<SIDES;j++){const a=base+i*SIDES+j,b=base+i*SIDES+(j+1)%SIDES;quad(a,b,b+SIDES,a+SIDES,group);}
  }
  const end=base+segments*SIDES;
  quad(base+3,base+2,base+1,base,group);quad(end,end+1,end+2,end+3,group);
 }
 faceOffsets[fi]=fi*4;
 return {name:'HairLab Baked Fibres',positions,faceIndices,faceOffsets,faceGroups,groups:names,uvs:new Float32Array(),uvIndices,completeUV:false,partialUV:false,plan:{...plan,anchored}};
}
