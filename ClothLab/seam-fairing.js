// Geometric sleeve transition finishing, not a shader trick. Consistent face
// winding and bounded local vertex relaxation on actual welded armhole rings.
import {bodyTree,nearestSurface,penetrationReport} from './diagnostics.js?v=C7.0';
const xyz=(p,i)=>[p[i*3],p[i*3+1],p[i*3+2]],sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a);
function topology(m){
 const n=m.positions.length/3,edges=new Map(),adj=Array.from({length:n},()=>[]),boundary=new Set(),seam=new Set(),links=Array.from({length:m.faceGroups.length},()=>[]);
 for(let i=0;i<m.faceIndices.length;i+=3){const f=i/3,a=Array.from(m.faceIndices.slice(i,i+3));for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],key=Math.min(u,v)+'|'+Math.max(u,v);if(!edges.has(key)){const l=length(sub(xyz(m.positions,u),xyz(m.positions,v)));adj[u].push([v,l]);adj[v].push([u,l]);edges.set(key,{u,v,faces:[]});}edges.get(key).faces.push({f,dir:u<v?1:-1});}}
 for(const e of edges.values()){if(e.faces.length===1){boundary.add(e.u);boundary.add(e.v)}else if(e.faces.length===2){const [a,b]=e.faces;const flip=a.dir===b.dir?1:0;links[a.f].push([b.f,flip]);links[b.f].push([a.f,flip]);if(m.faceGroups[a.f]!==m.faceGroups[b.f]&&Math.max(m.faceGroups[a.f],m.faceGroups[b.f])>=2){seam.add(e.u);seam.add(e.v);e.seam=true}}else throw Error('Seam fairing requires manifold edges.');}
 return {edges,adj,boundary,seam,links};
}
export function orientWelded(m){
 const {links,edges}=topology(m),flips=new Int8Array(links.length).fill(-1),faces=m.faceIndices.slice(),uv=m.uvIndices.slice();let count=0;
 for(let f=0;f<links.length;f++)if(flips[f]<0){flips[f]=0;const stack=[f];while(stack.length){const i=stack.pop();for(const [j,flip] of links[i]){const want=flips[i]^flip;if(flips[j]<0){flips[j]=want;stack.push(j)}else if(flips[j]!==want)throw Error('Welded patch is not orientable.');}}}
 for(let i=0;i<flips.length;i++)if(flips[i]){const a=i*3+1,b=i*3+2;[faces[a],faces[b]]=[faces[b],faces[a]];[uv[a],uv[b]]=[uv[b],uv[a]];count++;}
 return {mesh:{...m,faceIndices:faces,uvIndices:uv},flipped:count,wrongEdges:[...edges.values()].filter(e=>e.faces.length===2&&e.faces[0].dir===e.faces[1].dir).length};
}
export function seamAngles(m,t=topology(m)){
 const normals=Array.from({length:m.faceGroups.length},(_,i)=>{const [a,b,c]=Array.from(m.faceIndices.slice(i*3,i*3+3),j=>xyz(m.positions,j));const n=cross(sub(b,a),sub(c,a)),l=length(n);return n.map(x=>x/l);});
 const d=[];for(const e of t.edges.values())if(e.seam){const [a,b]=e.faces.map(x=>normals[x.f]);d.push(Math.acos(Math.min(1,Math.max(-1,dot(a,b))))*180/Math.PI)}d.sort((a,b)=>a-b);
 return {count:d.length,mean:d.reduce((a,v)=>a+v,0)/Math.max(d.length,1),p95:d[Math.floor((d.length-1)*.95)]||0,max:d.at(-1)||0,over90:d.filter(x=>x>90).length,over135:d.filter(x=>x>135).length};
}
export function fairArmholes(mesh,body,indices,{radius=.09,passes=40,move=.035,alpha=.45,beta=0}={}){
 const started=performance.now(),oriented=orientWelded(mesh),m=oriented.mesh,t=topology(m),rest=m.positions,p=rest.slice(),n=p.length/3,tree=bodyTree(body,indices);
 if(mesh.faceGroups.length>5000||t.seam.size<2)throw Error('Seam fairing requires a supported shirt and at most 5000 triangles.');
 const before=seamAngles(m,t),ds=new Float64Array(n).fill(Infinity),done=new Uint8Array(n);for(const v of t.seam)ds[v]=0;
 for(let k=0;k<n;k++){let v=-1,d=radius;for(let i=0;i<n;i++)if(!done[i]&&ds[i]<d){v=i;d=ds[i]}if(v<0)break;done[v]=1;for(const [w,l] of t.adj[v])ds[w]=Math.min(ds[w],d+l)}
 const weights=Float64Array.from(ds,(d,i)=>t.boundary.has(i)||d>=radius?0:(1-d/radius)**1.5),active=Array.from({length:n},(_,i)=>i).filter(i=>weights[i]>0);const patches=[];for(let i=0;i<m.faceIndices.length;i+=3){const f=Array.from(m.faceIndices.slice(i,i+3));if(f.some(v=>weights[v]>0))patches.push(f)}
 if(active.length>800||patches.length>1800)throw Error('Seam fairing patch exceeds bounded work budget.');
 function smooth(factor){
  const q=p.slice();for(const i of active){const a=xyz(q,i),avg=[0,0,0];let sum=0;for(const [j,l] of t.adj[i]){const w=1/Math.max(.006,l);sum+=w;for(let k=0;k<3;k++)avg[k]+=q[j*3+k]*w;}if(!sum)continue;for(let k=0;k<3;k++)p[i*3+k]+=factor*weights[i]*(avg[k]/sum-a[k]);}
 }
 function clamp(i){const delta=sub(xyz(p,i),xyz(rest,i)),l=length(delta);if(l>move)for(let k=0;k<3;k++)p[i*3+k]=rest[i*3+k]+delta[k]*move/l;}
 function contact(ids,w){const q=[0,0,0];for(let j=0;j<ids.length;j++)for(let k=0;k<3;k++)q[k]+=p[ids[j]*3+k]*w[j];const s=nearestSurface(q,tree);if(s.distance>=.002||!s.normal||!s.point)return;
 const den=ids.reduce((a,i,j)=>a+weights[i]*w[j]**2,0);if(!den)return;const delta=q.map((v,k)=>s.point[k]+s.normal[k]*.002-v);
 for(let j=0;j<ids.length;j++){const v=ids[j],f=weights[v]*w[j]/den;for(let k=0;k<3;k++)p[v*3+k]+=Math.max(-.004,Math.min(.004,delta[k]*f));}
 }
 for(let pass=0;pass<passes;pass++){smooth(alpha);if(beta)smooth(beta);for(const i of active){clamp(i);contact([i],[1]);}if(pass%3===0)for(const f of patches)contact(f,[1/3,1/3,1/3]);}
 for(let pass=0;pass<4;pass++){for(const f of patches)for(let j=0;j<=4;j++)for(let k=0;k<=4-j;k++)contact(f,[j/4,k/4,(4-j-k)/4]);for(const i of active)contact([i],[1]);}
 const output={...m,positions:p},after=seamAngles(output,t),diagnostic=penetrationReport(body,indices,p,m.faceIndices,{tree});
 let maxMoveMm=0,minArea=Infinity,stretchMin=Infinity,stretchMax=0;for(const i of active)maxMoveMm=Math.max(maxMoveMm,length(sub(xyz(p,i),xyz(rest,i)))*1000);
 for(const {u,v} of t.edges.values())if(weights[u]||weights[v]){const old=length(sub(xyz(rest,u),xyz(rest,v))),now=length(sub(xyz(p,u),xyz(p,v)));if(old>1e-8){stretchMin=Math.min(stretchMin,now/old);stretchMax=Math.max(stretchMax,now/old);}}
 for(const f of patches){const [a,b,c]=f.map(i=>xyz(p,i)),area=length(cross(sub(b,a),sub(c,a)))/2*1e6;minArea=Math.min(minArea,area);}
 const crossingsBefore=seamCrossings(m,radius+.02,m),crossingsAfter=seamCrossings(output,radius+.02,m);
 let denseCount=0,newInward=0,deepest=0;
 for(const f of patches)for(let j=0;j<=4;j++)for(let k=0;k<=4-j;k++){
  const w=[j/4,k/4,(4-j-k)/4],point=q=>[0,1,2].map(k=>f.reduce((a,i,l)=>a+q[i*3+k]*w[l],0));
  const a=nearestSurface(point(rest),tree).distance,b=nearestSurface(point(p),tree).distance;denseCount++;
  if(b<Math.min(-.0002,a-.0002))newInward++;deepest=Math.max(deepest,-b);
 }
 const valid=maxMoveMm<=36&&minArea>=1&&stretchMin>=.15&&stretchMax<=3&&newInward===0&&after.mean<before.mean*.8&&after.over135<=before.over135&&crossingsAfter<=crossingsBefore;
 return {mesh:output,before,after,flipped:oriented.flipped,wrongEdges:oriented.wrongEdges,maxMoveMm,minArea,stretchMin,stretchMax,diagnostic,active:active.length,patches:patches.length,crossingsBefore,crossingsAfter,denseCount,newInward,deepest,valid,elapsedMs:performance.now()-started};
}
// Local exact non-coplanar triangle intersection check (strict interior
// segment/triangle crossings); excludes neighbouring triangles sharing an
// edge. Coplanar overlap/continuous motion are not classified by this test.
export function seamCrossings(m,radius=.1,reference=m){
 const t=topology(reference),n=m.positions.length/3,near=new Uint8Array(n),seeds=[...t.seam];
 for(let i=0;i<n;i++){const a=xyz(reference.positions,i);if(seeds.some(j=>length(sub(a,xyz(reference.positions,j)))<radius))near[i]=1}
 const faces=Array.from({length:m.faceGroups.length},(_,i)=>{const ids=Array.from(m.faceIndices.slice(i*3,i*3+3)),p=ids.map(v=>xyz(m.positions,v));return {ids,p,lo:[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),hi:[0,1,2].map(k=>Math.max(...p.map(v=>v[k]))),near:ids.some(v=>near[v])}});
 function intersect(a,b,tri){
  const [v0,v1,v2]=tri,dir=sub(b,a),e1=sub(v1,v0),e2=sub(v2,v0),h=cross(dir,e2),det=dot(e1,h);if(Math.abs(det)<1e-12)return false;
  const inv=1/det,s=sub(a,v0),u=dot(s,h)*inv;if(u<=1e-5||u>=1-1e-5)return false;const q=cross(s,e1),v=dot(dir,q)*inv;if(v<=1e-5||u+v>=1-1e-5)return false;const r=dot(e2,q)*inv;return r>1e-5&&r<1-1e-5;
 }
 let pairs=0;for(let i=0;i<faces.length;i++){const a=faces[i];for(let j=i+1;j<faces.length;j++){const b=faces[j];if(!a.near&&!b.near||a.ids.filter(v=>b.ids.includes(v)).length>=2||a.lo.some((v,k)=>v>b.hi[k]||b.lo[k]>a.hi[k]))continue;let hit=false;for(let k=0;k<3&&!hit;k++)hit=intersect(a.p[k],a.p[(k+1)%3],b.p)||intersect(b.p[k],b.p[(k+1)%3],a.p);if(hit)pairs++;}}
 return pairs;
}
