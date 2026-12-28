// Transfer actual GNM skin influences to an arbitrary aligned triangle/quad
// surface. The original GNM rig remains the animation owner. Nothing is
// remeshed; bake the change relative to the exact bind-pose joint transforms.
import * as T from './vendor/three.module.js';
import {solveIK,vectorAt} from './pose.js?v=P51.0';
export const OWN_K=8;
const clamp=T.MathUtils.clamp,finite=a=>a.every(Number.isFinite);
export function bounds(v){
 let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i++){let k=i%3;lo[k]=Math.min(lo[k],v[i]);hi[k]=Math.max(hi[k],v[i])}
 return {lo,hi,size:hi.map((x,i)=>x-lo[i]),center:hi.map((x,i)=>(x+lo[i])/2)};
}
export function transformVertices(src,matrix,out=new Float32Array(src.length)){
 const e=matrix.elements;for(let i=0;i<src.length;i+=3){const x=src[i],y=src[i+1],z=src[i+2];out[i]=e[0]*x+e[4]*y+e[8]*z+e[12];out[i+1]=e[1]*x+e[5]*y+e[9]*z+e[13];out[i+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}
 return out;
}
export function makeAlignment(source,driver,{up='y',yaw=0,relativeScale=1,offset=[0,0,0]}={}){
 if(!['y','z'].includes(up)||![0,90,180,270].includes(+yaw)||!Number.isFinite(relativeScale)||relativeScale<.5||relativeScale>1.5||offset.length!==3||!finite(offset)||offset.some(x=>Math.abs(x)>.5))throw Error('Invalid alignment settings.');
 const r=new T.Matrix4().makeRotationY(+yaw*Math.PI/180);if(up==='z')r.multiply(new T.Matrix4().makeRotationX(-Math.PI/2));
 const src=bounds(transformVertices(source,r)),dst=bounds(driver);
 if(src.size[1]<1e-6||dst.size[1]<1e-6)throw Error('Mesh has no usable upright height.');
 const scale=dst.size[1]/src.size[1]*relativeScale;
 const tr=[dst.center[0]-scale*src.center[0]+offset[0],dst.lo[1]-scale*src.lo[1]+offset[1],dst.center[2]-scale*src.center[2]+offset[2]];
 const matrix=new T.Matrix4().makeTranslation(...tr).multiply(new T.Matrix4().makeScale(scale,scale,scale)).multiply(r);
 return {matrix:matrix.toArray(),settings:{up,yaw:+yaw,relativeScale,offset:[...offset]},scale,height:dst.size[1]};
}
export function alignmentMatrix(a){
 if(!a||!Array.isArray(a.matrix)||a.matrix.length!==16||!finite(a.matrix)||!Number.isFinite(a.height)||a.height<=0)throw Error('Invalid saved alignment.');
 const matrix=new T.Matrix4().fromArray(a.matrix),e=matrix.elements;
 // Accept only finite positive uniform-scale rigid alignment (no shear).
 const x=new T.Vector3(e[0],e[1],e[2]),y=new T.Vector3(e[4],e[5],e[6]),z=new T.Vector3(e[8],e[9],e[10]),l=x.length();
 if(l<1e-12||Math.abs(l-y.length())>l*1e-5||Math.abs(l-z.length())>l*1e-5||Math.abs(x.dot(y))+Math.abs(x.dot(z))+Math.abs(y.dot(z))>l*l*1e-5||matrix.determinant()<=0||Math.abs(e[3])+Math.abs(e[7])+Math.abs(e[11])+Math.abs(e[15]-1)>1e-6)throw Error('Invalid saved similarity transform.');
 return matrix;
}
// Fit rough distal wrist targets from the outer silhouette. Optional assisted
// guess only; actual existing IK, editable pose and comparison guide remain.
export function fitDriverWrists(s,state,aligned){
 s.evaluate(state.identity,state.expression,state.rotations,state.translation);const hips=vectorAt(s.worldT,s.jointMap.hips),head=vectorAt(s.worldT,s.jointMap.head),h=bounds(aligned).size[1],report=[];
 for(const side of ['left','right']){
  const sign=side==='left'?1:-1,shoulder=vectorAt(s.worldT,s.jointMap[side+'_arm']),wrist=vectorAt(s.worldT,s.jointMap[side+'_hand']),tip=vectorAt(s.worldT,s.jointMap[side+'_hand_middle_4']),candidates=[];
  let ext=-Infinity;
  for(let i=0;i<aligned.length;i+=3){const x=sign*(aligned[i]-hips.x),y=aligned[i+1];if(x>h*.17&&y>hips.y-h*.1&&y<head.y+h*.04)ext=Math.max(ext,x)}
  if(!Number.isFinite(ext)){report.push({side,matched:false});continue}
  for(let i=0;i<aligned.length;i+=3){const x=sign*(aligned[i]-hips.x),y=aligned[i+1];if(x>ext-h*.026&&y>hips.y-h*.1&&y<head.y+h*.04)candidates.push(new T.Vector3().fromArray(aligned,i))}
  if(candidates.length<4){report.push({side,matched:false});continue}
  const handEnd=candidates.reduce((a,p)=>a.add(p),new T.Vector3()).multiplyScalar(1/candidates.length);
  const dir=handEnd.clone().sub(shoulder);if(dir.length()<h*.14){report.push({side,matched:false});continue}
  const wanted=handEnd.clone().addScaledVector(dir.normalize(),-wrist.distanceTo(tip)*.85);
  const residual=solveIK(s,state,s.jointMap[side+'_hand'],wanted);report.push({side,matched:true,residual});
 }
 return report;
}
// Closest point to triangle (project in-plane, otherwise nearest edge).
// Scalar arithmetic avoids allocating vectors per BVH leaf.
function closest(px,py,pz,v,ia,ib,ic,result){
 const ax=v[ia],ay=v[ia+1],az=v[ia+2],bx=v[ib],by=v[ib+1],bz=v[ib+2],cx=v[ic],cy=v[ic+1],cz=v[ic+2];
 const abx=bx-ax,aby=by-ay,abz=bz-az,acx=cx-ax,acy=cy-ay,acz=cz-az,dx=px-ax,dy=py-ay,dz=pz-az;
 const aa=abx*abx+aby*aby+abz*abz,bb=acx*acx+acy*acy+acz*acz,ab=abx*acx+aby*acy+abz*acz,pab=dx*abx+dy*aby+dz*abz,pac=dx*acx+dy*acy+dz*acz,den=aa*bb-ab*ab;
 if(den>1e-24){
  const u=(pab*bb-pac*ab)/den,w=(pac*aa-pab*ab)/den;
  if(u>=0&&w>=0&&u+w<=1){const x=dx-u*abx-w*acx,y=dy-u*aby-w*acy,z=dz-u*abz-w*acz;result[0]=x*x+y*y+z*z;result[1]=1-u-w;result[2]=u;result[3]=w;return}
 }
 let t=aa>1e-24?clamp(pab/aa,0,1):0,x=dx-t*abx,y=dy-t*aby,z=dz-t*abz;
 let best=x*x+y*y+z*z,wa=1-t,wb=t,wc=0;
 t=bb>1e-24?clamp(pac/bb,0,1):0;x=dx-t*acx;y=dy-t*acy;z=dz-t*acz;
 let dist=x*x+y*y+z*z;if(dist<best){best=dist;wa=1-t;wb=0;wc=t}
 const ex=cx-bx,ey=cy-by,ez=cz-bz,rx=px-bx,ry=py-by,rz=pz-bz,l=ex*ex+ey*ey+ez*ez;
 t=l>1e-24?clamp((rx*ex+ry*ey+rz*ez)/l,0,1):0;x=rx-t*ex;y=ry-t*ey;z=rz-t*ez;dist=x*x+y*y+z*z;
 if(dist<best){best=dist;wa=0;wb=1-t;wc=t}
 result[0]=best;result[1]=wa;result[2]=wb;result[3]=wc;
}
export class TriangleNearest{
 constructor(v,tri){
  this.v=v;this.tri=tri;const n=tri.length/3,centers=new Float32Array(n*3),mins=new Float32Array(n*3),maxs=new Float32Array(n*3);
  for(let f=0;f<n;f++)for(let k=0;k<3;k++){const a=v[tri[f*3]*3+k],b=v[tri[f*3+1]*3+k],c=v[tri[f*3+2]*3+k];mins[f*3+k]=Math.min(a,b,c);maxs[f*3+k]=Math.max(a,b,c);centers[f*3+k]=(a+b+c)/3}
  function build(ids){
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],centLo=[Infinity,Infinity,Infinity],centHi=[-Infinity,-Infinity,-Infinity];
   for(const f of ids)for(let k=0;k<3;k++){let ix=f*3+k;lo[k]=Math.min(lo[k],mins[ix]);hi[k]=Math.max(hi[k],maxs[ix]);centLo[k]=Math.min(centLo[k],centers[ix]);centHi[k]=Math.max(centHi[k],centers[ix])}
   if(ids.length<=12)return {lo,hi,ids};
   const spans=centHi.map((x,k)=>x-centLo[k]),axis=spans.indexOf(Math.max(...spans));ids.sort((a,b)=>centers[a*3+axis]-centers[b*3+axis]||a-b);
   const mid=ids.length>>1;return {lo,hi,left:build(ids.slice(0,mid)),right:build(ids.slice(mid))}
  }
  this.root=build(Array.from({length:n},(_,i)=>i));this.scratch=new Float64Array(4);
 }
 query(x,y,z){
  const p=[x,y,z],q=this.scratch,tri=this.tri,v=this.v;let best=Infinity,face=-1,w=[0,0,0];
  function box(n){let d=0;for(let k=0;k<3;k++){const x=p[k]<n.lo[k]?n.lo[k]-p[k]:p[k]>n.hi[k]?p[k]-n.hi[k]:0;d+=x*x}return d}
  function visit(n){if(box(n)>best)return;if(n.ids){for(const f of n.ids){closest(x,y,z,v,tri[f*3]*3,tri[f*3+1]*3,tri[f*3+2]*3,q);if(q[0]<best||(q[0]===best&&f<face)){best=q[0];face=f;w[0]=q[1];w[1]=q[2];w[2]=q[3]}}}
   else if(box(n.left)<=box(n.right)){visit(n.left);visit(n.right)}else{visit(n.right);visit(n.left)}
  }visit(this.root);if(face<0)throw Error('No reference triangle.');
  return {indices:tri.subarray(face*3,face*3+3),bary:w,distance:Math.sqrt(best)};
 }
}
function putWeights(outJ,outW,i,sums){
 const list=[];for(let k=0;k<sums.length;k++)if(sums[k]>1e-8)list.push([k,sums[k]]);
 list.sort((a,b)=>b[1]-a[1]||a[0]-b[0]);const top=list.slice(0,OWN_K),total=top.reduce((s,x)=>s+x[1],0);if(!(total>0))throw Error('Empty transferred skin weights.');
 for(let k=0;k<OWN_K;k++){outJ[i*OWN_K+k]=top[k]?.[0]??0;outW[i*OWN_K+k]=(top[k]?.[1]??0)/total}
}
export function transferWeights({target,reference,triangles,skinJ,skinW,height,faces,offsets,smooth=true},progress=()=>{}){
 const n=target.length/3,tree=new TriangleNearest(reference,triangles),joints=new Uint8Array(n*OWN_K),weights=new Float32Array(n*OWN_K),distances=new Float32Array(n),sums=new Float64Array(88);
 const limit=height*.05;let matched=0,total=0,max=0;
 for(let i=0;i<n;i++){
  const hit=tree.query(target[i*3],target[i*3+1],target[i*3+2]);distances[i]=hit.distance;total+=hit.distance;max=Math.max(max,hit.distance);if(hit.distance<=limit)matched++;
  sums.fill(0);
  for(let corner=0;corner<3;corner++)for(let k=0;k<5;k++){const o=hit.indices[corner]*5+k;sums[skinJ[o]]+=skinW[o]*hit.bary[corner]}
  putWeights(joints,weights,i,sums);if(i%1500===0)progress(i/n*.9);
 }
 // One bounded topology-neighbour pass. This affects weights only, never
 // mesh coordinates, and can be disabled for sharply defined small parts.
 if(smooth&&faces&&offsets){
  // Compressed typed adjacency keeps dense meshes bounded, preserving
  // the original neighbour order and per-vertex unique-edge smoothing.
  const starts=new Uint32Array(n+1);
  for(let f=0;f<offsets.length-1;f++)for(let k=offsets[f];k<offsets[f+1];k++){
   const a=faces[k],b=faces[k+1===offsets[f+1]?offsets[f]:k+1];if(a!==b){starts[a+1]++;starts[b+1]++}
  }
  for(let i=1;i<starts.length;i++)starts[i]+=starts[i-1];
  const adjacent=new Uint32Array(starts[n]),cursor=starts.slice(0,n),seen=new Uint32Array(n);
  for(let f=0;f<offsets.length-1;f++)for(let k=offsets[f];k<offsets[f+1];k++){
   const a=faces[k],b=faces[k+1===offsets[f+1]?offsets[f]:k+1];if(a!==b){adjacent[cursor[a]++]=b;adjacent[cursor[b]++]=a}
  }
  const nextJ=joints.slice(),nextW=weights.slice();
  for(let i=0;i<n;i++){
   if(starts[i]===starts[i+1]||distances[i]>limit*2)continue;
   let count=0,stamp=i*2+1;
   for(let k=starts[i];k<starts[i+1];k++){const j=adjacent[k];if(seen[j]!==stamp){seen[j]=stamp;count++}}
   if(!count)continue;sums.fill(0);
   for(let k=0;k<OWN_K;k++)sums[joints[i*OWN_K+k]]+=weights[i*OWN_K+k]*.75;
   const factor=.25/count;stamp++;
   for(let l=starts[i];l<starts[i+1];l++){const j=adjacent[l];if(seen[j]===stamp)continue;seen[j]=stamp;for(let k=0;k<OWN_K;k++)sums[joints[j*OWN_K+k]]+=weights[j*OWN_K+k]*factor}
   putWeights(nextJ,nextW,i,sums);if(i%3000===0)progress(.9+.1*i/n);
  }joints.set(nextJ);weights.set(nextW);
 }
 const sorted=Float32Array.from(distances).sort();progress(1);
 return {joints,weights,distances,report:{coverage:matched/n,mean:total/n,max,p95:sorted[Math.floor((n-1)*.95)],height,count:n}};
}
export function bindTransforms(s){
 return {rotations:new Float64Array(s.rigR),translations:new Float64Array(s.skinT)};
}
export function sameBind(s,b){
 return s.rigR.every((v,i)=>v===b.rotations[i])&&s.skinT.every((v,i)=>v===b.translations[i]);
}
export function skinOwn(rest,binding,s,out=new Float32Array(rest.length)){
 const {joints,weights,rotations,translations}=binding;if(sameBind(s,binding)){out.set(rest);return out}
 const r=new Float64Array(88*9),t=new Float64Array(88*3);
 for(let d=0;d<88;d++){
  let j=d*9,k=d*3;
  // Current transform times inverse of the bind transform (R is orthogonal).
  for(let u=0;u<3;u++)for(let v=0;v<3;v++){r[j+u*3+v]=s.rigR[j+u*3]*rotations[j+v*3]+s.rigR[j+u*3+1]*rotations[j+v*3+1]+s.rigR[j+u*3+2]*rotations[j+v*3+2]}
  for(let u=0;u<3;u++)t[k+u]=s.skinT[k+u]-r[j+u*3]*translations[k]-r[j+u*3+1]*translations[k+1]-r[j+u*3+2]*translations[k+2];
 }
 for(let i=0;i<rest.length/3;i++){
  const o=i*3,x=rest[o],y=rest[o+1],z=rest[o+2];let a=0,b=0,c=0;
  for(let k=0;k<OWN_K;k++){const w=weights[i*OWN_K+k];if(!w)continue;const d=joints[i*OWN_K+k],j=d*9,h=d*3;
   a+=w*(r[j]*x+r[j+1]*y+r[j+2]*z+t[h]);b+=w*(r[j+3]*x+r[j+4]*y+r[j+5]*z+t[h+1]);c+=w*(r[j+6]*x+r[j+7]*y+r[j+8]*z+t[h+2]);
  }
  out[o]=a;out[o+1]=b;out[o+2]=c;
 }return out;
}
export function exportPoseVertices(own,s){
 if(!own.binding||sameBind(s,own.binding))return own.mesh.positions.slice();
 const posed=skinOwn(own.rest,own.binding,s);return transformVertices(posed,alignmentMatrix(own.alignment).invert());
}
