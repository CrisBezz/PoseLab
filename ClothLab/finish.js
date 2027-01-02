// Stitch finishing uses the pinned solver's exact seam particle chains. Equal
// arclength samples are inserted only on existing boundary edges; no surface
// projection, proximity weld or closure of deliberately open garment edges.
export function finishSeams(mesh,raw,{maxGapMm=8,refineArmholes=false,refineMatchedSleeves=false}={}){
 const positions=Array.from(mesh.positions),uvs=Array.from(mesh.uvs),faces=Array.from(mesh.faceGroups,(g,i)=>({g,v:Array.from(mesh.faceIndices.slice(i*3,i*3+3)),u:Array.from(mesh.uvIndices.slice(i*3,i*3+3))}));
 const pairs=[],closed=[],skipped=[],refined=[];
 const lengths=chain=>{const s=[0];for(let i=1;i<chain.length;i++){const a=chain[i-1],b=chain[i],p=raw.pattern_positions_mm;s.push(s.at(-1)+Math.hypot(p[a][0]-p[b][0],p[a][1]-p[b][1]));}const sum=s.at(-1);return sum>0?s.map(x=>x/sum):null};
 const sample=(chain,times,t)=>{let j=times.findIndex(x=>x>=t-1e-10);if(j<0)j=times.length-1;if(Math.abs(times[j]-t)<1e-8)return {v:chain[j]};let a=chain[j-1],b=chain[j],f=(t-times[j-1])/(times[j]-times[j-1]);return {a,b,f};};
 const xyz=x=>x.v!==undefined?positions.slice(x.v*3,x.v*3+3):[0,1,2].map(k=>positions[x.a*3+k]*(1-x.f)+positions[x.b*3+k]*x.f);
 const findEdge=(a,b)=>faces.flatMap((f,i)=>f.v.some((v,j)=>v===a&&f.v[(j+1)%3]===b||v===b&&f.v[(j+1)%3]===a)?[i]:[]);
 const splitMap=new Map();
 function insert(x){
  if(x.v!==undefined)return x.v;
  const k=x.a+'|'+x.b,chain=splitMap.get(k)||[{t:0,v:x.a},{t:1,v:x.b}];let j=chain.findIndex(p=>p.t>x.f);if(j<1)throw Error('Invalid edge sample');
  const l=chain[j-1],h=chain[j],f=(x.f-l.t)/(h.t-l.t),fi=findEdge(l.v,h.v);if(fi.length!==1)throw Error('Seam is not a single boundary edge');
  const old=faces[fi[0]],i=old.v.findIndex((v,j)=>v===l.v&&old.v[(j+1)%3]===h.v||v===h.v&&old.v[(j+1)%3]===l.v),ii=(i+1)%3,kk=(i+2)%3;
  const at=positions.length/3,ut=uvs.length/2,frac=old.v[i]===l.v?f:1-f;
  positions.push(...xyz(x));uvs.push(...[0,1].map(k=>uvs[old.u[i]*2+k]*(1-frac)+uvs[old.u[ii]*2+k]*frac));
  faces[fi[0]]={g:old.g,v:[old.v[i],at,old.v[kk]],u:[old.u[i],ut,old.u[kk]]};faces.push({g:old.g,v:[at,old.v[ii],old.v[kk]],u:[ut,old.u[ii],old.u[kk]]});chain.splice(j,0,{t:x.f,v:at});splitMap.set(k,chain);return at;
 }
 for(const s of raw.sewing){
  const a=raw.seam_lines.find(x=>x.piece===s.piece_a&&x.seam===s.seam_a)?.particles,b0=raw.seam_lines.find(x=>x.piece===s.piece_b&&x.seam===s.seam_b)?.particles,b=s.reverse_b?b0?.slice().reverse():b0;
  if(!a||!b||a.length<2||b.length<2||s.ease||s.release_step!=null){skipped.push(s.id);continue;}
  const ta=lengths(a),tb=lengths(b);if(!ta||!tb){skipped.push(s.id);continue;}
  // Coalesce only numerically coincident samples; retain every true boundary vertex.
  const tt=[...ta,...tb].sort((x,y)=>x-y).filter((x,i,t)=>!i||x-t[i-1]>1e-7);
  let ab=tt.map(t=>[sample(a,ta,t),sample(b,tb,t)]);
  // Only the known authored shirt armhole/cap relations may use this larger
  // geometric repair. Coalesce near-equal normalized samples directly rather
  // than producing tiny boundary triangles between near-duplicate splits.
  const armhole=refineArmholes&&/^armhole-(left|right)-(front|back)$/.test(s.id)&&[s.piece_a,s.piece_b].some(p=>p==='sleeve_left'||p==='sleeve_right');
  const length=chain=>chain.slice(1).reduce((sum,v,i)=>sum+Math.hypot(...raw.pattern_positions_mm[v].map((x,k)=>x-raw.pattern_positions_mm[chain[i]][k])),0);
  const underarm=refineMatchedSleeves&&/^sleeve-(left|right)-underarm$/.test(s.id)&&s.piece_a===s.piece_b&&/^sleeve_(left|right)$/.test(s.piece_a)&&Math.abs(length(a)-length(b))<Math.min(length(a),length(b))*.03;
  if(armhole||underarm){ab=[];let i=0,j=0;while(i<ta.length||j<tb.length){
   if(i<ta.length&&j<tb.length&&Math.abs(ta[i]-tb[j])<.022){ab.push([{v:a[i++]},{v:b[j++]}]);}
   else if(i<ta.length&&(j===tb.length||ta[i]<tb[j])){ab.push([{v:a[i]},sample(b,tb,ta[i])]);i++;}
   else{ab.push([sample(a,ta,tb[j]),{v:b[j]}]);j++;}
  }}

  const gap=Math.max(...ab.map(([a,b])=>Math.hypot(...xyz(a).map((v,k)=>v-xyz(b)[k]))))*1000;
  if(gap>(armhole||underarm?16:maxGapMm)||ab.some(p=>p.some(x=>x.v===undefined&&findEdge(x.a,x.b).length!==1))){skipped.push(s.id);continue;}
  for(const [a,b] of ab)pairs.push([insert(a),insert(b)]);
  closed.push(s.id);if(armhole||underarm)refined.push({id:s.id,gapMm:gap});
 }
 const n=positions.length/3,parent=Array.from({length:n},(_,i)=>i),find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x]}return x};
 for(const [x,y] of pairs){const a=find(x),b=find(y);if(a!==b)parent[b]=a;}
 const map=new Map(),sum=[],cnt=[],idx=new Uint32Array(n);
 for(let i=0;i<n;i++){const k=find(i);if(!map.has(k)){map.set(k,map.size);sum.push([0,0,0]);cnt.push(0)}const j=map.get(k);idx[i]=j;cnt[j]++;for(let k=0;k<3;k++)sum[j][k]+=positions[i*3+k]}
 const output=Float32Array.from(sum.flatMap((p,i)=>p.map(x=>x/cnt[i]))),edgeCount=new Map();
 let maxMoveMm=0;for(let i=0;i<n;i++)maxMoveMm=Math.max(maxMoveMm,1000*Math.hypot(...[0,1,2].map(k=>positions[i*3+k]-output[idx[i]*3+k])));
 if(refineArmholes&&maxMoveMm>9)throw Error('Refined seam would move a boundary particle more than 9 mm');
 for(const f of faces){
  const original=f.v.slice();f.v=f.v.map(x=>idx[x]);if(refineArmholes){
   const area=(p,ix)=>{const [a,b,c]=ix.map(x=>x*3),u=[0,1,2].map(k=>p[b+k]-p[a+k]),v=[0,1,2].map(k=>p[c+k]-p[a+k]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;};
   const before=area(positions,original),after=area(output,f.v);if(after<1e-6&&after<before*.5)throw Error('Refined seam would introduce a submillimetre-square sliver');
  }if(new Set(f.v).size!==3)throw Error('Seam finish would collapse a triangle');
  for(let j=0;j<3;j++){const a=f.v[j],b=f.v[(j+1)%3],k=Math.min(a,b)+'|'+Math.max(a,b),v=(edgeCount.get(k)||0)+1;if(v>2)throw Error('Seam finish would create a non-manifold edge');edgeCount.set(k,v);}
 }
 return {mesh:{...mesh,positions:output,uvs:Float32Array.from(uvs),faceIndices:Uint32Array.from(faces.flatMap(f=>f.v)),uvIndices:Uint32Array.from(faces.flatMap(f=>f.u)),faceGroups:Uint16Array.from(faces.map(f=>f.g)),faceOffsets:Uint32Array.from({length:faces.length+1},(_,i)=>i*3)},closed,skipped,refined,maxMoveMm,vertexMap:idx,merged:n-map.size,added:n-mesh.positions.length/3};
}
