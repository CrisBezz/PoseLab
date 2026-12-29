// HairLab H6: actual individual 3D centerlines generated from the authoritative
// H1 card/ribbon spline. Not a texture simulation, physical simulation or Sisir code.
import {GROUPS,MAX_GUIDES,ribbon,validateGuide} from './cards.js?v=H19.0';

export const MAX_STRANDS=4096;
export const DEFAULT_STRAND_OPTIONS=Object.freeze({
 density:16,clump:.2,lengthVariation:.14,curl:0,flyaways:.06,seed:53178,samples:20,width:.75
});
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
const range=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const triple=(x,y,z)=>[x,y,z];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const length=a=>Math.hypot(...a);
const add=(a,b)=>triple(a[0]+b[0],a[1]+b[1],a[2]+b[2]);
const mul=(a,s)=>triple(a[0]*s,a[1]*s,a[2]*s);
const sub=(a,b)=>triple(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const cross=(a,b)=>triple(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
const unit=a=>{const l=length(a);if(!Number.isFinite(l)||l<1e-12)throw Error('Degenerate hair strand frame.');return mul(a,1/l)};
const mix=(a,b,t)=>triple(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t);
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const tau=Math.PI*2;

export function validateStrandOptions(options={}){
 if(!options||typeof options!=='object'||Array.isArray(options))throw Error('Invalid hair strand settings.');
 const o={...DEFAULT_STRAND_OPTIONS,...options};
 const fields={density:[1,32],clump:[0,1],lengthVariation:[0,.6],curl:[0,1],flyaways:[0,1],seed:[0,0xffffffff],samples:[8,32],width:[0,1]};
 const result={};
 for(const [key,[lo,hi]] of Object.entries(fields)){
  if(!range(o[key],lo,hi)||(['density','seed','samples'].includes(key)&&!Number.isInteger(o[key])))throw Error('Invalid strand '+key+'.');
  result[key]=o[key]
 }
 return result;
}

// Sparse overrides: unspecified controls retain the current global value.
export function validateLayerStrandOverrides(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid layer strand settings.');
 const result={};
 for(const [group,overrides] of Object.entries(input)){
  if(!GROUPS.includes(group)||!overrides||typeof overrides!=='object'||Array.isArray(overrides))throw Error('Invalid strand layer.');
  const valid=validateStrandOptions(overrides),keys=Object.keys(overrides);
  if(keys.some(k=>!Object.hasOwn(valid,k)))throw Error('Invalid layer strand field.');
  if(keys.length)result[group]=Object.fromEntries(keys.map(k=>[k,valid[k]]));
 }
 return result;
}
// Cap apportions request proportionally while guaranteeing a first strand
// per visible guide. Equal density preserves the original exact allocation.
function distributeCounts(wants,cap){
 const requested=wants.reduce((a,b)=>a+b,0);
 if(requested<=cap)return wants;
 if(wants.every(w=>w===wants[0])){
  const b=Math.floor(cap/wants.length),extra=cap-b*wants.length;
  return wants.map((_,i)=>b+(i<extra?1:0));
 }
 const remainder=cap-wants.length,weight=requested-wants.length;
 const shares=wants.map(w=>1+(w-1)*remainder/weight),counts=shares.map(Math.floor);
 let left=cap-counts.reduce((a,b)=>a+b,0);
 const order=shares.map((x,i)=>[i,x-counts[i]]).sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
 for(let k=0;k<left;k++)counts[order[k][0]]++;
 return counts;
}

// Independent seeded sequence per guide and strand. Other guides' edits and
// changes in requested density never shuffle a surviving strand's parameters.
function randomFor(seed,id,index){
 let x=(seed^Math.imul(id,0x9e3779b1)^Math.imul(index+1,0x85ebca77))>>>0;
 return ()=>{x=(x+0x6d2b79f5)>>>0;let y=Math.imul(x^(x>>>15),x|1);y^=y+Math.imul(y^(y>>>7),y|61);return ((y^(y>>>14))>>>0)/4294967296};
}

// Sample the same centripetal arc-length curve, parallel-transported and
// twisted cross-section as the cards, not a second independent path solver.
// The middle vertex is the centerline; left-right tangent gives its side.
function frames(g,segments){
 const r=ribbon({...g,segments}),rows=[];let total=0;
 for(let i=0;i<=segments;i++){
  const a=r.positions.subarray(i*9,i*9+3),c=Array.from(r.positions.subarray(i*9+3,i*9+6)),b=r.positions.subarray(i*9+6,i*9+9);
  const p=i===0?g.points[0].slice():i===segments?g.points.at(-1).slice():c;
  rows.push({p,s:unit(sub(b,a))});
  if(i)total+=length(sub(p,rows[i-1].p));
 }
 if(!Number.isFinite(total)||total<.00001)throw Error('Guide too short for strand generation.');
 for(let i=0;i<=segments;i++){
  const r=rows[i],prev=rows[Math.max(0,i-1)],next=rows[Math.min(segments,i+1)];
  let delta=sub(next.p,prev.p);
  if(length(delta)<1e-10)delta=sub(next.p,r.p);
  if(length(delta)<1e-10)delta=sub(r.p,prev.p);
  if(length(delta)<1e-10)delta=sub(g.points[1],g.points[0]);
  r.t=unit(delta);
  let side=sub(r.s,mul(r.t,dot(r.s,r.t)));
  if(length(side)<1e-8&&i)side=sub(rows[i-1].s,mul(r.t,dot(rows[i-1].s,r.t)));
  if(length(side)<1e-8)side=cross(r.t,Math.abs(r.t[0])<.8?[1,0,0]:[0,1,0]);
  r.s=unit(side);r.n=unit(cross(r.s,r.t));
 }
 return {rows,total,segments};
}
function frameAt(path,u){
 const {rows,total,segments}=path;
 if(u>=1){const f=rows[segments];return u===1?f:{...f,p:add(f.p,mul(f.t,(u-1)*total))}}
 if(u<=0)return rows[0];
 const x=u*segments,i=Math.floor(x),t=x-i,a=rows[i],b=rows[i+1],p=mix(a.p,b.p,t);
 // Rare opposing tangent/side cases choose the nearer real card frame instead
 // of normalizing a zero vector. This remains stable for severe stylised bends.
 const choose=(v,fallback)=>length(v)>1e-8?unit(v):fallback;
 const near=t<.5?a:b,dir=choose(mix(a.t,b.t,t),near.t);
 let side=mix(a.s,b.s,t);side=sub(side,mul(dir,dot(side,dir)));
 if(length(side)<1e-8)side=cross(dir,near.n);
 if(length(side)<1e-8)side=cross(dir,Math.abs(dir[0])<.8?[1,0,0]:[0,1,0]);
 side=unit(side);return {p,t:dir,s:side,n:unit(cross(side,dir))};
}

// Relative spread: a small bundle rooted near the scalp control point fans out
// over the actual card width. Clumping only affects downstream positions. Curl
// and stray splay gradually rise after the pinned root. Longer variations
// continue tangent-wise beyond the guide's end; shorter ones stop along it.
function oneStrand(g,path,o,index,rootSpread=0){
 const rand=randomFor(o.seed,g.id,index),theta=rand()*tau,rho=Math.sqrt(rand()),
  spreadX=Math.cos(theta)*rho,spreadY=Math.sin(theta)*rho,
  lengthFactor=1+o.lengthVariation*(-1+1.25*rand()),
  phase=rand()*tau,frequency=(.8+rand()*.4)*Math.min(o.samples/5,Math.max(1.1,path.total/.055)),
  curlFactor=.65+rand()*.55,flyaway=rand()<o.flyaways,
  flySide=Math.cos(rand()*tau),flyNormal=rand()*.7+.3,
  colorFactor=rand(),points=[];
 for(let i=0;i<=o.samples;i++){
  const t=i/o.samples,u=t*lengthFactor,k=clamp(u),f=frameAt(path,u),
   grow=smooth(t/.25),
   rootHalf=Math.min(g.width*(.14+.24*rootSpread),.007+.012*rootSpread)*o.width,
   fullHalf=g.width*.5*o.width*(1-(1-g.taper)*k),
   half=(rootHalf+(fullHalf-rootHalf)*grow)*(1-.9*o.clump*smooth(t/.85)),
   sx=spreadX*half,sy=spreadY*half*.27,
   curlAmplitude=Math.min(g.width*.22,path.total*.10,.013)*o.curl*curlFactor*smooth(t/.25),
   a=phase+t*frequency*tau,
   stray=flyaway?Math.min(g.width*.85,path.total*.35,.06)*smooth(t/.85)*(.45+.55*o.flyaways):0,
   wave=flyaway?(.72+.28*Math.sin(t*4.3+phase)):0;
  let offset=add(mul(f.s,sx+curlAmplitude*Math.cos(a)+flySide*stray*wave),
    mul(f.n,sy-Math.abs(sx)*g.arch*grow+curlAmplitude*Math.sin(a)+flyNormal*stray));
  if(i===0){
   // Keep the exact guide root when spread is zero. Else avoid displacing the
   // generated root into the original tangent plane of the scalp normal.
   const inward=dot(offset,g.normal);if(inward<0)offset=sub(offset,mul(g.normal,inward));
  }
  const p=add(f.p,offset);
  if(p.some(v=>!Number.isFinite(v)))throw Error('Invalid generated hair strand vertex.');
  points.push(p)
 }
 return {guideId:g.id,group:g.group,index,points,colorFactor,flyaway,lengthFactor};
}

function generate(input,options,densityMultiplier,cap,rootSpread=0){
 const baseOptions=validateStrandOptions(options),overrides=validateLayerStrandOverrides(options.layerOverrides??{});
 if(!Array.isArray(input)||input.length>MAX_GUIDES)throw Error('Invalid strand guide list.');
 if(!input.length)return [];
 const guides=input.map(validateGuide);
 if(new Set(guides.map(g=>g.id)).size!==guides.length)throw Error('Duplicate hair strand guide identity.');
 // Strand settings resolve per guide layer; unmodified layers use the global settings.
 const opts=guides.map(g=>{
  const o=validateStrandOptions({...baseOptions,...overrides[g.group]});
  if(Number.isInteger(options.densityLimit)&&options.densityLimit>0)o.density=Math.min(o.density,options.densityLimit);
  return o;
 });
 const counts=distributeCounts(opts.map(o=>o.density*densityMultiplier),cap),out=[];
 for(let j=0;j<guides.length;j++){
  const g=guides[j],o=opts[j],path=frames(g,Math.max(24,o.samples));
  for(let i=0;i<counts[j];i++)out.push(oneStrand(g,path,o,i,rootSpread));
 }
 return out;
}

// The groom and export engine keep the accepted 4096 cap and exact first-N
// paths. Render density samples more of the very same stable seeded field.
export const MAX_RENDER_STRANDS=16384;
export function generateStrands(input,options={}){return generate(input,options,1,MAX_STRANDS)}
export function generateRenderStrands(input,options={},quality='studio',rootSpread=0){
 const levels={draft:[3,4096],studio:[6,8192],fine:[12,MAX_RENDER_STRANDS]};
 if(!Object.hasOwn(levels,quality))throw Error('Invalid strand render quality.');
 if(!range(rootSpread,0,1))throw Error('Invalid render root spread.');
 return generate(input,options,...levels[quality],rootSpread);
}
