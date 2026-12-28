// Artistic sculpt fields on the canonical GNM bind surface. Region anchors
// come from real GNM measurement supports, feathered in anatomical space.
// These are deliberately local artist adjustments, not learned GNM PCA modes.
export const LOCAL_COUNT=16,LOCAL_MIN=-.65,LOCAL_MAX=1;
export const hasLocalShape=id=>!!id?.localShape?.some(v=>v!==0);
export function setLocalShape(id,values){
 if(values==null){delete id.localShape;return id}
 if(values.length!==LOCAL_COUNT||!Array.from(values).every(v=>Number.isFinite(v)&&v>=LOCAL_MIN-1e-6&&v<=LOCAL_MAX+1e-6))throw Error('Invalid local shape');
 if(!Array.from(values).some(v=>v!==0)){delete id.localShape;return id}
 Object.defineProperty(id,'localShape',{value:Float32Array.from(values),writable:true,configurable:true,enumerable:false});return id
}
export function copyLocalShape(target,source){return setLocalShape(target,source?.localShape)}
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*t*(10+t*(-15+6*t))};
const band=(x,lo,hi,pad)=>smooth((x-lo+pad)/pad)*smooth((hi+pad-x)/pad);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const mag=v=>Math.hypot(...v);
const avg=(v,ids)=>[0,1,2].map(a=>ids.reduce((s,i)=>s+v[3*i+a],0)/ids.length);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const verts=(m)=>[...new Set(m.terms.flatMap(t=>[...t.lo,...t.hi]))];
function response(m,field){return m.terms.reduce((s,t)=>s+t.weight*dot(sub(avg(field,t.hi),avg(field,t.lo)),t.axis),0)}
function supportBox(v,ids){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const i of ids)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],v[i*3+a]);hi[a]=Math.max(hi[a],v[i*3+a])}return {lo,hi}}
function weightFor(s,i,predicate){let w=0;for(let k=0;k<5;k++){const a=i*5+k;const c=s.rigCtrlIdx[s.sparseJ[a]];if(predicate(s.jointNames[c]))w+=s.sparseW[a]}return smooth(w)}
function regionField(s,m){
 const v=s.templateVertices,field=new Float32Array(v.length),{lo,hi}=supportBox(v,verts(m)),center=lo.map((x,i)=>(x+hi[i])*.5),name=m.label;
 const limb=name.endsWith('thickness'),body=m.region==='body';
 const axis=m.terms[0].axis;
 if(limb){
  const groups={'Upper arm thickness':['arm','elbow'],'Forearm thickness':['elbow','hand'],'Thigh thickness':['leg','knee'],'Calf thickness':['knee','foot']};
  const [pName,qName]=groups[name],chains=['left','right'].map(side=>{const p=s.jointMap[side+'_'+pName],q=s.jointMap[side+'_'+qName],a=Array.from(s.templateJoints.subarray(p*3,p*3+3)),b=Array.from(s.templateJoints.subarray(q*3,q*3+3)),d=sub(b,a),len=mag(d);return {a,n:d.map(x=>x/len),len,side}});
  for(let i=0;i<v.length/3;i++){const p=Array.from(v.subarray(i*3,i*3+3));for(const c of chains){const d=sub(p,c.a),along=dot(d,c.n)/c.len;if(along<.06||along>.94)continue;const w=band(along,.34,.66,.28)*weightFor(s,i,n=>n===c.side+'_'+pName||n===c.side+'_'+qName);if(w<=0)continue;const radial=d.map((x,k)=>x-along*c.len*c.n[k]);const radialFade=smooth((m.base*1.3-mag(radial))/(m.base*.3));for(let a=0;a<3;a++)field[3*i+a]+=w*radialFade*radial[a]}}
 }else for(let i=0;i<v.length/3;i++){
  const p=Array.from(v.subarray(3*i,3*i+3));let w=1,d;
  if(body){
   // Torso bands keep chest/waist/hips truly separate. Full plateau spans
   // actual landmarks; quintic fade ends before neighboring measurement band.
   const chest=name.startsWith('Chest'),waist=name.startsWith('Waist');
   let l=chest?1.225:waist?1.07:.90,h=chest?1.305:waist?1.15:.97,pad=chest?.055:waist?.065:.075;
   if(name==='Chest projection'){l=1.23;h=1.30;pad=.045}
   w=band(p[1],l,h,pad)*weightFor(s,i,n=>n==='hips'||n.startsWith('spine')||n==='neck');
   if(name==='Chest projection'){
    // Only anterior pectoral/breast region; taper into sides and sternum.
    const front=smooth((p[2]-(center[2]-.045))/.075);
    w*=front*band(Math.abs(p[0]),.025,.15,.045);d=[0,0,1];
   }else d=axis.map((a,k)=>a*(dot(sub(p,center),axis)));
  }else{
   // Facial fields wrap the original surface and underlying nearby features
   // without moving the neck/body. Support extends a small anatomical margin.
   const pad=name==='Face height'?[.025,.025,.045]:name==='Cheek width'?[.028,.035,.04]:name==='Jaw width'?[.025,.026,.043]:[.018,.017,.025];
   for(let a=0;a<3;a++)w*=band(p[a],lo[a],hi[a],pad[a]);
   d=axis.map(a=>a*dot(sub(p,center),axis));
  }
  if(w>0)for(let a=0;a<3;a++)field[i*3+a]=d[a]*w
 }
 const gain=response(m,field);
 if(!(gain>1e-5))throw Error('Local sculpt support unavailable: '+name);
 const delta=name==='Chest projection'?.045:Math.min(m.base*(body?.42:.22),body?(limb?.045:.10):.025);
 const scale=delta/gain;for(let i=0;i<field.length;i++)field[i]*=scale;
 return {field,delta};
}
// Check local deformation against the same global GNM bind mesh before
// applying the local fields. Distant vertices are not part of the test.
function safeTriangles(base,now,triangles){
 for(let i=0;i<triangles.length;i+=3){
  const a=triangles[i]*3,b=triangles[i+1]*3,c=triangles[i+2]*3;
  const x=base[b]-base[a],y=base[b+1]-base[a+1],z=base[b+2]-base[a+2],u=base[c]-base[a],v=base[c+1]-base[a+1],w=base[c+2]-base[a+2];
  const X=now[b]-now[a],Y=now[b+1]-now[a+1],Z=now[b+2]-now[a+2],U=now[c]-now[a],V=now[c+1]-now[a+1],W=now[c+2]-now[a+2];
  const n=[y*w-z*v,z*u-x*w,x*v-y*u],N=[Y*W-Z*V,Z*U-X*W,X*V-Y*U],area=dot(n,n);
  if(area>1e-16&&dot(n,N)<area*.03)return false;
  for(const [old,next] of [[x*x+y*y+z*z,X*X+Y*Y+Z*Z],[u*u+v*v+w*w,U*U+V*V+W*W],[(u-x)**2+(v-y)**2+(w-z)**2,(U-X)**2+(V-Y)**2+(W-Z)**2]])if(old>1e-8&&(next<old*.21||next>old*4.2))return false;
 }
 return true;
}
function affectedTriangles(s,field){const result=[],t=s.visibleTriangles;for(let i=0;i<t.length;i+=3){let used=false;for(let j=0;j<3;j++){let a=t[i+j]*3;if(field[a]||field[a+1]||field[a+2])used=true}if(used)result.push(t[i],t[i+1],t[i+2])}return Uint16Array.from(result)}
function safeRange(s,region){
 const v=s.templateVertices,field=region.field,t=affectedTriangles(s,field),next=v.slice();
 const safe=f=>[LOCAL_MIN,LOCAL_MAX].every(c=>{for(let i=0;i<v.length;i++)next[i]=v[i]+c*f*field[i];return safeTriangles(v,next,t)});
 let f=1;if(!safe(1)){let lo=0,hi=1;for(let i=0;i<14;i++){const m=(lo+hi)*.5;if(safe(m))lo=m;else hi=m}f=lo*.93}
 if(!(f>.025))throw Error('Cannot construct a safe local field');
 region.delta*=f;for(let i=0;i<field.length;i++)field[i]*=f;return region
}
export function installLocalShape(s){
 if(s.localShapeFields)return;
 const ms=s.raw.physique.measurements;
 if(ms.length!==LOCAL_COUNT)throw Error('Unexpected local sculpt measurement count');
 const regions=ms.map(m=>safeRange(s,regionField(s,m)));
 for(let i=0;i<ms.length;i++){ms[i].localIndex=i;ms[i].localDelta=regions[i].delta;ms[i].localResponses=Float32Array.from(regions,r=>response(ms[i],r.field))}
 const union=new Float32Array(s.templateVertices.length);for(const {field} of regions)for(let i=0;i<field.length;i++)if(field[i])union[i]=1;const t=affectedTriangles(s,union);s.checkLocalShape=(base,now)=>safeTriangles(base,now,t);
 s.localShapeFields=regions.map(({field})=>{const indices=[],deltas=[];for(let i=0;i<field.length;i+=3)if(field[i]||field[i+1]||field[i+2]){indices.push(i/3);deltas.push(field[i],field[i+1],field[i+2])}return {indices:Uint16Array.from(indices),deltas:Float32Array.from(deltas)}})
}
export function localMeasurement(m,id){return id?.localShape&&m.localResponses?dot(m.localResponses,id.localShape):0}
export function applyLocalMeasurement(m,id,target,current){
 if(!Number.isInteger(m.localIndex)||!(m.localDelta>0))return false;
 const a=Float32Array.from(id.localShape||new Float32Array(LOCAL_COUNT)),wanted=a[m.localIndex]+(target-current)/m.localDelta;
 a[m.localIndex]=Math.max(LOCAL_MIN,Math.min(LOCAL_MAX,wanted));setLocalShape(id,a);return Math.abs(a[m.localIndex]-wanted)<1e-5
}
