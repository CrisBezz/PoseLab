// Pose-aware dressing: use the real standing Muslin drape as the garment
// source, then transport it over the same-index GNM surface. This is a
// bounded geometric finish, not a replacement for the Muslin sewing solver.
import {bodyTree,nearestSurface,penetrationReport} from './diagnostics.js?v=C10.0';
const point=(p,i)=>[p[i*3],p[i*3+1],p[i*3+2]],sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const l=Math.hypot(...v);return l>1e-10?v.map(x=>x/l):null};
function basis(a,b,c){const x=unit(sub(b,a)),z=unit(cross(sub(b,a),sub(c,a)));return x&&z?[x,cross(z,x),z]:null}
export function poseDelta(positions,neutral,offset=[0,0,0]){let max=0,sum=0,n=positions.length/3;for(let i=0;i<n;i++){let d=0;for(let k=0;k<3;k++)d+=(positions[i*3+k]-neutral[i*3+k]-offset[k])**2;max=Math.max(max,d);sum+=d}return {max:Math.sqrt(max),rms:Math.sqrt(sum/n)}}
export function fitPose(mesh,sourceBody,targetBody,indices,{pins=[],sourceTree=bodyTree(sourceBody,indices),targetTree=bodyTree(targetBody,indices),iterations=36,contactOnly=false}={}){
 const rest=mesh.positions,p=rest.slice(),n=p.length/3,anchors=p.slice(),locked=new Set(pins),edges=new Map(),adj=Array.from({length:n},()=>[]),faces=mesh.faceIndices;
 if(!contactOnly)for(let i=0;i<n;i++){
  const pos=point(rest,i),s=nearestSurface(pos,sourceTree),ids=s.indices;
  if(!ids)throw Error('Missing body correspondence.');
  const [a,b,c]=ids.map(j=>point(sourceBody,j)),[A,B,C]=ids.map(j=>point(targetBody,j)),f=basis(a,b,c),g=basis(A,B,C);
  if(!f||!g)throw Error('Degenerate pose correspondence.');
  const ab=sub(b,a),ac=sub(c,a),v=sub(s.point,a),d00=dot(ab,ab),d01=dot(ab,ac),d11=dot(ac,ac),d20=dot(v,ab),d21=dot(v,ac),den=d00*d11-d01*d01;
  if(den<1e-20)throw Error('Degenerate source surface.');
  const u=(d11*d20-d01*d21)/den,w=(d00*d21-d01*d20)/den,delta=sub(pos,s.point),local=f.map(x=>dot(delta,x));
  for(let k=0;k<3;k++)anchors[i*3+k]=A[k]+u*(B[k]-A[k])+w*(C[k]-A[k])+local.reduce((s,x,j)=>s+x*g[j][k],0);
 }
 for(let i=0;i<faces.length;i+=3)for(let j=0;j<3;j++){
  const a=faces[i+j],b=faces[i+(j+1)%3],key=Math.min(a,b)+'|'+Math.max(a,b);if(edges.has(key))continue;
  const l=Math.hypot(...sub(point(rest,a),point(rest,b)));edges.set(key,{a,b,l});adj[a].push(b);adj[b].push(a);
 }
 // Smooth only the transferred displacement a little, across welded edges.
 if(!contactOnly)for(let iter=0;iter<3;iter++){const start=anchors.slice();for(let i=0;i<n;i++)if(!locked.has(i)&&adj[i].length)for(let k=0;k<3;k++){const idx=i*3+k,mean=adj[i].reduce((s,j)=>s+start[j*3+k]-rest[j*3+k],0)/adj[i].length;anchors[idx]=rest[idx]+.65*(start[idx]-rest[idx])+.35*mean}}
 p.set(anchors);
 function contact(ids,weights){const q=[0,0,0];for(let j=0;j<ids.length;j++)for(let k=0;k<3;k++)q[k]+=p[ids[j]*3+k]*weights[j];const s=nearestSurface(q,targetTree);if(s.distance>=(contactOnly?-.0004:.002)||!s.point)return;
  const den=ids.reduce((sum,i,j)=>sum+(locked.has(i)?0:weights[j]**2),0);if(den<=0)return;
  const delta=q.map((x,k)=>s.point[k]+(contactOnly?.0015:.002)*s.normal[k]-x);
  for(let j=0;j<ids.length;j++)if(!locked.has(ids[j])){
   const i=ids[j],offset=i*3,w=weights[j]/den;
   for(let k=0;k<3;k++)p[offset+k]+=Math.max(-.025,Math.min(.025,delta[k]*w));
   if(contactOnly){const d=sub(point(p,i),point(rest,i)),l=Math.hypot(...d);if(l>.045)for(let k=0;k<3;k++)p[offset+k]=rest[offset+k]+d[k]*.045/l;}
  }
 }
 for(let iter=0;iter<iterations;iter++){
  for(let i=0;i<n;i++)if(!locked.has(i))for(let k=0;k<3;k++)p[i*3+k]+=(anchors[i*3+k]-p[i*3+k])*(contactOnly?.012:.045);
  for(const {a,b,l} of edges.values()){
   const A=a*3,B=b*3,dx=p[B]-p[A],dy=p[B+1]-p[A+1],dz=p[B+2]-p[A+2],d=Math.hypot(dx,dy,dz),wa=locked.has(a)?0:1,wb=locked.has(b)?0:1;
   if(d<1e-9||wa+wb===0)continue;const s=(d-l)/d*.82/(wa+wb);
   for(let k=0;k<3;k++){const v=[dx,dy,dz][k]*s;p[A+k]+=v*wa;p[B+k]-=v*wb}
  }
  for(let i=0;i<n;i++)contact([i],[1]);
  if(iter%2===0||iter===iterations-1)for(let i=0;i<faces.length;i+=3){const f=Array.from(faces.subarray(i,i+3));contact(f,[1/3,1/3,1/3]);if(iter>iterations*.7)for(let j=0;j<3;j++)contact([f[j],f[(j+1)%3]],[.5,.5]);}
 }
 // Final clearance-only sweeps, using quarter-triangle samples, keep
 // the actual posed surface as the collision reference.
 for(let pass=0;pass<12;pass++){
  for(let i=0;i<faces.length;i+=3){const f=Array.from(faces.subarray(i,i+3));for(let j=0;j<=4;j++)for(let k=0;k<=4-j;k++){if(j===4||k===4||j+k===0)continue;contact(f,[j/4,k/4,1-(j+k)/4]);}}
  for(let i=0;i<n;i++)contact([i],[1]);
 }
 const diagnostic=penetrationReport(targetBody,indices,p,faces,{tree:targetTree});
 let stretch=0,max=0;for(const {a,b,l} of edges.values()){if(l<1e-6)continue;const q=Math.abs(Math.hypot(...sub(point(p,a),point(p,b)))/l-1);stretch+=q;max=Math.max(max,q)}
 let maxMove=0,slivers=0;
 for(let i=0;i<n;i++)maxMove=Math.max(maxMove,Math.hypot(...sub(point(p,i),point(rest,i))));
 function area(v,a,b,c){return .5*Math.hypot(...cross(sub(point(v,b),point(v,a)),sub(point(v,c),point(v,a))))}
 for(let i=0;i<faces.length;i+=3){const [a,b,c]=faces.subarray(i,i+3),old=area(rest,a,b,c),now=area(p,a,b,c);if(now<1e-6&&now<old*.5)slivers++;}
 if(p.some(x=>!Number.isFinite(x)))throw Error('Pose placement generated non-finite positions.');
 return {mesh:{...mesh,positions:p},diagnostic,meanEdgeError:stretch/edges.size,maxEdgeError:max,maxMoveMm:maxMove*1000,slivers};
}
