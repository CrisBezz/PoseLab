// Experimental calibrated silhouettes; actual GNM evaluated geometry only.
import {newState,applyPreset} from './pose.js';
import {validatePhysique} from './physique.js';
import {projectedRegionFeatures,validRegionConstraints} from './physique-regions.js?v=P60.0';
import {validateFitFocuses,featureConfidence,weightedRMS} from './physique-focus.js?v=P60.0';
export const ROWS=Array.from({length:40},(_,i)=>.055+i*.02);
const width=ROWS.length;
export const bodyHeight=v=>{let lo=Infinity,hi=-Infinity;for(let i=1;i<v.length;i+=3){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i])}return hi-lo};
// All views share the exact same Y range and scanline intersections. Normalize
// each vertex once per view and visit each triangle/row only once, without
// reducing the mesh, sampling fewer rows or changing the fitting objective.
function scanSilhouettes(v,triangles,angles,axis=null){
 const count=v.length/3,n=angles.length,y=new Float64Array(count),x=angles.map(()=>new Float64Array(count)),mins=angles.map(()=>Infinity),maxs=angles.map(()=>-Infinity);
 const axes=angles.map(a=>axis??(a===0?0:a===90?2:-1)),cos=angles.map(a=>Math.cos(a*Math.PI/180)),sin=angles.map(a=>Math.sin(a*Math.PI/180));
 let low=Infinity,high=-Infinity;
 for(let i=0,k=0;i<count;i++,k+=3){
  const yy=v[k+1];low=Math.min(low,yy);high=Math.max(high,yy);
  for(let j=0;j<n;j++){const a=axes[j],xx=a<0?cos[j]*v[k]+sin[j]*v[k+2]:v[k+a];x[j][i]=xx;mins[j]=Math.min(mins[j],xx);maxs[j]=Math.max(maxs[j],xx)}
 }
 const h=high-low,centers=mins.map((m,j)=>(m+maxs[j])/2);
 for(let i=0,k=0;i<count;i++,k+=3){y[i]=(v[k+1]-low)/h;for(let j=0;j<n;j++)x[j][i]=(x[j][i]-centers[j])/h}
 const segments=angles.map(()=>Array.from({length:width},()=>[]));
 for(let k=0;k<triangles.length;k+=3){
  const a=triangles[k],b=triangles[k+1],c=triangles[k+2],ya=y[a],yb=y[b],yc=y[c];
  const first=Math.max(0,Math.ceil((Math.min(ya,yb,yc)-ROWS[0])/.02)),last=Math.min(width-1,Math.floor((Math.max(ya,yb,yc)-ROWS[0])/.02));
  for(let i=first;i<=last;i++){
   const yy=ROWS[i],ab=(ya<=yy&&yb>yy)||(yb<=yy&&ya>yy),bc=(yb<=yy&&yc>yy)||(yc<=yy&&yb>yy),ca=(yc<=yy&&ya>yy)||(ya<=yy&&yc>yy);
   for(let j=0;j<n;j++){
    const xa=x[j][a],xb=x[j][b],xc=x[j][c];let lo=Infinity,hi=-Infinity;
    // Keep the original multiply-then-divide arithmetic and interval order.
    if(ab){const q=xa+(xb-xa)*(yy-ya)/(yb-ya);lo=Math.min(lo,q);hi=Math.max(hi,q)}
    if(bc){const q=xb+(xc-xb)*(yy-yb)/(yc-yb);lo=Math.min(lo,q);hi=Math.max(hi,q)}
    if(ca){const q=xc+(xa-xc)*(yy-yc)/(ya-yc);lo=Math.min(lo,q);hi=Math.max(hi,q)}
    if(lo<=hi)segments[j][i].push([lo,hi]);
   }
  }
 }
 const out=[];
 for(const view of segments)for(const row of view){const s=row.sort((a,b)=>a[0]-b[0]);if(!s.length){out.push(0,0,0);continue}let lo=s[0][0],hi=s[0][1],sum=0;for(let j=1;j<s.length;j++){if(s[j][0]>hi){sum+=hi-lo;lo=s[j][0];hi=s[j][1]}else hi=Math.max(hi,s[j][1])}sum+=hi-lo;out.push(s[0][0],hi,sum*.65)}
 return out;
}
export function silhouette(v,triangles,ax){return scanSilhouettes(v,triangles,[0],ax)}
export function yawSilhouette(v,tri,degrees){return scanSilhouettes(v,tri,[degrees])}
export function features(v,tri,angles=[]){return [...scanSilhouettes(v,tri,[0,90,...angles]),bodyHeight(v)*.7]}
const rms=(a,b)=>Math.sqrt(a.reduce((z,x,i)=>z+(x-b[i])**2,0)/a.length);
export function linearSolve(A,b){const n=b.length;for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(Math.abs(A[i][k])>Math.abs(A[p][k]))p=i;if(Math.abs(A[p][k])<1e-14)return null;[A[k],A[p]]=[A[p],A[k]];[b[k],b[p]]=[b[p],b[k]];let z=A[k][k];for(let j=k;j<n;j++)A[k][j]/=z;b[k]/=z;for(let i=0;i<n;i++)if(i!==k){let f=A[i][k];if(!f)continue;for(let j=k;j<n;j++)A[i][j]-=f*A[k][j];b[i]-=f*b[k]}}return b}
// Calibrate a standing reference's symmetric arm/leg stance as nuisance
// parameters. These rotations are only used in the reference fit; the user's
// actual character pose is never replaced by the inferred stance.
export const STANCE_LIMITS=[[-1,1.2],[-.5,.5],[0,1.5],[0,1.25],[-.4,.4]];
export const STANCE_INITIAL=[-.45,0,.15,.22,0];
export function standingReferencePose(s,rot,params){
 rot.fill(0);const rad=Math.PI/180,values={};
 for(const side of ['l','r']){values[side+'_arm_lift']=params[0]*40;values[side+'_arm_fwd']=params[1]*30;values[side+'_elbow']=params[2]*30;values[side+'_hip']=params[4]*30}
 for(const group of GNMBodyDemo.POSE_GROUPS)for(const item of group.items)if(values[item.key]!==undefined)for(const [name,axis,scale] of item.joints)rot[s.jointMap[name]*3+axis]+=values[item.key]*scale*rad;
 for(const side of ['left','right']){
  const j=s.jointMap[side+'_leg'],foot=s.jointMap[side+'_foot'],sign=Math.sign(s.templateJoints[j*3])||1;
  const spread=params[3]*20*rad*sign;
  // Neutral bone-frame conversion of the world Z axis; counter-roll feet.
  for(let a=0;a<3;a++){rot[j*3+a]+=s.boneOrientations[j*9+6+a]*spread;rot[foot*3+a]-=s.boneOrientations[foot*9+6+a]*spread}
 }
 return rot;
}
export function fit(s,target,pose='tpose',initial=null,passes=6,onProgress=()=>{},extraAngles=[],warmStance=null,refineCamera=false,regions=[],focus=null){
 if(!Array.isArray(extraAngles)||extraAngles.length>2||!extraAngles.every(x=>Number.isFinite(x)&&x>=-180&&x<=180))throw Error('Invalid extra reference view angles.');
 if(!validRegionConstraints(regions,ROWS))throw Error('Invalid front anatomical silhouette constraints.');
 focus=validateFitFocuses(focus,2+extraAngles.length);
 const viewCount=2+extraAngles.length,weights=focus?featureConfidence(ROWS,viewCount,focus):null,shapeScale=Math.sqrt(2/viewCount)*(weights?Math.sqrt(weights.length/weights.reduce((a,b)=>a+b,0)):1),regionWeight=.85,camera=refineCamera?new Float32Array(viewCount):null,nominal=[0,90,...extraAngles];
 if(!['apose','tpose','standing'].includes(pose)||target.length!==width*3*viewCount+1||!target.every(Number.isFinite)||target.at(-1)<.7*.6||target.at(-1)>.7*2.6||initial&&(!initial.every(x=>Number.isFinite(x)&&Math.abs(x)<=3)||initial.length!==96))throw Error('Invalid calibrated physique reference.');
 const st=newState(s);if(initial)st.identity.set(initial);
 const auto=pose==='standing',params=Float32Array.from(warmStance??STANCE_INITIAL),paramsPrior=params.slice(),heightWeight=auto?4:1,goal=target.slice();for(let i=0;i<goal.length-1;i++)goal[i]*=shapeScale*(weights?Math.sqrt(weights[i]):1);goal[goal.length-1]*=heightWeight;goal.push(...regions.flatMap(x=>[x.lo*regionWeight,x.hi*regionWeight]));
 if(!auto)applyPreset(s,st.rotations,pose);
 const indices=Array.from({length:82},(_,i)=>i).filter(i=>i<24||(i>=42&&i<=54)||i>=58); // preserve independent face and hand controls
 const slots=indices.map(k=>({arr:st.identity,k,lo:-3,hi:3,prior:st.identity[k],lambda:.0012}));
 if(auto)for(let k=0;k<params.length;k++)slots.push({arr:params,k,lo:STANCE_LIMITS[k][0],hi:STANCE_LIMITS[k][1],prior:paramsPrior[k],lambda:.0008});
 if(camera)for(let k=0;k<camera.length;k++)slots.push({arr:camera,k,lo:-1,hi:1,prior:0,lambda:.0008});
 const ev=()=>{if(auto)standingReferencePose(s,st.rotations,params);const v=s.evaluate(st.identity,st.expression,st.rotations,st.translation),f=camera?[...scanSilhouettes(v,s.visibleTriangles,nominal.map((angle,i)=>angle+camera[i]*15)),bodyHeight(v)*.7]:features(v,s.visibleTriangles,extraAngles);for(let i=0;i<f.length-1;i++)f[i]*=shapeScale*(weights?Math.sqrt(weights[i]):1);if(auto)f[f.length-1]=bodyHeight(s.vBind)*.7*heightWeight;f.push(...projectedRegionFeatures(s,v,regions,camera?camera[0]*15:0,yawSilhouette).map(x=>x*regionWeight));return f};
 let f=ev(),initialFeatures=f.slice(),start=rms(f,goal),cur=start;const log=[cur];
 for(let pass=0;pass<passes;pass++){
  onProgress(pass,passes,cur);
  const n=slots.length,cols=[],old=slots.map(x=>x.arr[x.k]),eps=.12;
  for(let i=0;i<n;i++){const x=slots[i],candidate=old[i]+eps>x.hi?old[i]-eps:old[i]+eps;x.arr[x.k]=candidate;const c=ev();cols.push(c.map((v,j)=>(v-f[j])/(candidate-old[i])));x.arr[x.k]=old[i]}
  const matrix=Array.from({length:n},()=>new Float64Array(n)),b=new Float64Array(n);
  for(let i=0;i<n;i++){const ci=cols[i],lambda=slots[i].lambda;for(let j=0;j<=i;j++){let a=0;for(let k=0;k<f.length;k++)a+=ci[k]*cols[j][k];matrix[i][j]=matrix[j][i]=a}matrix[i][i]+=lambda+.0003;for(let k=0;k<f.length;k++)b[i]+=ci[k]*(goal[k]-f[k]);b[i]-=lambda*(old[i]-slots[i].prior)}
  const dx=linearSolve(matrix,b);if(!dx)break;let accepted=false;
  for(let step of [1,.5,.25,.125]){for(let i=0;i<n;i++){const x=slots[i];x.arr[x.k]=Math.max(x.lo,Math.min(x.hi,old[i]+Math.max(-1,Math.min(1,dx[i]))*step))}
   if(!validatePhysique(s,st))continue;const next=ev(),e=rms(next,goal);if(e<cur*.999){f=next;cur=e;accepted=true;break}}
  if(!accepted){for(let i=0;i<n;i++)slots[i].arr[slots[i].k]=old[i];break}log.push(cur);
 }
 const regionRMS=regions.length?rms(f.slice(target.length),goal.slice(target.length))/regionWeight:null;initialFeatures.length=f.length=target.length;
 for(let i=0;i<f.length-1;i++){const k=shapeScale*(weights?Math.sqrt(weights[i]):1);initialFeatures[i]/=k;f[i]/=k}
 initialFeatures[initialFeatures.length-1]/=heightWeight;f[f.length-1]/=heightWeight;
 const viewRMSAfter=Array.from({length:viewCount},(_,i)=>weightedRMS(f.slice(i*width*3,(i+1)*width*3),target.slice(i*width*3,(i+1)*width*3),weights?.slice(i*width*3,(i+1)*width*3)));
 return {identity:st.identity,start,error:cur,log,initialFeatures,fitFeatures:f,shapeRMSBefore:weightedRMS(initialFeatures.slice(0,-1),target.slice(0,-1),weights),shapeRMSAfter:weightedRMS(f.slice(0,-1),target.slice(0,-1),weights),...(focus?{focus,fullShapeRMSBefore:rms(initialFeatures.slice(0,-1),target.slice(0,-1)),fullShapeRMSAfter:rms(f.slice(0,-1),target.slice(0,-1))}:{}),heightError:Math.abs(f.at(-1)-target.at(-1))/.7,referenceStance:auto?Array.from(params):null,viewRMSAfter,extraAngles:extraAngles.slice(),cameraAngles:camera?nominal.map((x,i)=>x+camera[i]*15):null,regionRMS};
}

