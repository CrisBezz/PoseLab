// Confidence-weighted GNM subset fitting, no learned GMR initialiser. Shared
// identity and per-view expression/camera; all geometry comes from real modes.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function rotation(y,p,r){
 const c=Math.cos(y),s=Math.sin(y),a=Math.cos(p),b=Math.sin(p),u=Math.cos(r),v=Math.sin(r);
 // Rz(roll) Rx(pitch) Ry(yaw)
 return [u*c-v*b*s,-v*a,u*s+v*b*c,v*c+u*b*s,u*a,v*s-u*b*c,-a*s,b,a*c];
}
function cameraMatrix(cam){return {r:rotation(cam[0],cam[1],cam[2]),scale:Math.exp(cam[3]),q:cam[6],tx:cam[4],ty:cam[5]}}
function proj(c,x,y,z){
 const R=c.r,X=R[0]*x+R[1]*y+R[2]*z,Y=R[3]*x+R[4]*y+R[5]*z,Z=R[6]*x+R[7]*y+R[8]*z;
 const den=Math.max(.35,1-c.q*Z);return [c.tx+c.scale*X/den,c.ty-c.scale*Y/den];
}
export function projectPoints(points,cam){const c=cameraMatrix(cam),out=new Float64Array(points.length/3*2);for(let i=0,j=0;i<points.length;i+=3,j+=2)out.set(proj(c,points[i],points[i+1],points[i+2]),j);return out}
export function landmarks(m,id,ex){
 const a=m.landmarkBase.slice(),n=a.length;
 for(let k=0;k<id.length;k++)if(id[k])for(let i=0;i<n;i++)a[i]+=id[k]*m.landmarkId[k*n+i];
 if(ex)for(let k=0;k<ex.length;k++)if(ex[k])for(let i=0;i<n;i++)a[i]+=ex[k]*m.landmarkEx[k*n+i];
 return a;
}
function solve(A,b,n){
 // Cholesky, positive definite from ridge/damping.
 const L=new Float64Array(n*n),y=new Float64Array(n),x=new Float64Array(n);
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){let s=A[i*n+j];for(let k=0;k<j;k++)s-=L[i*n+k]*L[j*n+k];
  if(i===j)L[i*n+j]=Math.sqrt(Math.max(s,1e-12));else L[i*n+j]=s/L[j*n+j]}
 for(let i=0;i<n;i++){let v=b[i];for(let j=0;j<i;j++)v-=L[i*n+j]*y[j];y[i]=v/L[i*n+i]}
 for(let i=n-1;i>=0;i--){let v=y[i];for(let j=i+1;j<n;j++)v-=L[j*n+i]*x[j];x[i]=v/L[i*n+i]}
 return x;
}
function residualStat(points,cam,data){
 const pred=projectPoints(points,cam);let loss=0,ws=0,sq=0,n=0;
 for(let i=0;i<data.weights.length;i++){const w=data.weights[i];if(!w)continue;const d=Math.hypot(data.xy[2*i]-pred[2*i],data.xy[2*i+1]-pred[2*i+1]);loss+=w*(d<=8?d*d:16*d-64);sq+=w*d*d;ws+=w;n++;}
 return {loss:loss/ws,rms:Math.sqrt(sq/ws),pred,n};
}
function initialCamera(points,data,yaw,pitch){
 // Estimate common photo magnification and translation from weighted spans.
 const cam=[yaw,pitch,0,0,0,0,1.3],pred=projectPoints(points,cam);
 let wsum=0,px=0,py=0,tx=0,ty=0;
 for(let i=0;i<data.weights.length;i++){const w=data.weights[i];wsum+=w;px+=w*pred[i*2];py+=w*pred[i*2+1];tx+=w*data.xy[i*2];ty+=w*data.xy[i*2+1];}
 px/=wsum;py/=wsum;tx/=wsum;ty/=wsum;let dot=0,norm=0;
 for(let i=0;i<data.weights.length;i++){const w=data.weights[i],x=pred[i*2]-px,y=pred[i*2+1]-py;dot+=w*(x*(data.xy[i*2]-tx)+y*(data.xy[i*2+1]-ty));norm+=w*(x*x+y*y)}
 const scale=clamp(dot/norm,200,5000);cam[3]=Math.log(scale);cam[4]=tx-px*scale;cam[5]=ty-py*scale;return cam;
}
const CMIN=[-1.75,-.9,-1.2,Math.log(200),-500,-500,0],CMAX=[1.75,.9,1.2,Math.log(6000),950,950,4.0];
const CSTEP=[.20,.20,.20,.25,40,40,.6],CEPS=[1e-4,1e-4,1e-4,1e-4,.05,.05,1e-3];
function adjustCamera(points,cam,data,iterations=8){
 cam=cam.slice();let stat=residualStat(points,cam,data);
 for(let round=0;round<iterations;round++){
  const J=CEPS.map((eps,k)=>{let c=cam.slice();c[k]+=eps;let p=projectPoints(points,c);return p.map((x,i)=>(x-stat.pred[i])/eps)});
  const A=new Float64Array(49),b=new Float64Array(7);
  for(let i=0;i<data.weights.length;i++){const x=data.xy[i*2]-stat.pred[i*2],y=data.xy[i*2+1]-stat.pred[i*2+1],w=data.weights[i]*Math.min(1,8/Math.max(1e-8,Math.hypot(x,y)));if(!w)continue;
   for(let j=0;j<7;j++){const a=J[j][i*2],c=J[j][i*2+1];b[j]+=w*(a*x+c*y);for(let k=0;k<=j;k++)A[j*7+k]+=w*(a*J[k][i*2]+c*J[k][i*2+1]);}}
  for(let j=0;j<7;j++)A[j*7+j]+=1e-3*A[j*7+j]+1e-5;
  const step=solve(A,b,7).map((x,i)=>clamp(x,-CSTEP[i],CSTEP[i]));let improved=false;
  for(const f of [1,.5,.25,.1]){const trial=cam.map((x,i)=>clamp(x+f*step[i],CMIN[i],CMAX[i])),s=residualStat(points,trial,data);
   if(s.loss+1e-5<stat.loss){cam=trial;stat=s;improved=true;break}}
  if(!improved)break;
 }
 return {cam,...stat};
}
function estimateCamera(points,data){
 let best=null;
 for(const yaw of [0,-.65,.65,-1.2,1.2]){const c=adjustCamera(points,initialCamera(points,data,yaw,0),data,13);if(!best||c.loss<best.loss)best=c;}
 return best.cam;
}
function observation(m,view){
 if(view.points?.length!==1458||view.variance?.length!==729)throw Error('Invalid GLR observations.');
 const xy=new Float64Array(m.n*2),weights=new Float64Array(m.n);let valid=0,confident=0;
 let lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
 for(let k=0;k<m.n;k++){
  const j=m.active[k],x=view.points[j*2],y=view.points[j*2+1],v=view.variance[j];if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(v)||v<=0||v>1200||x<0||x>448||y<0||y>448)continue;
  xy.set([x,y],k*2);weights[k]=1/(4+v);valid++;
  if(v<100){confident++;lo[0]=Math.min(lo[0],x);lo[1]=Math.min(lo[1],y);hi[0]=Math.max(hi[0],x);hi[1]=Math.max(hi[1],y);}
 }
 if(valid<250||confident<100||hi[0]-lo[0]<55||hi[1]-lo[1]<70)throw Error('Not enough reliable face landmarks. Crop a clearer front or three-quarter photo.');
 return {xy,weights,valid,confident};
}
function coeffStep(m,views,id,expressions,cameras,kind,index){
 const n=kind==='id'?m.ni:m.ne,basis=kind==='id'?m.landmarkId:m.landmarkEx,current=kind==='id'?id:expressions[index],stride=m.n*3;
 const from=kind==='id'?0:index,to=kind==='id'?views.length:index+1,L=(to-from)*m.n;
 // Coordinate descent of the regularized linearized projection. A dense
 // n×n normal equation costs O(n²*landmarks); mode-major Jacobians and four
 // coordinate sweeps give O(n*landmarks) and keep iPad worker responsive.
 const jx=new Float32Array(n*L),jy=new Float32Array(n*L),rx=new Float64Array(L),ry=new Float64Array(L),weights=new Float64Array(L);
 const diagonals=new Float64Array(n);
 const lambda=kind==='id'?3.0:4.0;
 diagonals.fill(lambda);
 for(let a=from;a<to;a++){
  const v=views[a],points=landmarks(m,id,expressions[a]),c=cameraMatrix(cameras[a]),R=c.r;
  for(let j=0;j<m.n;j++){
   if(!v.weights[j])continue;const i=j*3,row=(a-from)*m.n+j,x=points[i],y=points[i+1],z=points[i+2],
   X=R[0]*x+R[1]*y+R[2]*z,Y=R[3]*x+R[4]*y+R[5]*z,Z=R[6]*x+R[7]*y+R[8]*z,
   den=Math.max(.35,1-c.q*Z),s=c.scale/den,dX=c.scale*c.q*X/(den*den),dY=-c.scale*c.q*Y/(den*den),
   dx=v.xy[j*2]-(c.tx+s*X),dy=v.xy[j*2+1]-(c.ty-s*Y),w=v.weights[j]*Math.min(1,8/Math.max(1e-8,Math.hypot(dx,dy)));
   rx[row]=dx;ry[row]=dy;weights[row]=w;
   const px=[s*R[0]+dX*R[6],s*R[1]+dX*R[7],s*R[2]+dX*R[8]],py=[-s*R[3]+dY*R[6],-s*R[4]+dY*R[7],-s*R[5]+dY*R[8]];
   for(let k=0;k<n;k++){const o=k*stride+i,u=basis[o],t=basis[o+1],l=basis[o+2],p=k*L+row;
    const Xj=px[0]*u+px[1]*t+px[2]*l,Yj=py[0]*u+py[1]*t+py[2]*l;jx[p]=Xj;jy[p]=Yj;diagonals[k]+=w*(Xj*Xj+Yj*Yj);}
  }
 }
 for(let sweep=0;sweep<4;sweep++)for(let k=0;k<n;k++){
  const off=k*L;let numer=-lambda*current[k];
  for(let i=0;i<L;i++)numer+=weights[i]*(jx[off+i]*rx[i]+jy[off+i]*ry[i]);
  const next=clamp(current[k]+clamp(numer/diagonals[k],-.8,.8)*.85,-3,3),delta=next-current[k];
  if(Math.abs(delta)<1e-7)continue;current[k]=next;
  for(let i=0;i<L;i++){rx[i]-=jx[off+i]*delta;ry[i]-=jy[off+i]*delta;}
 }
}
export function fitHead(m,input,{progress=()=>{},rounds=10}={}){
 if(input.length<1||input.length>5)throw Error('Choose one to five photos of the same character.');
 const views=input.map(v=>observation(m,v)),id=new Float64Array(m.ni),expressions=views.map(()=>new Float64Array(m.ne));
 let cameras=views.map((v,i)=>{progress('Aligning photo '+(i+1)+' / '+views.length);return estimateCamera(m.landmarkBase,v)});
 const initial=views.map((v,i)=>residualStat(m.landmarkBase,cameras[i],v).rms);
 let best=null;
 for(let round=0;round<rounds;round++){
  progress('Fitting shared identity · '+(round+1)+' / '+rounds);
  for(let i=0;i<views.length;i++){coeffStep(m,views,id,expressions,cameras,'ex',i);cameras[i]=adjustCamera(landmarks(m,id,expressions[i]),cameras[i],views[i],5).cam;}
  coeffStep(m,views,id,expressions,cameras,'id',0);
  for(let i=0;i<views.length;i++)cameras[i]=adjustCamera(landmarks(m,id,expressions[i]),cameras[i],views[i],6).cam;
  const stats=views.map((v,i)=>residualStat(landmarks(m,id,expressions[i]),cameras[i],v));
  const rms=stats.reduce((s,v)=>s+v.rms,0)/views.length;
  if(!best||rms<best.rms)best={id:[...id],expressions:expressions.map(e=>[...e]),cameras:cameras.map(c=>[...c]),rms,perView:stats.map(s=>s.rms),neutral:initial,points:stats.map(s=>[...s.pred]),confidence:views.map(v=>v.confident)};
 }
 if(!best||!Number.isFinite(best.rms)||best.perView.some(r=>r>18))throw Error('Head fit did not converge reliably. Try a clearer, neutral front/three-quarter image.');
 return best;
}
