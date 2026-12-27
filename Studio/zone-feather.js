// Feather the display alpha along actual triangle neighbours. Keep all pick
// ownership and measured morph coefficients exactly unchanged. No spreading
// a colour into another region or beyond the original compact target.
export function featherZoneMap(targets,triangles,passes=2){
 const {owner,visible}=targets,n=visible.length;
 let alpha=visible.slice();
 const degrees=new Uint32Array(n),inside=new Uint32Array(n);
 for(let i=0;i<triangles.length;i+=3){for(let k=0;k<3;k++){const u=triangles[i+k],v=triangles[i+(k+1)%3];degrees[u]++;degrees[v]++;if(owner[u]&&owner[u]===owner[v]&&visible[u]>0&&visible[v]>0){inside[u]++;inside[v]++}}}
 for(let pass=0;pass<passes;pass++){
  const sums=new Float32Array(n);
  for(let i=0;i<triangles.length;i+=3){for(let k=0;k<3;k++){const u=triangles[i+k],v=triangles[i+(k+1)%3];if(owner[u]&&owner[u]===owner[v]&&visible[u]>0&&visible[v]>0){sums[u]+=alpha[v];sums[v]+=alpha[u]}}}
  const next=new Float32Array(n);
  for(let i=0;i<n;i++)if(visible[i]>0){const ratio=inside[i]/Math.max(1,degrees[i]),smooth=.55*alpha[i]+.45*sums[i]/Math.max(1,degrees[i]);next[i]=Math.min(visible[i],smooth*(.42+.58*ratio))}
  alpha=next;
 }
 return alpha;
}