// Start calibrated extra-view fits from the proven front/side solution. This
// avoids jointly searching all silhouette projections from a neutral guess.
export function fitCalibrated(s,target,pose='tpose',initial=null,passes=6,onProgress=()=>{},extraAngles=[],refineCamera=false,regions=[],focus=null){
 if(!Array.isArray(extraAngles)||extraAngles.length>2||!extraAngles.every(x=>Number.isFinite(x)&&x>=-180&&x<=180)||target.length!==width*3*(2+extraAngles.length)+1||!target.every(Number.isFinite))throw Error('Invalid calibrated physique reference.');
 focus=validateFitFocuses(focus,2+extraAngles.length);
 if(!extraAngles.length&&!refineCamera&&!regions.length)return fit(s,target,pose,initial,passes,onProgress,[],null,false,[],focus);
 const st=newState(s);if(initial)st.identity.set(initial);if(pose==='standing')standingReferencePose(s,st.rotations,STANCE_INITIAL);else applyPreset(s,st.rotations,pose);
 const startV=s.evaluate(st.identity,st.expression,st.rotations,st.translation),startF=features(startV,s.visibleTriangles,extraAngles);if(pose==='standing')startF[startF.length-1]=bodyHeight(s.vBind)*.7;
 const total=passes*2,first=fit(s,[...target.slice(0,width*6),target.at(-1)],pose,initial,passes,(i,n,e)=>onProgress(i,total,e),[],null,false,[],Array.isArray(focus)?focus.slice(0,2):focus);
 const result=fit(s,target,pose,first.identity,passes,(i,n,e)=>onProgress(passes+i,total,e),extraAngles,first.referenceStance,refineCamera,regions,focus);
 result.initialFeatures=startF;result.shapeRMSBefore=weightedRMS(startF.slice(0,-1),target.slice(0,-1),focus?featureConfidence(ROWS,2+extraAngles.length,focus):null);if(focus)result.fullShapeRMSBefore=rms(startF.slice(0,-1),target.slice(0,-1));
 return result;
}
