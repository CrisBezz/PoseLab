import {copyLocalShape} from './local-shape.js?v=P51.0';
import {isStylised,setStylised,coefficientBounds,measurementBounds} from './shape-mode.js?v=P51.0';
// Direct body shaping is an adapter for existing measured physique and named
// GNM proportion sliders. No second shape basis or deformation kernel.
import {measureValue,setMeasurement} from './physique.js?v=P51.0';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const palette=['#48d5de','#f9b64d','#e887c8','#9ad959','#6da3ff','#e6a3ff','#eb7a73','#80cfb2','#b29cff','#ffd16a','#f19554','#79bdff','#a7e176','#d08be9','#ff7593','#f5c966'];
const avg=(v,ids)=>[0,1,2].map(k=>ids.reduce((s,i)=>s+v[3*i+k],0)/ids.length);
const mid=(a,b,t=.5)=>a.map((x,i)=>x+(b[i]-x)*t);
function ell(c,r){return {c:[...c],r:[...r]}}
export function buildBodyZones(s){
 const v=s.templateVertices,visible=new Uint8Array(v.length/3);for(const i of s.visibleTriangles)visible[i]=1;
 const j=n=>Array.from(s.templateJoints.subarray(s.jointMap[n]*3,s.jointMap[n]*3+3));
 // Find real exterior surface close to a neutral anatomical target from
 // front/back. Choose near XY first, then depth; no world-space fake patches.
 function surface(c,side,r=.038){
  let best=null,score=Infinity;for(let i=0;i<visible.length;i++){if(!visible[i])continue;
   const dx=v[3*i]-c[0],dy=v[3*i+1]-c[1];if(Math.abs(dx)>r||Math.abs(dy)>r)continue;
   const dz=v[3*i+2]-c[2];const cost=(dx*dx+dy*dy)*3+Math.max(0,-side*dz)**2*2-side*dz*.025;
   if(cost<score){score=cost;best=Array.from(v.subarray(i*3,i*3+3))}
  }return best||c;
 }
 const frontBack=(c,r)=>[ell(surface(c,1),r),ell(surface(c,-1),r)];
 const mirrored=(c,r)=>[ell(c,r),ell([-c[0],c[1],c[2]],r)];
 const bilateral=(rightCentre,r)=>[...frontBack(rightCentre,r),...frontBack([-rightCentre[0],rightCentre[1],rightCentre[2]],r)];
 const measurements=s.raw.physique.measurements;
 const mZone=(m,patches,k)=>({key:'measure:'+m.label,label:m.label,measurement:m,measurementSet:measurements,patches,color:palette[k%palette.length]});
 const terms=m=>m.terms.map(t=>[avg(v,t.lo),avg(v,t.hi)]);
 const physique=[];
 for(const m of measurements.filter(m=>m.region==='body')){
  const q=terms(m),p=q[0],label=m.label;let patches;
  if(label.endsWith('width')){
   patches=p.map(c=>ell([c[0]*.94,c[1],c[2]+.040],[.044,.052,.066]));
  }else if(label==='Chest depth'){
   patches=[ell(surface([0,p[1][1]+.045,.02],1),[.044,.045,.047]),ell(p[0],[.065,.060,.065])];
  }else if(label==='Chest projection'){
   patches=[...mirrored(surface([.084,p[1][1]-.025,.02],1),[.047,.048,.05])];
   // Surface positions are computed independently for each side.
   patches[1].c=surface([-.084,p[1][1]-.025,.02],1);
  }else if(label.endsWith('depth')){
   patches=[ell(p[0],[.066,.050,.058]),ell(p[1],[.060,.051,.059])];
  }else{
   // Existing four radial spans: derive both limbs' actual cross-section
   // centroids and front/back/lateral contact regions from their supports.
   patches=[];for(let k=0;k<4;k+=2){const a=q[k],b=q[k+1],c=mid(mid(...a),mid(...b));
    const r=label==='Thigh thickness'?[.063,.066,.068]:label==='Calf thickness'?[.046,.061,.048]:[.042,.046,.043];
    for(const p of [...a,...b])patches.push(ell(p,r));
   }
  }physique.push(mZone(m,patches,physique.length));
 }
 const proportions=[];
 function bone(label,index,min,max,patches){proportions.push({key:'proportion:'+index,label,index,min,max,patches,color:palette[proportions.length%palette.length]})}
 const spineAt=(y,r)=>frontBack([0,y,.01],r),limb=(a,b,r,t=.5)=>bilateral(mid(j('right_'+a),j('right_'+b),t),r);
 const lower=mid(j('hips'),j('spine_1'),.85),upper=mid(j('spine_2'),j('spine_3'),.85),neck=mid(j('neck'),j('head'));
 const large=[.053,.049,.055],arm=[.045,.054,.045],leg=[.058,.070,.060];
 bone('Spine Length',8,-3,3,spineAt(j('spine_2')[1],large));
 bone('Neck Length',9,-3,3,frontBack(neck,[.034,.027,.045]));
 bone('Shoulder Width',10,-3,3,bilateral(j('right_arm'),[.052,.044,.057]));
 bone('Upper Arm Length',11,-3,3,limb('arm','elbow',arm));
 bone('Forearm Length',12,-3,3,limb('elbow','hand',arm));
 bone('Hip Width (skeletal)',13,-3,3,mirrored([.156,j('hips')[1]+.04,.04],[.048,.045,.061]));
 bone('Thigh Length',14,-3,3,limb('leg','knee',leg));
 bone('Shin Length',15,-3,3,limb('knee','foot',leg));
 const named=[['Clavicle span',bilateral(mid(j('right_shoulder'),j('right_arm'),.35),[.044,.035,.045])],['Lower torso height',frontBack(lower,large)],['Upper torso height',frontBack(upper,large)],['Neck base length',frontBack([0,j('neck')[1],j('neck')[2]],[.032,.026,.040])],['Foot length',limb('foot','toe_base',[.042,.032,.048],.67)],['Palm length',limb('hand','hand_middle_1',[.026,.026,.027],.65)],['Finger length',limb('hand_middle_1','hand_middle_3',[.024,.026,.022],.8)],['Thumb length',limb('hand_thumb_1','hand_thumb_3',[.018,.019,.019],.7)]];
 for(const [label,p] of named){const i=s.raw.physique.identityLabels.indexOf(label);if(i<0)throw Error('Missing GNM proportion '+label);bone(label,42+i,-2,2,p)}
 const face=measurements.filter(m=>m.region==='face').map((m,k)=>{
  const p=terms(m)[0],r=m.label==='Face height'?[.020,.012,.024]:m.label==='Nose width'?[.009,.010,.018]:[.014,.011,.021];return mZone(m,p.map(c=>ell(c,r)),k)
 });
 return {groups:[{key:'physique',label:'Body measurements',zones:physique},{key:'proportions',label:'Skeletal proportions',zones:proportions},{key:'face',label:'Face measurements',zones:face}],base:v,visible};
}
export function bodyTargets(model,zones,count){
 if(count!==model.base.length/3)throw Error('Body target topology mismatch');
 const owner=new Uint8Array(count),weight=new Float32Array(count),visible=new Float32Array(count),colors=zones.map(z=>z.color);
 for(let i=0;i<count;i++){if(!model.visible[i])continue;let best=0,id=0;
  for(let k=0;k<zones.length;k++)for(const {c,r} of zones[k].patches){
   const dx=(model.base[3*i]-c[0])/r[0],dy=(model.base[3*i+1]-c[1])/r[1],dz=(model.base[3*i+2]-c[2])/r[2];
   const q=1-dx*dx-dy*dy-dz*dz;if(q>best){best=q;id=k+1}
  }
  if(best>.02){owner[i]=id;weight[i]=visible[i]=Math.pow(best,.55)}
 }
 return {zones,owner,weight,visible,colors};
}
function value(z,identity){return z.measurement?measureValue(z.measurement,identity):identity[z.index]}
function range(z,identity,stylised){const m=z.measurement||z,v=value(z,identity),[lo,hi]=z.measurement?measurementBounds(m,stylised,identity):coefficientBounds(m.min,m.max,stylised);return [Math.min(lo,v),Math.max(hi,v)]}
export function bodyZoneValue(z,identity,stylised=isStylised(identity)){const [a,b]=range(z,identity,stylised);return clamp((value(z,identity)-a)/(b-a))}
export function bodyZoneDisplay(z,identity,stylised=isStylised(identity)){return z.measurement?(100*value(z,identity)).toFixed(1)+' cm':Math.round(bodyZoneValue(z,identity,stylised)*100)+'%'}
export function bodyZoneApply(z,source,amount,stylised=isStylised(source)){const dest=copyLocalShape(setStylised(Float32Array.from(source),stylised),source),[a,b]=range(z,source,stylised),target=a+clamp(amount)*(b-a);if(z.measurement){const exact=setMeasurement(z.measurement,dest,target,z.measurementSet);if(stylised&&!exact)Object.defineProperty(dest,'independentLimit',{value:true})}else dest[z.index]=target;return dest}
