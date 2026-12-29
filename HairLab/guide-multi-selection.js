// H25: freeze world-space influence on neighbouring guides at pointer-down.
// Only the primary curve uses its original arc-length weights (H23).
import {guideSoftWeights} from './guide-soft-selection.js?v=H23.0';
export function multiGuideWeights(guides,primary,index,reach,radius,{scope='layer',hidden=[]}={}){
 const result=new Map();
 if(!primary||index<=0||index>=primary.points.length||reach<=0||!(radius>0))return result;
 result.set(primary.id,guideSoftWeights(primary.points,index,reach));
 const origin=primary.points[index],r=radius*reach;
 for(const g of guides){
  if(g.id===primary.id||hidden.includes(g.group)||(scope==='layer'&&g.group!==primary.group))continue;
  const weights=g.points.map((p,i)=>{
   if(!i)return 0;
   const t=Math.max(0,1-Math.hypot(p[0]-origin[0],p[1]-origin[1],p[2]-origin[2])/r);
   return t*t*(3-2*t);
  });
  if(weights.some(w=>w>0))result.set(g.id,weights);
 }
 return result;
}
export function moveWeightedGuide(points,delta,weights){
 return points.map((p,i)=>!i||!weights[i]?p:p.map((v,j)=>v+delta[j]*weights[i]));
}
