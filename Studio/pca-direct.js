import {isStylised,coefficientBounds} from './shape-mode.js?v=P51.0';
import * as T from './vendor/three.module.js';

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const maxOf=a=>a.reduce((m,n)=>Math.max(m,n),0);
export function pcaZones(solver,field,controls,{skeletal=false}={}){
 const basis=field==='identity'?solver.idSparse:solver.exSparse;
 return controls.map(c=>{
  if(!basis[c.index]||!(c.max>c.min))throw Error('Invalid GNM PCA mode '+c.label);
  return {...c,field,skeletal,key:field+':'+c.index,color:'#'+new T.Color().setHSL((c.index*.61803398875)%1,.78,.58).getHexString(),solver};
 });
}
function surfaceMask(s,count){const surface=new Uint8Array(count);for(const v of s.visibleTriangles)surface[v]=1;return surface}
function surfaceInfluence(z,count,surface){
 const s=z.solver,b=(z.field==='identity'?s.idSparse:s.exSparse)[z.index],a=new Float32Array(count);
 let max=0;for(let i=0;i<b.count;i++){const v=b.indices[i];if(!surface[v])continue;const m=Math.hypot(b.deltas[i*3],b.deltas[i*3+1],b.deltas[i*3+2]);a[v]=m;max=Math.max(max,m)}
 if(max>0)for(let i=0;i<b.count;i++){const v=b.indices[i];if(a[v]>0)a[v]=Math.sqrt(a[v]/max)}
 return a;
}
export function pcaTargets(zones,count){
 const owner=new Uint8Array(count),visible=new Float32Array(count),z=zones[0];
 const weight=z?surfaceInfluence(z,count,surfaceMask(z.solver,count)):new Float32Array(count);
 for(let v=0;v<count;v++)if(weight[v]>0){owner[v]=1;visible[v]=weight[v]}
 return {zones,owner,weight,visible,colors:zones.map(z=>z.color)};
}
// PCA components overlap globally. Compare local strength relative to each
// component's peak, never fabricate anatomical labels or deform geometry here.
// The selected mode still shows its own full original influence.
export function pcaRegionPicker(zones,count){
 if(!zones.length)return ()=>null;
 const surface=surfaceMask(zones[0].solver,count),responses=zones.map(z=>surfaceInfluence(z,count,surface));
 return (ids,bary,previous=null)=>{
  let best=null,high=.12,prior=0;
  for(let k=0;k<zones.length;k++){
   const a=responses[k];let score=0;for(let i=0;i<3;i++)score+=a[ids[i]]*Math.max(0,bary[i]);
   if(zones[k]===previous)prior=score;if(score>high){high=score;best=zones[k]}
  }
  // Hysteresis avoids rapid colour switching when nearby global fields tie.
  return previous&&prior>.12&&prior>=.95*high?previous:best;
 };
}
const range=(z,a,stylised)=>{const [lo,hi]=coefficientBounds(z.min,z.max,z.field==='identity'&&stylised);return [Math.min(lo,a[z.index]),Math.max(hi,a[z.index])]};
export function pcaValue(z,a,stylised=isStylised(a)){const [lo,hi]=range(z,a,stylised);return clamp((a[z.index]-lo)/(hi-lo),0,1)}
export function pcaApply(z,a,u,stylised=isStylised(a)){const [lo,hi]=range(z,a,stylised),b=a.slice();b[z.index]=clamp(Math.round((lo+clamp(u,0,1)*(hi-lo))*20)/20,lo,hi);return b}
export function mountPcaControls(group,zones,{active,current,choose,toggle,automatic=()=>false,setAutomatic=()=>{}}){
 const row=document.createElement('div'),button=document.createElement('button'),picker=document.createElement('select'),hint=document.createElement('p'),auto=document.createElement('button');
 row.className='pca-mode-controls';button.type=auto.type='button';button.className=auto.className='wide';const title=group.querySelector('summary')?.textContent||'PCA';
 picker.setAttribute('aria-label',title+' mode');
 for(const z of zones)picker.add(new Option(z.label,z.key));
 picker.value=current()?.key||zones[0].key;
 const get=()=>zones.find(z=>z.key===picker.value)||zones[0];
 const sync=()=>{const z=get(),on=active(),isAuto=automatic();button.textContent='Viewport drag · '+(on?'ON':'OFF');button.setAttribute('aria-pressed',String(on));auto.textContent='Auto region pick · '+(isAuto?'ON':'OFF');auto.setAttribute('aria-pressed',String(isAuto));picker.style.color=z.color;
  hint.textContent=on?(isAuto?'Hover or touch a '+(z.skeletal?'bone':'surface region')+' to select its strongest relative influence. Drag left/right.':z.skeletal?'Drag an influenced bone left/right.':'Drag the selected coloured influence left/right.'):'Turn on drag, then hover or touch. Select a specific mode to lock an overlapping coefficient.';
 };
 picker.onchange=()=>{choose(get());sync()};auto.onclick=()=>{setAutomatic(!automatic());sync()};
 button.onclick=()=>{toggle(!active(),get());sync()};
 row.append(button,auto,picker,hint);group.insertBefore(row,group.children[1]||null);sync();return {select:z=>{picker.value=z.key;sync()},sync};
}
export function pcaJointInfluence(zone){
 const {solver:s,index}=zone,J=s.numControlJoints,v=s.idJointBasis.subarray(index*J*3,(index+1)*J*3),a=new Float32Array(J);
 for(let j=0;j<J;j++)a[j]=Math.hypot(v[j*3],v[j*3+1],v[j*3+2]);
 const max=maxOf(a);if(max>0)for(let j=0;j<J;j++)a[j]=Math.sqrt(a[j]/max);
 return a;
}
export function installPcaSkeleton({canvas,camera,getZone,active,dirty,getAutoZones=()=>null,onPick=z=>z}){
 const NS='http://www.w3.org/2000/svg',overlay=document.createElementNS(NS,'svg');
 overlay.setAttribute('class','pca-bone-overlay');overlay.setAttribute('aria-hidden','true');
 canvas.parentElement.append(overlay);
 let hover=null,map=true,zone=null,last=null,autoZones=null,autoInfluences=[];
 const clear=()=>{overlay.setAttribute('hidden','');hover=null};
 function project(){
  const z=getZone(),r=canvas.getBoundingClientRect();if(!z||!r.width||!r.height)return {r,lines:[],pts:[]};
  if(zone!==z){zone=z;last=pcaJointInfluence(z)}
  const s=z.solver,v=new T.Vector3(),pts=[],lines=[];
  camera.updateMatrixWorld();
  for(let j=0;j<s.numControlJoints;j++){
   v.fromArray(s.worldT,3*j).project(camera);pts.push(v.z>=-1&&v.z<=1?[(v.x+1)*r.width/2,(1-v.y)*r.height/2]:null);
  }
  for(let j=1;j<pts.length;j++){const p=s.jointParents[j];if(pts[p]&&pts[j])lines.push({a:pts[p],b:pts[j],alpha:Math.max(last[p],last[j])})}
  return {r,lines,pts};
 }
 function drawFrame(){
  if(!active()||(!map&&!hover)){clear();return}
  const {r,lines,pts}=project();if(!r.width)return;overlay.removeAttribute('hidden');overlay.setAttribute('viewBox','0 0 '+r.width+' '+r.height);
  const fragment=document.createDocumentFragment(),draw=(name,attrs)=>{const el=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);fragment.append(el)};
  for(const l of lines)draw('line',{x1:l.a[0],y1:l.a[1],x2:l.b[0],y2:l.b[1],stroke:l.alpha>0?zone.color:'#b4bfca','stroke-width':2+3*l.alpha,'stroke-opacity':.22+.78*l.alpha,'stroke-linecap':'round'});
  for(let j=0;j<pts.length;j++)if(pts[j]&&last[j]>.12)draw('circle',{cx:pts[j][0],cy:pts[j][1],r:2+3*last[j],fill:zone.color,'fill-opacity':.25+.75*last[j]});
  overlay.replaceChildren(fragment);
 }
 clear();
 return {active,clear,drawFrame,show:(z,m)=>{hover=z;map=m;dirty()},pick(e){
  const {r,lines,pts}=project(),x=e.clientX-r.left,y=e.clientY-r.top,limit=e.pointerType==='touch'?18:11,zones=getAutoZones();
  if(zones?.length){
   if(autoZones!==zones){autoZones=zones;autoInfluences=zones.map(pcaJointInfluence)}
   let best=null,dist=limit,selection=null;
   for(let j=0;j<pts.length;j++){const q=pts[j];if(!q)continue;const d=Math.hypot(x-q[0],y-q[1]);if(d<dist){dist=d;selection=[j,j,0]}}
   for(let j=1;j<pts.length;j++){const p=zone.solver.jointParents[j],a=pts[p],b=pts[j];if(!a||!b)continue;const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);if(d<dist){dist=d;selection=[p,j,t]}}
   if(!selection)return null;
   const [a,b,t]=selection;let high=.12,prior=0;for(let k=0;k<zones.length;k++){const field=autoInfluences[k],score=field[a]*(1-t)+field[b]*t;if(zones[k]===zone)prior=score;if(score>high){high=score;best=zones[k]}}
   if(prior>.12&&prior>=.95*high)best=zone;return best?onPick(best):null;
  }
  if(pts.some((p,j)=>p&&last[j]>.12&&Math.hypot(x-p[0],y-p[1])<limit))return zone;
  for(const {a,b,alpha} of lines){if(alpha<.12)continue;const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
   if(Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<limit)return zone;
  }
  return null;
 }};
}
