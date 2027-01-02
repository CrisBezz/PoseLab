// Local static donor geometry registration. Coordinates are metres; textures use
// explicit per-corner UVs. No licensed donor geometry is distributed.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function bounds(p){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.length;i++){const k=i%3;lo[k]=Math.min(lo[k],p[i]);hi[k]=Math.max(hi[k],p[i])}
 return {lo,hi,center:lo.map((x,k)=>(x+hi[k])/2),span:hi.map((x,k)=>x-lo[k])};
}
export function skinTriangles(g){
 const p=[],uv=[];
 for(let f=0;f<g.groups.length;f++)if(g.groups[f]===0)for(const k of [0,1,2,0,2,3]){
  const i=f*4+k,v=g.quads[i]*3,t=g.uvFaces[i]*2;
  p.push(...g.positions.subarray(v,v+3));uv.push(...g.uvs.subarray(t,t+2))
 }
 return {p:Float32Array.from(p),uv:Float32Array.from(uv)};
}
export function orientDonor(raw,target,up='Y',turn=0){
 if(!['Y','Z'].includes(up)||![0,90,180,270].includes(turn))throw Error('Invalid donor orientation.');
 const p=new Float32Array(raw.p.length),a=turn*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 for(let i=0;i<p.length;i+=3){let x=raw.p[i],y=raw.p[i+1],z=raw.p[i+2];if(up==='Z')[y,z]=[z,-y];p[i]=c*x+s*z;p[i+1]=y;p[i+2]=-s*x+c*z}
 const b=bounds(p),t=bounds(target.p),scale=t.span[1]/b.span[1];
 if(!Number.isFinite(scale)||scale<=0||b.span.some(x=>x<1e-9))throw Error('Donor must be a 3D skin surface.');
 for(let i=0;i<p.length;i++)p[i]=(p[i]-b.center[i%3])*scale+t.center[i%3];
 return {p,uv:raw.uv};
}
function solve(A,B){
 const n=A.length;for(let i=0;i<n;i++){
  let q=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[q][i]))q=j;
  if(Math.abs(A[q][i])<1e-10)throw Error('Landmarks are too close or coplanar. Add matching points from different views.');
  [A[i],A[q]]=[A[q],A[i]];[B[i],B[q]]=[B[q],B[i]];
  const d=A[i][i];for(let k=i;k<n;k++)A[i][k]/=d;for(let k=0;k<3;k++)B[i][k]/=d;
  for(let j=0;j<n;j++)if(j!==i){const d=A[j][i];for(let k=i;k<n;k++)A[j][k]-=d*A[i][k];for(let k=0;k<3;k++)B[j][k]-=d*B[i][k]}
 }return B;
}
export function registerDonor(donor,pairs){
 if(pairs.length<8||pairs.length>96||pairs.some(z=>![...z.source,...z.target].every(Number.isFinite)))throw Error('Choose 8–96 matched surface landmarks, including side views.');
 const box=bounds(donor.p),unit=box.span[1],m=pairs.length,n=m+4,pts=pairs.map(z=>z.source.map((x,k)=>(x-box.center[k])/unit));
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 for(let i=0;i<m;i++)for(let j=0;j<i;j++)if(dist(pts[i],pts[j])<.008)throw Error('Two source landmarks are too close. Undo the duplicate.');
 const A=Array.from({length:n},()=>new Float64Array(n)),B=Array.from({length:n},()=>new Float64Array(3));
 for(let i=0;i<m;i++){
  for(let j=0;j<m;j++)A[i][j]=dist(pts[i],pts[j]);A[i][i]+=.0001;
  for(let k=0;k<4;k++)A[i][m+k]=A[m+k][i]=k?pts[i][k-1]:1;
  for(let k=0;k<3;k++)B[i][k]=(pairs[i].target[k]-pairs[i].source[k])/unit;
 }
 const w=solve(A,B),p=new Float32Array(donor.p.length),x=[0,0,0];let max=0;
 for(let i=0;i<p.length;i+=3){
  for(let k=0;k<3;k++)x[k]=(donor.p[i+k]-box.center[k])/unit;
  for(let k=0;k<3;k++){let d=w[m][k]+w[m+1][k]*x[0]+w[m+2][k]*x[1]+w[m+3][k]*x[2];for(let j=0;j<m;j++)d+=w[j][k]*dist(x,pts[j]);p[i+k]=donor.p[i+k]+d*unit;max=Math.max(max,Math.abs(d))}
 }
 if(max>.7||!p.every(Number.isFinite))throw Error('Landmark registration is extreme. Check orientation and pair order.');
 let flipped=0,valid=0;
 for(let i=0;i<p.length;i+=9){
  const a=normal(donor.p,i),b=normal(p,i);if(a&&b){valid++;if(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]<0)flipped++}
 }
 if(flipped>valid*.025)throw Error('Landmarks invert too much of the donor surface. Adjust correspondences.');
 return {p,uv:donor.uv,flipped,valid};
}
function normal(p,i){
 const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2],bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2];
 const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=Math.hypot(x,y,z);return l>1e-12?[x/l,y/l,z/l]:null
}
function buildTree(p){
 const items=[];
 for(let i=0;i<p.length;i+=9){const n=normal(p,i);if(!n)continue;
  const lo=[0,1,2].map(k=>Math.min(p[i+k],p[i+3+k],p[i+6+k])),hi=[0,1,2].map(k=>Math.max(p[i+k],p[i+3+k],p[i+6+k]));
  items.push({i,n,lo,hi,mid:lo.map((x,k)=>(x+hi[k])/2)})
 }
 function build(a){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const t of a)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t.lo[k]);hi[k]=Math.max(hi[k],t.hi[k])}
  const o={lo,hi};if(a.length<=8){o.items=a;return o}
  const s=hi.map((x,k)=>x-lo[k]),axis=s.indexOf(Math.max(...s));a.sort((x,y)=>x.mid[axis]-y.mid[axis]);const mid=a.length>>1;o.left=build(a.slice(0,mid));o.right=build(a.slice(mid));return o
 }
 if(!items.length)throw Error('No nondegenerate donor triangles.');return build(items)
}
// Exact closest point on a triangle, with source UV barycentrics.
function nearest(p,tree,x,y,z,n,out){
 let best=.024*.024,found=false;
 const box=o=>{let a=Math.max(o.lo[0]-x,0,x-o.hi[0]),b=Math.max(o.lo[1]-y,0,y-o.hi[1]),c=Math.max(o.lo[2]-z,0,z-o.hi[2]);return a*a+b*b+c*c};
 function visit(o,d){
  if(d>best)return;
  if(!o.items){const a=box(o.left),b=box(o.right);if(a<b){visit(o.left,a);visit(o.right,b)}else{visit(o.right,b);visit(o.left,a)}return}
  for(const t of o.items){
   const compat=n[0]*t.n[0]+n[1]*t.n[1]+n[2]*t.n[2];if(compat<.15)continue;
   const i=t.i,ax=p[i],ay=p[i+1],az=p[i+2],abx=p[i+3]-ax,aby=p[i+4]-ay,abz=p[i+5]-az,acx=p[i+6]-ax,acy=p[i+7]-ay,acz=p[i+8]-az;
   const px=x-ax,py=y-ay,pz=z-az,aa=abx*abx+aby*aby+abz*abz,bb=abx*acx+aby*acy+abz*acz,cc=acx*acx+acy*acy+acz*acz,dd=px*abx+py*aby+pz*abz,ee=px*acx+py*acy+pz*acz;
   const det=aa*cc-bb*bb;if(det<1e-22)continue;let u=(cc*dd-bb*ee)/det,v=(aa*ee-bb*dd)/det,err=Infinity,U=0,V=0;
   function evaluate(a,b){const X=px-abx*a-acx*b,Y=py-aby*a-acy*b,Z=pz-abz*a-acz*b,q=X*X+Y*Y+Z*Z;if(q<err){err=q;U=a;V=b}}
   if(u>=0&&v>=0&&u+v<=1)evaluate(u,v);else{
    evaluate(clamp(dd/aa,0,1),0);evaluate(0,clamp(ee/cc,0,1));const k=clamp((ee-dd+aa-bb)/(aa+cc-2*bb),0,1);evaluate(1-k,k)
   }
   const score=err+.000025*(1-compat)*(1-compat);
   if(score<best){best=score;found=true;out[0]=i/9*6;out[1]=U;out[2]=V;out[3]=Math.sqrt(err);out[4]=compat}
  }
 }
 visit(tree,box(tree));return found
}
function sample(a,w,u,v,out,at,alpha,scalar){
 const x=clamp(u,0,1)*(w-1),y=(1-clamp(v,0,1))*(w-1),ix=Math.floor(x),iy=Math.floor(y),dx=x-ix,dy=y-iy;
 const q=(iy*w+ix)*4,r=(iy*w+Math.min(ix+1,w-1))*4,s=(Math.min(iy+1,w-1)*w+ix)*4,t=(Math.min(iy+1,w-1)*w+Math.min(ix+1,w-1))*4;
 for(let k=0;k<3;k++){const c=scalar?0:k,val=(a[q+c]*(1-dx)+a[r+c]*dx)*(1-dy)+(a[s+c]*(1-dx)+a[t+c]*dx)*dy;out[at+k]=out[at+k]*(1-alpha)+val*alpha}
 out[at+3]=255;
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a);return l>1e-12?a.map(x=>x/l):null};
export function tangentFrame(p,uv,i,j){
 const n=normal(p,i);if(!n)return null;
 const e=[0,1,2].map(k=>p[i+3+k]-p[i+k]),f=[0,1,2].map(k=>p[i+6+k]-p[i+k]),u=uv[j+2]-uv[j],v=uv[j+3]-uv[j+1],s=uv[j+4]-uv[j],t=uv[j+5]-uv[j+1],d=u*t-v*s;
 if(Math.abs(d)<1e-12)return null;
 const T=unit(e.map((x,k)=>(x*t-f[k]*v)/d));if(!T)return null;
 const B=cross(n,T).map(x=>x*Math.sign(d));
 return {T,B,n}
}
// Rotate the registered donor normal onto the target surface normal, preserving
// the detail direction in world space and respecting mirrored UV handedness.
export function normalTransform(source,target){
 if(!source||!target)return null;const v=cross(source.n,target.n),c=dot(source.n,target.n);
 if(c<-.99)return null;
 const rotate=x=>{const vx=cross(v,x),vvx=cross(v,vx);return x.map((a,k)=>a+vx[k]+vvx[k]/(1+c))};
 const t=rotate(source.T),b=rotate(source.B);return [dot(t,target.T),dot(b,target.T),dot(t,target.B),dot(b,target.B)];
}
function transferNormal(img,width,u,v,transform,out,at,alpha,dx){
 if(!transform)return;const s=new Float32Array([0,0,255,255]);sample(img,width,u,v,s,0,1,false);
 const x=s[0]/127.5-1,y=(s[1]/127.5-1)*(dx?-1:1),z=Math.max(0,s[2]/127.5-1);
 let a=transform[0]*x+transform[1]*y,b=transform[2]*x+transform[3]*y,c=z;
 a=(out[at]/127.5-1)*(1-alpha)+a*alpha;b=(out[at+1]/127.5-1)*(1-alpha)+b*alpha;c=(out[at+2]/127.5-1)*(1-alpha)+c*alpha;
 const l=Math.hypot(a,b,c)||1;out[at]=(a/l+1)*127.5;out[at+1]=(b/l+1)*127.5;out[at+2]=(c/l+1)*127.5;out[at+3]=255;
}
// Exact target UV raster, actual source triangle surface projection. Fallback
// to the existing GNM skin for unmatched contacts; charts never copied in place.
export function bakeDonor(donor,target,images,n=2048,progress=()=>{}){
 if(![256,512,1024,2048].includes(n))throw Error('Unsupported bake size.');
 const tree=buildTree(donor.p),color=new Uint8ClampedArray(images.base),roughness=new Uint8ClampedArray(images.baseRough),mask=new Uint8Array(n*n),hit=new Float64Array(5),hist=new Uint32Array(241);let covered=0,mapped=0,full=0,headMapped=0;const missed=images.diagnostic?[]:null;
 const normalMap=new Uint8ClampedArray(n*n*4);for(let k=0;k<normalMap.length;k+=4){normalMap[k]=normalMap[k+1]=128;normalMap[k+2]=normalMap[k+3]=255}
 const frames=images.normal?Array.from({length:donor.p.length/9},(_,i)=>tangentFrame(donor.p,donor.uv,i*9,i*6)):null;
 if(color.length!==n*n*4||roughness.length!==color.length)throw Error('Invalid fallback atlas.');
 for(let i=0,j=0;i<target.p.length;i+=9,j+=6){
  if(!(i%9000))progress(i/target.p.length);
  const normalT=normal(target.p,i);if(!normalT)continue;
  const tf=(images.normal||images.headNormal)?tangentFrame(target.p,target.uv,i,j):null;
  const hasHead=!!(images.headColor&&target.headMask?.[i/9]);
  const headTransform=hasHead&&images.headNormal?normalTransform(tangentFrame(target.headP,target.headUV,i,j),tf):null;
  const u=target.uv,p=target.p,ax=u[j]*n,ay=(1-u[j+1])*n,bx=u[j+2]*n-ax,by=(1-u[j+3])*n-ay,cx=u[j+4]*n-ax,cy=(1-u[j+5])*n-ay,det=bx*cy-by*cx;
  if(Math.abs(det)<1e-10)continue;
  const l=Math.max(0,Math.ceil(Math.min(ax,ax+bx,ax+cx)-.5)),r=Math.min(n-1,Math.floor(Math.max(ax,ax+bx,ax+cx)-.5)),t=Math.max(0,Math.ceil(Math.min(ay,ay+by,ay+cy)-.5)),b=Math.min(n-1,Math.floor(Math.max(ay,ay+by,ay+cy)-.5));
  for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){
   const U=((x+.5-ax)*cy-(y+.5-ay)*cx)/det,V=(bx*(y+.5-ay)-by*(x+.5-ax))/det,W=1-U-V;if(U<-1e-7||V<-1e-7||W<-1e-7)continue;
   const k=y*n+x;if(mask[k])continue;mask[k]=1;covered++;
   const px=p[i]*W+p[i+3]*U+p[i+6]*V,py=p[i+1]*W+p[i+4]*U+p[i+7]*V,pz=p[i+2]*W+p[i+5]*U+p[i+8]*V;
   const edgeMix=hasHead?(target.headBlend[i/3]*W+target.headBlend[i/3+1]*U+target.headBlend[i/3+2]*V):0;
   const headMix=edgeMix*edgeMix*(3-2*edgeMix);
   if(nearest(donor.p,tree,px,py,pz,normalT,hit)){
   const [q,A,B,d,compat]=hit,C=1-A-B,du=donor.uv[q]*C+donor.uv[q+2]*A+donor.uv[q+4]*B,dv=donor.uv[q+1]*C+donor.uv[q+3]*A+donor.uv[q+5]*B;
   const alpha=clamp((.020-d)/.008,0,1)*clamp((compat-.15)/.35,0,1);
   if(alpha>0){mask[k]=2;mapped++;if(alpha>.99)full++;hist[Math.min(240,Math.round(d*10000))]++;
   sample(images.color,images.width,du,dv,color,4*k,alpha,false);if(images.roughness)sample(images.roughness,images.roughWidth,du,dv,roughness,4*k,alpha,true);
   if(images.normal)transferNormal(images.normal,images.normalWidth,du,dv,normalTransform(frames[q/6],tf),normalMap,4*k,alpha,images.directX);
   }}
   if(hasHead){
    const u=target.headUV,hu=u[j]*W+u[j+2]*U+u[j+4]*V,hv=u[j+1]*W+u[j+3]*U+u[j+5]*V;
    // Coverage-fallback fades in the exact shared head chart, where body donor has no surface.
    const blend=mask[k]===2?headMix:1;
    if(blend>0){sample(images.headColor,images.headWidth,hu,hv,color,4*k,blend,false);
     if(images.headRough)sample(images.headRough,images.headWidth,hu,hv,roughness,4*k,blend,true);
     if(images.headNormal)transferNormal(images.headNormal,images.headWidth,hu,hv,headTransform,normalMap,4*k,blend,false);
     if(mask[k]!==2){mapped++;full++;mask[k]=2}headMapped++;
    }
   }
   if(missed&&mask[k]===1)missed.push(px,py,pz);
  }
 }
 if(covered<1||mapped/covered<.60)throw Error('Only '+Math.round(100*mapped/Math.max(1,covered))+'% of the GNM skin matched. Refine landmarks or select the correct donor mesh.');
 // 8px chart dilation from genuine occupied texels only; no overwrite of charts.
 let frontier=[];for(let k=0;k<mask.length;k++)if(mask[k]&&(k%n>0&&!mask[k-1]||k%n<n-1&&!mask[k+1]||k>=n&&!mask[k-n]||k<n*(n-1)&&!mask[k+n]))frontier.push(k);
 for(let step=0;step<8;step++){const next=[];for(const k of frontier){for(const j of [k%n?k-1:-1,k%n<n-1?k+1:-1,k>=n?k-n:-1,k<n*(n-1)?k+n:-1])if(j>=0&&!mask[j]){mask[j]=3;next.push(j);color.set(color.subarray(k*4,k*4+4),j*4);roughness.set(roughness.subarray(k*4,k*4+4),j*4);normalMap.set(normalMap.subarray(k*4,k*4+4),j*4)}}frontier=next}
 let c=0,p95=0,distCount=hist.reduce((a,b)=>a+b,0);for(let j=0;j<hist.length;j++){c+=hist[j];if(c>=distCount*.95){p95=j/10;break}}
 return {color,roughness,normal:normalMap,covered,mapped,full,p95mm:p95,headMapped,...(missed?{missed}: {})};
}
