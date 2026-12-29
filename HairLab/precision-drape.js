// H46: bounded static drape correction over actual exported card triangles.
// The existing gravity solver proposes the movement. This final constraint
// samples its finite-width ribbon, and accepts only a non-worsening result
// with the original polyline lengths, pinned root/tip, and card attributes.
import * as T from '../Studio/vendor/three.module.js';
import {ribbon,validateGuide} from './cards.js?v=H19.0';
import {measureSettleCollision} from './guide-settle.js?v=H38.0';
const sub=(a,b)=>a.map((x,i)=>x-b[i]),len=a=>Math.hypot(...a),dist=(a,b)=>len(sub(a,b)),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const add=(p,d,k)=>{for(let i=0;i<3;i++)p[i]+=d[i]*k};
const lengths=p=>p.slice(1).map((q,i)=>dist(p[i],q));
const arc=g=>lengths(g.points).reduce((a,b)=>a+b,0);
const free=(p,i,tip)=>i>0&&!(tip&&i===p.length-1);
export const PRECISION_DRAPE_LIMITS=Object.freeze({samplesPerGuide:18000,passes:12,scope:64});
// Evaluate actual rendered/exported triangles; sample at their vertices, edge
// midpoints and centroid across the longitudinal subdivisions. Additional
// subdivisions on longer/sparser cards follow the actual triangle plane,
// rather than the control polyline. No full continuous contact claim.
export function measureRibbonDrape(raw,surface,{clearance=.002,tipLock=false,collect=false}={}){
 const g=validateGuide(raw),mesh=ribbon(g),coords=mesh.positions,tri=mesh.triangles,total=arc(g);
 if(!surface||typeof surface.closest!=='function'||!Number.isFinite(clearance)||clearance<.0005||clearance>.008)throw Error('Invalid precision drape surface/clearance.');
 // Exclude only a small anchored root collar from the sampled metric (and the
 // exact tip edge when locked). Wide roots can be immovable at the surface.
 const collar=Math.min(.012,Math.max(.003,g.width*.15));
 const report={samples:0,contacts:0,sum:0,maxPenetration:0,corrections:[],limited:false};
 const cache=new Set();
 const sample=(p,u)=>{
  if(u*total<collar-1e-9||tipLock&&u>=1-1e-10)return;
  if(report.samples>=1800){report.limited=true;return}
  const key=p.map(x=>Math.round(x*1e7)).join(',');if(cache.has(key))return;cache.add(key);
  const h=surface.closest(p),deficit=clearance-h.signedDistance;report.samples++;
  if(deficit<=.00005)return;
  report.contacts++;report.sum+=deficit;report.maxPenetration=Math.max(report.maxPenetration,deficit);
  if(collect)report.corrections.push({u,normal:h.normal,deficit});
 };
 const row=id=>Math.floor(id/3)/g.segments;
 for(let j=0;j<tri.length;j+=3){
  const a=tri[j],b=tri[j+1],c=tri[j+2],A=Array.from(coords.subarray(a*3,a*3+3)),B=Array.from(coords.subarray(b*3,b*3+3)),C=Array.from(coords.subarray(c*3,c*3+3)),U=row(a),V=row(b),W=row(c);
  // Centroid disc broad-phase: if the entire triangle is farther than
  // clearance by the 1-Lipschitz unsigned distance bound, no sample lies
  // closer. Sign remains the existing nearest-normal approximation.
  if(report.samples>=1800){report.limited=true;break}
  const q=A.map((v,k)=>(v+B[k]+C[k])/3),hit=surface.closest(q);report.samples++;
  if(hit.signedDistance>clearance+Math.max(dist(q,A),dist(q,B),dist(q,C)))continue;
  const n=Math.min(6,Math.max(2,Math.ceil(Math.max(dist(A,B),dist(A,C),dist(B,C))/.009)));
  for(let i=0;i<=n;i++)for(let k=0;k<=n-i;k++){
    const s=i/n,t=k/n,w=1-s-t;
    sample(A.map((x,l)=>x*w+B[l]*s+C[l]*t),U*w+V*s+W*t);
  }
  sample(q,(U+V+W)/3);
  if(report.limited)break;
 }
 if(!collect)delete report.corrections;
 return report;
}
function constrain(p,rest,tip,reverse){
 for(let j=0;j<rest.length;j++){
  const i=reverse?rest.length-j-1:j,d=sub(p[i+1],p[i]),l=len(d),a=free(p,i,tip)?1:0,b=free(p,i+1,tip)?1:0;
  if(!a&&!b||l<1e-12)continue;
  const w=(l-rest[i])/((a+b)*l);if(a)add(p[i],d,w);if(b)add(p[i+1],d,-w);
 }
}
function project(p,rest,tip){
 for(let k=0;k<(tip?80:12);k++)constrain(p,rest,tip,k%2===0);
 if(!tip)for(let i=0;i<rest.length;i++){const d=sub(p[i+1],p[i]),l=len(d);if(l>1e-12)p[i+1]=p[i].map((x,k)=>x+d[k]*rest[i]/l)}
 return Math.max(...lengths(p).map((x,i)=>Math.abs(x/rest[i]-1)),0);
}
const mean=r=>r.sum/Math.max(1,r.samples),score=r=>r.maxPenetration+mean(r)*3;
function improve(raw,surface,o,budget){
 let g=validateGuide(raw),r=measureRibbonDrape(g,surface,{...o,collect:true}),steps=0;budget.used+=r.samples;
 const rest=lengths(g.points);
 for(let it=0;it<PRECISION_DRAPE_LIMITS.passes&&r.maxPenetration>.00015&&!r.limited&&budget.used+1800<PRECISION_DRAPE_LIMITS.samplesPerGuide;it++){
  const p=g.points.map(q=>q.slice()),d=p.map(()=>[0,0,0]),ws=p.map(()=>0),curve=new T.CatmullRomCurve3(p.map(q=>new T.Vector3(...q)),false,'centripetal');
  for(const contact of r.corrections){
   const t=curve.getUtoTmapping(clamp(contact.u,0,1))*(p.length-1),i=Math.min(p.length-2,Math.floor(t)),f=clamp(t-i,0,1);
   const a=free(p,i,o.tipLock)?1-f:0,b=free(p,i+1,o.tipLock)?f:0,den=a*a+b*b;
   if(den<1e-6)continue;
   const m=Math.min(.012,contact.deficit+.00035)/den;
   if(a>0){add(d[i],contact.normal,m*a);ws[i]++}if(b>0){add(d[i+1],contact.normal,m*b);ws[i+1]++}
  }
  let next=null,nr=null;
  for(const factor of [1,.5,.22]){
   if(budget.used+1800>=PRECISION_DRAPE_LIMITS.samplesPerGuide)break;
   const q=p.map((v,i)=>v.map((x,k)=>x+(ws[i]?d[i][k]/ws[i]*factor:0)));
   if(project(q,rest,o.tipLock)>.008)continue;
   try{const trial=validateGuide({...g,points:q}),tr=measureRibbonDrape(trial,surface,{...o,collect:true});budget.used+=tr.samples;
    if(!tr.limited&&score(tr)<score(r)-.000005&&tr.maxPenetration<=r.maxPenetration+.00005){next=trial;nr=tr;break}
   }catch{}
  }
  if(!next)break;g=next;r=nr;steps++;
 }
 return {guide:g,metric:r,steps};
}
// The original accepted gravity output can have a different control count
// (sparse guide refinement). Preserve its arc within the same 0.8% tolerance.
// Compare against the original pre-gravity envelope; refuse a newly buried
// result, even when the centreline solver alone would accept it.
export function precisionDrape(before,settled,surface,o={}){
 if(before.id!==settled.id||before.group!==settled.group)throw Error('Precision drape guide identity mismatch.');
 const base=validateGuide(before),candidate=validateGuide(settled),opt={clearance:o.clearance??.002,tipLock:!!o.tipLock};
 const baseline=measureRibbonDrape(base,surface,opt),budget={used:baseline.samples};
 const fitted=improve(candidate,surface,opt,budget);
 let result=fitted;
 if(fitted.metric.limited||baseline.limited||fitted.metric.maxPenetration>baseline.maxPenetration+.00015||mean(fitted.metric)>mean(baseline)+.0001){
  result=budget.used+1800<PRECISION_DRAPE_LIMITS.samplesPerGuide?improve(base,surface,opt,budget):{guide:base,metric:baseline,steps:0};
  if(result.metric.limited||baseline.limited||result.metric.maxPenetration>baseline.maxPenetration+.00015||mean(result.metric)>mean(baseline)+.0001)result={guide:base,metric:baseline,steps:0};
 }
 // Do not accept cumulative correction drift, or a changed locked endpoint.
 const origCentre=measureSettleCollision(base,surface,opt),newCentre=measureSettleCollision(result.guide,surface,opt);
 if(newCentre.maxPenetration>origCentre.maxPenetration+.00055||Math.abs(arc(result.guide)/arc(base)-1)>.008||dist(result.guide.points[0],base.points[0])>1e-12||opt.tipLock&&dist(result.guide.points.at(-1),base.points.at(-1))>1e-12)result={guide:base,metric:baseline,steps:0};
 const clean=r=>{const {corrections,...rest}=r;return rest};
 return {guide:result.guide,report:{before:clean(baseline),after:clean(result.metric),queries:budget.used,budgetLimited:budget.used+1800>=PRECISION_DRAPE_LIMITS.samplesPerGuide||baseline.limited||fitted.metric.limited||result.metric.limited,steps:result.steps,held:result.guide===base}};
}
