// Experimental calibrated silhouettes; actual GNM evaluated geometry only.
import {newState,applyPreset} from './pose.js';
import {validatePhysique} from './physique.js';
export const ROWS=Array.from({length:40},(_,i)=>.055+i*.02);
const width=ROWS.length;
export const bodyHeight=v=>{let lo=Infinity,hi=-Infinity;for(let i=1;i<v.length;i+=3){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i])}return hi-lo};
export function silhouette(v,triangles,ax){
 let low=Infinity,high=-Infinity,min=Infinity,max=-Infinity;
 for(let k=0;k<v.length;k+=3){low=Math.min(low,v[k+1]);high=Math.max(high,v[k+1]);min=Math.min(min,v[k+ax]);max=Math.max(max,v[k+ax])}
 const h=high-low,center=(min+max)/2,segments=Array.from({length:width},()=>[]);
 for(let j=0;j<triangles.length;j+=3){
  const a=triangles[j]*3,b=triangles[j+1]*3,c=triangles[j+2]*3,ya=(v[a+1]-low)/h,yb=(v[b+1]-low)/h,yc=(v[c+1]-low)/h;
  const first=Math.max(0,Math.ceil((Math.min(ya,yb,yc)-ROWS[0])/.02)),last=Math.min(width-1,Math.floor((Math.max(ya,yb,yc)-ROWS[0])/.02));
  if(first>last)continue;
  const xa=(v[a+ax]-center)/h,xb=(v[b+ax]-center)/h,xc=(v[c+ax]-center)/h;
  for(let i=first;i<=last;i++){
   const y=ROWS[i];let lo=Infinity,hi=-Infinity;
   if((ya<=y&&yb>y)||(yb<=y&&ya>y)){const x=xa+(xb-xa)*(y-ya)/(yb-ya);lo=Math.min(lo,x);hi=Math.max(hi,x)}
   if((yb<=y&&yc>y)||(yc<=y&&yb>y)){const x=xb+(xc-xb)*(y-yb)/(yc-yb);lo=Math.min(lo,x);hi=Math.max(hi,x)}
   if((yc<=y&&ya>y)||(ya<=y&&yc>y)){const x=xc+(xa-xc)*(y-yc)/(ya-yc);lo=Math.min(lo,x);hi=Math.max(hi,x)}
   if(lo<=hi)segments[i].push([lo,hi]);
  }
 }
 const out=[];
 for(let i=0;i<width;i++){const s=segments[i].sort((a,b)=>a[0]-b[0]);if(!s.length){out.push(0,0,0);continue}let lo=s[0][0],hi=s[0][1],sum=0;for(let j=1;j<s.length;j++){if(s[j][0]>hi){sum+=hi-lo;lo=s[j][0];hi=s[j][1]}else hi=Math.max(hi,s[j][1])}sum+=hi-lo;out.push(s[0][0],hi,sum*.65)}
 return out;
}
export function features(v,tri){return [...silhouette(v,tri,0),...silhouette(v,tri,2),bodyHeight(v)*.7]}
const rms=(a,b)=>Math.sqrt(a.reduce((z,x,i)=>z+(x-b[i])**2,0)/a.length);
function linearSolve(A,b){const n=b.length;for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(Math.abs(A[i][k])>Math.abs(A[p][k]))p=i;if(Math.abs(A[p][k])<1e-14)return null;[A[k],A[p]]=[A[p],A[k]];[b[k],b[p]]=[b[p],b[k]];let z=A[k][k];for(let j=k;j<n;j++)A[k][j]/=z;b[k]/=z;for(let i=0;i<n;i++)if(i!==k){let f=A[i][k];if(!f)continue;for(let j=k;j<n;j++)A[i][j]-=f*A[k][j];b[i]-=f*b[k]}}return b}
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
export function fit(s,target,pose='tpose',initial=null,passes=6,onProgress=()=>{}){
 if(!['apose','tpose','standing'].includes(pose)||target.length!==width*6+1||!target.every(Number.isFinite)||target.at(-1)<.7*.6||target.at(-1)>.7*2.6||initial&&(!initial.every(x=>Number.isFinite(x)&&Math.abs(x)<=3)||initial.length!==96))throw Error('Invalid calibrated physique reference.');
 const st=newState(s);if(initial)st.identity.set(initial);
 const auto=pose==='standing',params=Float32Array.from(STANCE_INITIAL),paramsPrior=params.slice(),heightWeight=auto?4:1,goal=target.slice();goal[goal.length-1]*=heightWeight;
 if(!auto)applyPreset(s,st.rotations,pose);
 const indices=Array.from({length:82},(_,i)=>i).filter(i=>i<24||(i>=42&&i<=54)||i>=58); // preserve independent face and hand controls
 const slots=indices.map(k=>({arr:st.identity,k,lo:-3,hi:3,prior:st.identity[k],lambda:.0012}));
 if(auto)for(let k=0;k<params.length;k++)slots.push({arr:params,k,lo:STANCE_LIMITS[k][0],hi:STANCE_LIMITS[k][1],prior:paramsPrior[k],lambda:.0008});
 const ev=()=>{if(auto)standingReferencePose(s,st.rotations,params);const v=s.evaluate(st.identity,st.expression,st.rotations,st.translation),f=features(v,s.visibleTriangles);if(auto)f[f.length-1]=bodyHeight(s.vBind)*.7*heightWeight;return f};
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
 initialFeatures[initialFeatures.length-1]/=heightWeight;f[f.length-1]/=heightWeight;
 return {identity:st.identity,start,error:cur,log,initialFeatures,fitFeatures:f,shapeRMSBefore:rms(initialFeatures.slice(0,-1),target.slice(0,-1)),shapeRMSAfter:rms(f.slice(0,-1),target.slice(0,-1)),heightError:Math.abs(f.at(-1)-target.at(-1))/.7,referenceStance:auto?Array.from(params):null};
}
