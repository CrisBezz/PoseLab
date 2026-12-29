// H35 · live bilateral edits use existing visible, same-layer guide partners.
// Pair once at pointer-down. Never create opposites or infer far/ambiguous roots.
const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
export const reflectPoint=(p,centerX)=>[2*centerX-p[0],p[1],p[2]];
export const reflectDelta=d=>[-d[0],d[1],d[2]];
export function pairSymmetricGuides(guides,centerX,{hidden=[],radius=.012,centerGap=.003,ambiguity=.001}={}){
 const eligible=guides.filter(g=>!hidden.includes(g.group)&&Math.abs(g.points[0][0]-centerX)>centerGap);
 const nearest=new Map();
 for(const g of eligible){
  const root=g.points[0],opposite=reflectPoint(root,centerX);let best=null,d=Infinity,second=Infinity;
  for(const h of eligible){
   if(g.group!==h.group||(root[0]-centerX)*(h.points[0][0]-centerX)>=0)continue;
   const dist=distance(opposite,h.points[0]);
   if(dist<d){second=d;d=dist;best=h.id}else if(dist<second)second=dist;
  }
  // An exact planted pair can still sit among closely spaced neighbours.
  if(best!==null&&d<=radius&&second-d>=ambiguity)nearest.set(g.id,best);
 }
 const pairs=new Map();for(const [a,b] of nearest)if(nearest.get(b)===a)pairs.set(a,b);
 return pairs;
}
// Choose a single driver per pair, regardless of overlap between brush/falloff
// footprints. A selected free node owns its pair; otherwise strongest wins.
// Frozen gesture weights remain stable over the mirrored side.
export function symmetryDrivers(weights,pairs,preferred=null){
 const result=[],visited=new Set(),score=w=>Array.isArray(w)||ArrayBuffer.isView(w)?Math.max(...w):w;
 for(const [id,w] of weights){
  if(visited.has(id)||!(score(w)>0))continue;
  const other=pairs?.get(id),ow=weights.get(other);let source=id,partner=other;
  if(other!==undefined&&ow!==undefined&&score(ow)>0&&(other===preferred||(id!==preferred&&(score(ow)>score(w)||(score(ow)===score(w)&&other<id))))){
   source=other;partner=id;
  }
  visited.add(source);if(partner!==undefined)visited.add(partner);
  result.push({source,partner,weight:weights.get(source)});
 }
 return result;
}
// Matched guides normally have equal control counts. When a prior asymmetric
// edit changed topology, sample the source's control weights rather than
// cloning/rebuilding the other's curve. Root and the partner's count stay exact.
export function resampleControlValues(values,count){
 if(values.length===count)return values;
 return Array.from({length:count},(_,i)=>{
  const u=i/(count-1)*(values.length-1),lo=Math.floor(u),hi=Math.min(values.length-1,lo+1),t=u-lo,a=values[lo],b=values[hi];
  return Array.isArray(a)?a.map((v,k)=>v*(1-t)+b[k]*t):a*(1-t)+b*t;
 });
}
export function reflectedFreeEdit(before,after,partner){
 if(before.points.length!==after.points.length)throw Error('Guide topology changed.');
 const ds=before.points.map((p,i)=>reflectDelta(after.points[i].map((v,k)=>v-p[k])));
 const sampled=resampleControlValues(ds,partner.points.length);
 return partner.points.map((p,i)=>!i?p:p.map((v,k)=>v+sampled[i][k]));
}
