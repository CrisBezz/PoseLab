// H36: a local root-support diagnostic, not an image/opacity prediction.
// Uses the real indexed head surface and conservative scalp region + masks.
// Existing authored guides remain untouched; only new, explicitly requested
// guide copies are rooted in unsupported samples near original local guides.
import {GROUPS, MAX_GUIDES, reRoot, mirrorGuide, validateGuide} from './cards.js?v=H19.0';

const d2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const finite=p=>p?.length===3&&Array.from(p).every(Number.isFinite);
const BG=[.36,.40,.45],COOL=[.14,.74,.60],HOT=[1,.24,.12];
const LOCAL_REACH=.055; // don't propagate across a wholly un-authored region
const FILTER=.48; // protect intentionally low density / parting brush marks

// Vertex lumped surface areas avoid treating a high-density topology patch
// as physically bigger. No topology edits; current fitted head dimensions.
export function scalpSampleAreas(positions,quads){
 const n=positions.length/3,area=new Float64Array(n);
 function tri(a,b,c){
  const x=positions[b*3]-positions[a*3],y=positions[b*3+1]-positions[a*3+1],z=positions[b*3+2]-positions[a*3+2];
  const u=positions[c*3]-positions[a*3],v=positions[c*3+1]-positions[a*3+1],w=positions[c*3+2]-positions[a*3+2];
  const r=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/6;
  area[a]+=r;area[b]+=r;area[c]+=r;
 }
 for(let i=0;i<quads.length;i+=4){tri(quads[i],quads[i+1],quads[i+2]);tri(quads[i],quads[i+2],quads[i+3]);}
 return area;
}
function regionSamples(regions,brush,{region,masks,symmetry}){
 const both=symmetry&&(region==='left'||region==='right')?['left','right']:region;
 return regions.ids(both,masks).filter(i=>regions.regionAt(i)&&(!masks||masks.density[i]>=FILTER)).map(i=>({i,p:brush.point(i)}));
}
function distToRoots(p,roots){
 let min=Infinity;
 for(const g of roots)min=Math.min(min,d2(p,g.points[0]));
 return min;
}
function validate(regions,brush,reach,area){
 if(regions.vertexCount!==brush.vertexCount||!Number.isFinite(reach)||reach<.004||reach>.014||area?.length!==brush.vertexCount)throw Error('Invalid scalp coverage settings.');
}
function stats(samples,visible,reach,area,vertexCount,makeColors=true){
 let total=0,supported=0,worst=0,unsupported=0;
 const colors=makeColors?new Float32Array(vertexCount*3):null;
 if(colors)for(let i=0;i<vertexCount;i++)colors.set(BG,i*3);
 const r2=reach**2;
 for(const sample of samples){
  const ds=distToRoots(sample.p,visible),a=area[sample.i];
  sample.d=ds;total+=a;
  if(ds<=r2)supported+=a;else unsupported++;
  worst=Math.max(worst,Math.sqrt(ds));
  if(colors){
   const t=ds<=r2?0:Math.min(1,(Math.sqrt(ds)-reach)/reach);
   // Unsupported samples start amber, scale towards red as the gap widens.
   const q=ds<=r2?COOL:[.98,.67,.13].map((x,k)=>x+(HOT[k]-x)*t);
   colors.set(q,sample.i*3);
  }
 }
 return {percent:total?100*supported/total:0,samples:samples.length,unsupported,worst:Number.isFinite(worst)?worst:null,colors};
}
export function measureScalpCoverage(guides,regions,brush,{region='crown',masks,reach=.007,hidden=[],symmetry=false,area}={}){
 validate(regions,brush,reach,area);
 const samples=regionSamples(regions,brush,{region,masks,symmetry}),visible=guides.filter(g=>!hidden.includes(g.group));
 return stats(samples,visible,reach,area,regions.vertexCount);
}
export function repairScalpCoverage(guides,regions,brush,{region='crown',masks,reach=.007,count=80,hidden=[],activeGroup=null,symmetry=false,centerX=regions.center[0],nextId,area,scalpRay=null}={}){
 validate(regions,brush,reach,area);
 if(!Number.isInteger(count)||count<1||count>200||!Number.isFinite(centerX)||!Array.isArray(guides)||guides.length>MAX_GUIDES||activeGroup!==null&&!GROUPS.includes(activeGroup))throw Error('Invalid coverage repair settings.');
 if(activeGroup&&hidden.includes(activeGroup))throw Error('Show the active layer before repairing.');
 const result=guides.slice(),visible=result.filter(g=>!hidden.includes(g.group)),templates=visible.filter(g=>!activeGroup||g.group===activeGroup);
 if(!templates.length)throw Error('Plant or show a nearby source guide before repairing.');
 // Validate existing guides without remapping them or stripping unfamiliar
 // metadata; the caller owns the project and its authoritative guide array.
 for(const g of result)validateGuide(g);
 const samples=regionSamples(regions,brush,{region,masks,symmetry});
 const before=stats(samples,visible,reach,area,regions.vertexCount,false);
 const r2=reach**2,spacing2=(reach*.72)**2;
 const limit=Math.min(count,MAX_GUIDES-result.length),added=[],changed=[];
 nextId=Math.max(Number.isSafeInteger(nextId)?nextId:1,1,...result.map(g=>g.id+1));
 if(nextId>Number.MAX_SAFE_INTEGER-MAX_GUIDES)throw Error('Guide ID range exhausted.');
 // Real projected root stays very close to the eligible original sample.
 function project(p,hint=null){
  const dir=p.map((x,i)=>x-regions.center[i]);
  const h=scalpRay?scalpRay(dir,.002):brush.surface(p,{offset:.002,normalHint:hint??dir});
  if(!h||!finite(h.point)||!finite(h.normal)||d2(h.point,p)>.0035**2)return null;
  if(masks){const value=brush.sample(masks,h.point,'density');if(value<FILTER||region==='custom'&&value<=.52)return null}
  return h;
 }
 function sourceFor(hit){
  let best=null,d=LOCAL_REACH**2;
  for(const g of templates){const ds=d2(hit.point,g.points[0]);if(ds<d&&dot(g.normal,hit.normal)>.18){d=ds;best=g}}
  return best;
 }
 function free(p){return result.every(g=>d2(g.points[0],p)>=spacing2)}
 function nearestEligible(p){
  let found=null,d=.0045**2;
  for(const s of samples){const ds=d2(s.p,p);if(ds<d){found=s;d=ds}}
  return found;
 }
 // Farthest unsupported sample within the target domain, and near a frozen
 // template. If a point cannot be repaired, don't keep trying it.
 let skipped=0;
 const candidates=samples.filter(s=>s.d>r2).slice();
 while(added.length<limit&&candidates.length){
  let k=0;for(let i=1;i<candidates.length;i++)if(candidates[i].d>candidates[k].d)k=i;
  const sample=candidates[k];candidates[k]=candidates.at(-1);candidates.pop();
  if(sample.d<=r2)break;
  const hit=project(sample.p);
  if(!hit||!free(hit.point)||distToRoots(hit.point,visible)<=r2){skipped++;continue}
  const template=sourceFor(hit);if(!template){skipped++;continue}
  let pair=null;
  if(symmetry&&Math.abs(hit.point[0]-centerX)>reach*.55){
   if(limit-added.length<2){skipped++;continue}
   const reflected=[2*centerX-hit.point[0],hit.point[1],hit.point[2]],other=nearestEligible(reflected);
   // Both sides must be in the chosen / painted allowed scalp region and
   // both genuinely unsupported; no filling an intentional low mask.
   if(!other||other.d<=r2){skipped++;continue}
   pair=project(other.p,[-hit.normal[0],hit.normal[1],hit.normal[2]]);
   if(!pair||!free(pair.point)||d2(hit.point,pair.point)<spacing2||distToRoots(pair.point,visible)<=r2){skipped++;continue}
  }
  let a,b;
  try{
   a=reRoot(template,nextId,hit.point,hit.normal);
   if(pair)b=reRoot(mirrorGuide(a,nextId+1,centerX),nextId+1,pair.point,pair.normal);
  }catch{skipped++;continue}
  for(const g of b?[a,b]:[a]){result.push(g);visible.push(g);added.push(g.id);changed.push({id:g.id,source:template.id});nextId++}
  for(const s of samples)s.d=Math.min(s.d,d2(s.p,a.points[0]),b?d2(s.p,b.points[0]):Infinity);
 }
 const after=stats(samples,visible,reach,area,regions.vertexCount,false);
 return {guides:result,added,changed,nextId,before,after,remaining:MAX_GUIDES-result.length,skipped};
}
