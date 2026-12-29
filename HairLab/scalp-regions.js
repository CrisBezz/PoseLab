// HairLab scalp-region guides: canonical GNM indexed anatomical cap and
// true source-surface roots. No replace/removal or synthetic scalp mesh.
import {GROUPS,MAX_GUIDES,defaultStyle,validateGuide,makeGuide,reRoot,mirrorGuide} from './cards.js?v=H19.0';
const keys=['fringe','crown','left','right','back'],groupFor={fringe:'Fringe',crown:'Crown',left:'Sides',right:'Sides',back:'Back'},names={fringe:'Fringe',crown:'Crown',left:'Left side',right:'Right side',back:'Back'};
export const SCALP_REGIONS=Object.freeze([...keys.map(id=>Object.freeze({id,label:names[id],group:groupFor[id]})),Object.freeze({id:'custom',label:'Painted density area'}),Object.freeze({id:'all',label:'Full scalp'})]);
const palette={fringe:[.93,.34,.25],crown:[.95,.75,.28],left:[.24,.70,.96],right:[.35,.9,.55],back:[.7,.4,.93],custom:[.16,.93,.63]},bg=[.36,.40,.45];
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>Math.hypot(...a),d2=(a,b)=>a.reduce((s,x,i)=>s+(x-b[i])**2,0),unit=a=>{const n=norm(a);return n>1e-10?mul(a,1/n):null},clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),finite=p=>p?.length===3&&Array.from(p).every(Number.isFinite);
function centerOf(v){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i++){lo[i%3]=Math.min(lo[i%3],v[i]);hi[i%3]=Math.max(hi[i%3],v[i]);}
 return [(lo[0]+hi[0])/2,hi[1]-(hi[1]-lo[1])*.28,(lo[2]+hi[2])/2-(hi[2]-lo[2])*.10];
}
function capRegion(p,c){
 const u=unit(sub(p,c));if(!u)return null;
 const theta=Math.acos(clamp(u[1],-1,1)),phi=Math.atan2(u[0],u[2]),co=Math.cos(phi),a=Math.abs(Math.sin(phi));
 // Same conservative hairline convention as the existing authored starter
 // cap. Frontal hairline stops above brows; side stops before earlobe.
 const t=clamp((-co-.25)/.75,0,1),
 end=co>.45?1.10+.12*Math.cos(phi*2)+.055*Math.cos(phi*5)-.035*a:co>-.25?1.34+(1-co)*.13:1.60+.36*t*t*(3-2*t);
 if(theta>end)return null;
 return theta<.64?'crown':co>.55?'fringe':co<-.5?'back':u[0]>0?'left':'right';
}
function normalizeSelection(region){
 const input=Array.isArray(region)?region:[region],out=new Set();
 for(const key of input){if(key==='all')keys.forEach(k=>out.add(k));else if(keys.includes(key)||key==='custom')out.add(key);else throw Error('Unknown scalp region.')}
 return out;
}
/** Indexed neutral region map is reused on fitted GNM head. Current scalp
 * center is used only to orient projected world-space roots. */
