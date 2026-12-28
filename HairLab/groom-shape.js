// Original, deterministic HairLab guide shaping. World metres, Y up.
// Quasi-static directional grooming, not a continuously running physics engine.
// Shaping is always relative to the supplied rest guides; roots and segment
// lengths are preserved by integrating rotated segment tangents.
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const scale=(a,k)=>a.map(x=>x*k);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const length=a=>Math.hypot(...a);
const unit=a=>{const n=length(a);return n>1e-12?scale(a,1/n):null};
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
const EPS=1e-9;
const option=(value,def,min,max)=>typeof value==='number'&&Number.isFinite(value)?clamp(value,min,max):def;
const cloneGuide=g=>({...g,normal:g.normal.slice(),points:g.points.map(p=>p.slice())});
function rejection(v,n){return sub(v,scale(n,dot(v,n)))}
function rotateToward(from,to,amount,hints){
 if(amount<=EPS)return from;
 const c=clamp(dot(from,to),-1,1);
 if(c>1-EPS)return from;
 const radians=Math.acos(c)*clamp(amount,0,1);
 // For opposite directions a plane is ambiguous. Pick an existing guide
 // tangent where possible, then the root normal or fixed world directions.
 let axis=unit(rejection(to,from));
 if(!axis){
  for(const hint of hints){axis=unit(rejection(hint,from));if(axis)break}
 }
 if(!axis)return from;
 return unit(add(scale(from,Math.cos(radians)),scale(axis,Math.sin(radians))))||from;
}
function shapeOne(guide,options,amount){
 const p=guide.points,n=unit(guide.normal)||[0,1,0];
 const ds=p.slice(1).map((point,i)=>sub(point,p[i])),lengths=ds.map(length);
 const total=lengths.reduce((s,l)=>s+l,0);
 if(total<EPS)return cloneGuide(guide);
 const tangents=ds.map(unit),points=[p[0].slice()];
 const gDirection=[0,-Math.sign(options.gravity),0];
 const comb=[options.combX,0,options.combZ],combMagnitude=Math.min(1,length(comb)),combDirection=unit(comb);
 const flexibility=1-.90*options.stiffness;
 // Preserve the emerging root tangent with stiffness. Root lift is explicit
 // and can still adjust it even with gravity off. The bend builds toward tip.
 let traveled=0,previous=null;
 for(let i=0;i<ds.length;i++){
  const rest=tangents[i];
  if(!rest)return cloneGuide(guide);
  const along=(traveled+lengths[i]*.5)/total;traveled+=lengths[i];
  const hints=[...(combDirection?[combDirection]:[]),tangents[i+1]||rest,tangents[i-1]||rest,n,[0,0,1],[1,0,0],[0,1,0]];
  const envelope=.045+.955*smooth(along);
  let t=rest;
  if(combDirection)t=rotateToward(t,combDirection,amount*combMagnitude*flexibility*envelope*.92,hints);
  if(Math.abs(options.gravity)>EPS)t=rotateToward(t,gDirection,amount*Math.abs(options.gravity)*flexibility*envelope*.92,hints);
  const lift=amount*options.rootLift*(1-smooth(along/.65));
  if(lift>EPS)t=rotateToward(t,n,lift*.95,hints);
  // Keep the first segment from turning into the scalp if the rest guide
  // emerged outward. This is a root-plane guard, not full head collision.
  if(i===0){
   const minNormal=Math.min(.04,Math.max(0,dot(rest,n)));
   const d=dot(t,n);
   if(dot(rest,n)>=0&&d<minNormal){
    const side=unit(rejection(t,n))||unit(rejection(rest,n))||unit(rejection([0,0,1],n))||unit(rejection([1,0,0],n));
    if(side)t=add(scale(side,Math.sqrt(1-minNormal*minNormal)),scale(n,minNormal));
   }
  }
  // Don't introduce a near U-turn into an otherwise smooth guide. Existing
  // intentional bends remain permitted; the limits avoid collapsed ribbon
  // tangents in the common extreme gravity/comb case.
  if(previous){
   const limit=Math.max(Math.acos(clamp(dot(tangents[i-1],rest),-1,1)),Math.PI*11/12);
   const angle=Math.acos(clamp(dot(previous,t),-1,1));
   if(angle>limit)t=rotateToward(previous,t,limit/angle,hints);
  }
  points.push(add(points[i],scale(t,lengths[i])));previous=t;
 }
 return {...guide,normal:guide.normal.slice(),points};
}
function bounded(guide){return guide.points.every(p=>p.every(x=>Number.isFinite(x)&&x>=-10&&x<=10))}

/**
 * Shape a subset of existing validated guides with a live, reversible groom.
 * gravity/combX/combZ: signed -1..1 (positive gravity means down);
 * stiffness/rootLift: 0..1. No forces means a byte-equivalent guide copy.
 * The caller owns scope/visibility selection and may keep the rest guides to
 * evaluate slider changes without accumulation. The result can directly feed
 * HairLab's existing validateGuide/ribbon/project/export paths.
 */
export function shapeGroom(guides,{gravity=0,stiffness=.45,rootLift=0,combX=0,combZ=0}={}){
 if(!Array.isArray(guides))throw Error('Expected HairLab guides.');
 const options={gravity:option(gravity,0,-1,1),stiffness:option(stiffness,.45,0,1),rootLift:option(rootLift,0,0,1),combX:option(combX,0,-1,1),combZ:option(combZ,0,-1,1)};
 if(!options.gravity&&!options.rootLift&&!options.combX&&!options.combZ)return guides.map(cloneGuide);
 return guides.map(guide=>{
  // A valid but implausibly far-away imported root must not leave the existing
  // project coordinate bounds. Attenuate all forces together before refusing.
  for(let k=0;k<12;k++){
   const candidate=shapeOne(guide,options,Math.pow(.5,k));
   if(bounded(candidate))return candidate;
  }
  return cloneGuide(guide);
 });
}
