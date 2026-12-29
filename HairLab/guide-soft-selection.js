// Guide-local proportional editing. Distance follows the original polyline's arc,
// not the screen or Euclidean distance between unrelated folds. Root remains pinned.
export function guideSoftWeights(points,index,reach){
 const w=points.map(()=>0);
 if(!Number.isInteger(index)||index<0||index>=points.length)return w;
 if(index===0){w[0]=1;return w;}
 w[index]=1;
 if(!(reach>0))return w;
 const arc=[0];
 for(let i=1;i<points.length;i++)arc.push(arc.at(-1)+Math.hypot(...points[i].map((v,k)=>v-points[i-1][k])));
 const radius=arc.at(-1)*Math.min(1,reach);
 if(!(radius>0))return w;
 for(let i=1;i<points.length;i++){
  const t=Math.max(0,1-Math.abs(arc[i]-arc[index])/radius);
  w[i]=t*t*(3-2*t);
 }
 return w;
}
export function moveSoftNodes(points,index,target,weights){
 const delta=target.map((v,j)=>v-points[index][j]);
 return points.map((p,i)=>i===0||!weights[i]?p:i===index?target:p.map((v,j)=>v+delta[j]*weights[i]));
}