export function createScalpRegions(canonicalPositions,currentPositions=canonicalPositions,{arbitrary=false}={}){
 if((!arbitrary&&canonicalPositions?.length!==17821*3)||!canonicalPositions?.length||canonicalPositions.length%3||currentPositions?.length!==canonicalPositions.length||!Array.from(canonicalPositions).every(Number.isFinite)||!Array.from(currentPositions).every(Number.isFinite))throw Error('Scalp regions require matching indexed GNM heads.');
 const n=canonicalPositions.length/3,c=centerOf(canonicalPositions),center=centerOf(currentPositions),labels=Array.from({length:n},(_,i)=>capRegion(Array.from(canonicalPositions.slice(i*3,i*3+3)),c));
 function selected(region,masks){
  const chosen=normalizeSelection(region),custom=chosen.has('custom');
  if(custom&&(!(masks?.density instanceof Float32Array)||masks.density.length!==n))throw Error('Paint a density area on this scalp first.');
  return labels.map((label,i)=>label&&chosen.has(label)?label:custom&&masks.density[i]>.52?'custom':null);
 }
 function ids(region,masks){return selected(region,masks).flatMap((label,i)=>label?[i]:[])}
 function colors(region,masks){const map=selected(region,masks),out=new Float32Array(n*3);for(let i=0;i<n;i++)out.set(map[i]?palette[map[i]]:bg,i*3);return out}
 return {vertexCount:n,center,regionAt:i=>labels[i]??null,ids,colors};
}
function pathAt(points,count){
 const lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+Math.sqrt(d2(points[i],points[i-1])));
 const total=lengths.at(-1),out=[];let j=1;for(let i=0;i<count;i++){const l=total*i/(count-1);while(j<lengths.length-1&&lengths[j]<l)j++;const t=(l-lengths[j-1])/Math.max(1e-12,lengths[j]-lengths[j-1]);out.push(add(mul(points[j-1],1-t),mul(points[j],t)))}return out;
}
function newGuide(id,hit,templates,group,style,explicit=false){
 const near=templates.map(g=>({g,d:d2(hit.point,g.points[0])})).filter(({g,d})=>explicit||d<.12**2&&dot(hit.normal,g.normal)>.05).sort((a,b)=>a.d-b.d||a.g.id-b.g.id).slice(0,3);
 if(!near.length){
  const n=hit.normal,tangent=unit(sub([0,-1,0],mul(n,-n[1])))||unit(sub([0,0,-1],mul(n,-n[2])))||[1,0,0],root=hit.point;
  return makeGuide(id,group||'Crown',[root,add(root,add(mul(n,.008),mul(tangent,.012))),add(root,add(mul(n,.012),mul(tangent,.030)))],n,style);
 }
 // Parallel transport each nearby guide into the new scalp normal frame,
 // then blend arc-length paths. Keep original styles and untouched guides.
 const first=near[0].g,targetGroup=group||first.group,transported=near.map(({g,d})=>({g:reRoot(g,id,hit.point,hit.normal),w:1/Math.max(d,1e-6)})),sum=transported.reduce((s,t)=>s+t.w,0);
 if(transported.length===1)return validateGuide({...transported[0].g,group:targetGroup});
 const count=clamp(Math.max(...transported.map(t=>t.g.points.length)),3,24),paths=transported.map(t=>pathAt(t.g.points,count)),points=[hit.point];
 for(let i=1;i<count;i++){
  let p=[0,0,0];paths.forEach((path,j)=>{p=add(p,mul(path[i],transported[j].w/sum))});
  if(d2(p,points.at(-1))>=1e-10)points.push(p);
 }
 if(points.length<2)return validateGuide({...transported[0].g,group:targetGroup});
 const result={segments:first.segments,...(first.tile!==undefined?{tile:first.tile}:{})};for(const key of ['width','taper','twist','arch'])result[key]=transported.reduce((s,t)=>s+t.g[key]*t.w,0)/sum;
 return makeGuide(id,targetGroup,points,hit.normal,result);
}
/** Farthest-first placement among actual region vertices. Spacing and a
 * bounded addition count avoid dumping every root into a single bald patch.
 * Optional scalpRay(direction,offset) verifies the outer root (recommended).
 * For artist symmetry, reflected roots must be valid and uncrowded; pair
 * creation is atomic. Existing asymmetry remains untouched. */
