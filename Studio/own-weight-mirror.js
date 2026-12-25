// Build a conservative bilateral correspondence in the imported bind geometry,
// never the currently posed surface. Match only reciprocal nearest vertices
// within a small physical tolerance, and reject ties (e.g. overlapping seams).
export const MIN_MIRROR_COVERAGE=.35;
export function buildWeightMirror(v){
 const n=v.length/3;if(!Number.isInteger(n)||!n||n>150000)throw Error('Weight mirror requires a supported bound mesh.');
 let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i++){const a=i%3;if(!Number.isFinite(v[i]))throw Error('Invalid bind mesh.');lo[a]=Math.min(lo[a],v[i]);hi[a]=Math.max(hi[a],v[i])}
 const centre=(lo[0]+hi[0])/2,tol=Math.max(.0002,(hi[1]-lo[1])*.004),seam=tol*.12,tol2=tol*tol;
 const grid=new Map(),nearest=new Int32Array(n).fill(-1),pairs=new Int32Array(n).fill(-1),cell=x=>Math.floor(x/tol),key=(x,y,z)=>x+','+y+','+z;
 for(let i=0;i<n;i++){
  if(Math.abs(v[i*3]-centre)<=seam){nearest[i]=i;continue}
  const k=key(cell(v[i*3]),cell(v[i*3+1]),cell(v[i*3+2]));
  let list=grid.get(k);if(!list){list=[];grid.set(k,list)}list.push(i);
 }
 for(let i=0;i<n;i++){
  if(nearest[i]===i)continue;
  const o=i*3,x=2*centre-v[o],y=v[o+1],z=v[o+2],a=cell(x),b=cell(y),c=cell(z);
  let best=tol2,j=-1,tie=false,ambiguous=false;
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
   const list=grid.get(key(a+dx,b+dy,c+dz));if(!list)continue;
   if(list.length>128){ambiguous=true;continue}
   for(const id of list){
    if((v[id*3]-centre)*(v[o]-centre)>=0)continue;
    const p=id*3,d=(v[p]-x)**2+(v[p+1]-y)**2+(v[p+2]-z)**2;
    if(d<best-1e-12){best=d;j=id;tie=false}else if(j>=0&&Math.abs(d-best)<=1e-12)tie=true;
   }
  }
  if(j>=0&&!tie&&!ambiguous)nearest[i]=j;
 }
 let matched=0,central=0;
 for(let i=0;i<n;i++){const j=nearest[i];if(j>=0&&nearest[j]===i){pairs[i]=j;if(j===i)central++;else matched++}}
 return {pairs,centre,tolerance:tol,coverage:matched/Math.max(1,n-central),matched,central,total:n};
}
// A pair is visited once per dab, even if the brush crosses the midline.
// The stronger source sample wins. A central vertex receives one edit only.
export function mirrorDabGroups(vertices,control,other,mirror){
 if(!mirror)return vertices.map(([i,f])=>[[i,control,f]]);
 const out=[],visited=new Set();
 for(const [i,f] of vertices.slice().sort((a,b)=>b[1]-a[1]||a[0]-b[0])){
  if(visited.has(i))continue;visited.add(i);
  const j=mirror.pairs[i],row=[[i,control,f]];
  if(j>=0&&j!==i&&!visited.has(j)){visited.add(j);row.push([j,other,f])}
  out.push(row);
 }
 return out;
}