export function fillScalpRegion(guides,regions,brush,{regions:selected='all',masks,spacing=.009,count=60,nextId,group=null,hidden=[],symmetry=false,centerX=regions?.center?.[0],style=defaultStyle(),scalpRay=null,sourceIds=null}={}){
 if(!Array.isArray(guides)||guides.length>MAX_GUIDES||regions?.vertexCount!==brush?.vertexCount||!Number.isFinite(spacing)||spacing<.004||spacing>.035||!Number.isInteger(count)||count<1||count>MAX_GUIDES||group!==null&&!GROUPS.includes(group)||!Number.isFinite(centerX))throw Error('Invalid scalp fill settings.');
 const source=guides.map(validateGuide),used=new Set(source.map(g=>g.id));if(used.size!==source.length)throw Error('Duplicate guide identity.');
 const result=source.slice(),added=[],remaining=MAX_GUIDES-source.length;
 nextId=Math.max(Number.isSafeInteger(nextId)?nextId:1,1,...source.map(g=>g.id+1));
 if(nextId>Number.MAX_SAFE_INTEGER-MAX_GUIDES)throw Error('Guide ID range exhausted.');
 if(sourceIds!==null&&!Array.isArray(sourceIds))throw Error('Expected source guide ids.');
 const limit=Math.min(count,remaining),templates=source.filter(g=>!hidden.includes(g.group)&&(!sourceIds||sourceIds.includes(g.id)));
 if(sourceIds!==null&&(!Array.isArray(sourceIds)||!templates.length))throw Error('Select a visible source guide or layer first.');
 if(group&&hidden.includes(group))throw Error('Show the target hair group before filling.');
 const candidates=[];
 for(const i of regions.ids(selected,masks)){
  const label=regions.regionAt(i),p=brush.point(i),target=group??groupFor[label]??null;
  if(target&&hidden.includes(target))continue;
  const d=source.reduce((best,g)=>Math.min(best,d2(g.points[0],p)),Infinity);
  if(d<spacing*spacing)continue;
  candidates.push({i,p,d,label,target});
 }
 function project(p,hint=null){const direction=unit(sub(p,regions.center));if(!direction)return null;
  const h=scalpRay?scalpRay(direction,.002):brush.surface(p,{offset:.002,normalHint:hint||direction});
  return h&&finite(h.point)&&finite(h.normal)&&d2(p,h.point)<.008**2?h:null;
 }
 const free=p=>result.every(g=>d2(g.points[0],p)>=spacing*spacing*.80);
 let skipped=0;
 while(added.length<limit&&candidates.length){
  let k=0;for(let i=1;i<candidates.length;i++)if(candidates[i].d>candidates[k].d)k=i;
  const item=candidates[k];candidates[k]=candidates.at(-1);candidates.pop();
  if(item.d<spacing*spacing)break;
  const hit=project(item.p);if(!hit||!free(hit.point)){skipped++;continue}
  // Require true geometric room for both partner roots; on the centre-line
  // a single rooted guide is valid and no duplicate mirrored card is made.
  let mirror=null;
  if(symmetry&&Math.abs(hit.point[0]-centerX)>spacing*.55){
   if(limit-added.length<2){skipped++;continue}
   const reflected=[2*centerX-hit.point[0],hit.point[1],hit.point[2]];
   mirror=project(reflected,[-hit.normal[0],hit.normal[1],hit.normal[2]]);
   if(!mirror||!free(mirror.point)||d2(mirror.point,hit.point)<spacing*spacing*.8){skipped++;continue}
  }
  const same=templates.filter(g=>!item.target||g.group===item.target),local=same.some(g=>d2(g.points[0],hit.point)<.09**2)?same:templates;
  let a,b;
  try{
   a=newGuide(nextId,hit,sourceIds?templates:local,item.target,style,sourceIds!==null);
   if(hidden.includes(a.group))continue;
   if(mirror)b=reRoot(mirrorGuide(a,nextId+1,centerX),nextId+1,mirror.point,mirror.normal);
   a=validateGuide(a);if(b)b=validateGuide(b);
  }catch{skipped++;continue}
  result.push(a);added.push(a.id);nextId++;
  if(b){result.push(b);added.push(b.id);nextId++}
  for(const x of candidates)x.d=Math.min(x.d,d2(x.p,a.points[0]),b?d2(x.p,b.points[0]):Infinity);
 }
 return {guides:result,added,nextId,remaining:MAX_GUIDES-result.length,skipped,candidateCount:candidates.length};
}
