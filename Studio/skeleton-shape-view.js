// Project the *actual current GNM control skeleton*. The colour coded
// handles are an alternate picker for the same named proportion sliders.
import * as T from './vendor/three.module.js';
const SVG='http://www.w3.org/2000/svg';
const svg=(name,attrs={})=>{const e=document.createElementNS(SVG,name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e};
const hypot=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const avg=points=>points[0].map((_,k)=>points.reduce((s,p)=>s+p[k],0)/points.length);
const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const segDist=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],d=x*x+y*y,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/d)):0;return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-y*t)};
// Derive affected bones from direct GNM joint-length gradients, not names
// guessed from screen geometry. The aggregate spine overlaps two subgroups.
export function skeletalControls(s,zones){
 const J=s.numControlJoints;
 return zones.map(z=>{
  const rows=[];
  for(let j=1;j<J;j++){const p=s.jointParents[j];let dot=0,den=0;
   for(let a=0;a<3;a++){const d=s.templateJoints[j*3+a]-s.templateJoints[p*3+a],g=s.idJointBasis[(z.index*J+j)*3+a]-s.idJointBasis[(z.index*J+p)*3+a];dot+=d*g;den+=d*d}
   if(den>1e-8)rows.push({j,p,response:dot/den});
  }
  const max=Math.max(...rows.map(r=>Math.abs(r.response)));
  const bones=rows.filter(r=>Math.abs(r.response)>max*.15&&Math.abs(r.response)>.001);
  if(!bones.length)throw Error('No direct GNM bone response for '+z.label);
  return {zone:z,bones,aggregate:z.label==='Spine Length'};
 });
}
export function projectSkeletalControls(s,camera,w,h,controls){
 camera.updateMatrixWorld();const pts=[],v=new T.Vector3();
 for(let i=0;i<s.numControlJoints;i++){
  v.fromArray(s.worldT,i*3).project(camera);pts.push(v.z>=-1&&v.z<=1?[(v.x+1)*w/2,(1-v.y)*h/2,v.z]:null);
 }
 const groups=[];
 for(const ctrl of controls){
  const lines=ctrl.bones.flatMap(({j,p})=>pts[j]&&pts[p]?[{a:pts[p],b:pts[j],j,p}]:[]);
  if(!lines.length)continue;
  if(ctrl.aggregate){const p0=pts[s.jointMap.hips],p1=pts[s.jointMap.spine_3];if(p0&&p1)groups.push({zone:ctrl.zone,lines:[{a:[p0[0]-23,p0[1]],b:[p1[0]-23,p1[1]],j:null,p:null}],origin:midpoint(p0,p1),ideal:[(p0[0]+p1[0])/2-23,(p0[1]+p1[1])/2],aggregate:true,depth:(p0[2]+p1[2])/2});continue}
  for(const side of ['center','left','right']){
   const rays=lines.filter(l=>{const name=s.jointNames[l.j];return side==='center'?!/^(left|right)_/.test(name):name.startsWith(side+'_')});
   if(!rays.length)continue;const centers=rays.map(l=>midpoint(l.a,l.b)),origin=avg(centers),depth=avg(rays.map(l=>[l.a[2],l.b[2]]))[0];
   groups.push({zone:ctrl.zone,lines:rays,origin,ideal:origin.slice(),aggregate:false,depth});
  }
 }
 // Small screen-space proportion handles stay readable when short bones
 // overlap. Thin leaders make every displaced handle's actual location clear.
 const candidates=[[0,0],[12,0],[-12,0],[0,-12],[0,12],[15,-15],[-15,-15],[15,15],[-15,15],[24,0],[-24,0],[0,-24],[0,24],[25,-18],[-25,-18],[25,18],[-25,18],[32,0],[-32,0],[0,-32],[0,32],[32,24],[-32,24],[32,-24],[-32,-24],[42,0],[-42,0],[0,-42],[0,42]];
 const placed=[];
 for(const g of groups){
  if(g.ideal[0]<-40||g.ideal[0]>w+40||g.ideal[1]<-40||g.ideal[1]>h+40){g.handle=null;continue}
  let best=null,score=Infinity;for(const [x,y] of candidates){const p=[g.ideal[0]+x,g.ideal[1]+y];if(p[0]<8||p[0]>w-8||p[1]<8||p[1]>h-8)continue;const overlap=placed.reduce((s,k)=>s+Math.max(0,19-hypot(p,k))**2,0),cost=overlap*30+x*x+y*y;if(cost<score){score=cost;best=p}}
  g.handle=best;if(best)placed.push(best);
 }
 return {pts,groups};
}
export function pickSkeletalControl(projection,p,forced='',touch=false){
 const groups=projection.groups.filter(g=>!forced||g.zone.key===forced);let best=null,distance=touch?16:12;
 // A visible handle has priority over crossing bones.
 for(const g of groups)if(g.handle){let d=hypot(p,g.handle);if(d<distance){distance=d;best=g.zone}}
 if(best)return best;
 distance=touch?11:7;for(const g of groups)for(const l of g.lines){const d=segDist(p,l.a,l.b);if(d<distance){distance=d;best=g.zone}}
 return best;
}
export function installSkeletonShapeView({canvas,camera,solver,zones,active,dirty}){
 const controls=skeletalControls(solver,zones),overlay=svg('svg',{class:'shape-bone-overlay','aria-hidden':'true'});overlay.setAttribute('hidden','');canvas.parentElement.append(overlay);
 let hover=null,map=true;
 function projection(){const r=canvas.getBoundingClientRect();return {r,...projectSkeletalControls(solver,camera,r.width,r.height,controls)}}
 function drawFrame(){
  if(!active()){overlay.setAttribute('hidden','');return}
  const {r,pts,groups}=projection();if(!r.width||!r.height)return;overlay.removeAttribute('hidden');overlay.setAttribute('viewBox','0 0 '+r.width+' '+r.height);
  const layer=document.createDocumentFragment();
  function line(a,b,color,width,opacity,dash){const e=svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:color,'stroke-width':width,'stroke-opacity':opacity,'stroke-linecap':'round'});if(dash)e.setAttribute('stroke-dasharray',dash);layer.append(e)}
  for(let j=1;j<pts.length;j++){const a=pts[solver.jointParents[j]],b=pts[j];if(a&&b)line(a,b,'#bfccd8',2.5,.60)}
  for(const p of pts)if(p)layer.append(svg('circle',{cx:p[0],cy:p[1],r:2.1,fill:'#dae6ee','fill-opacity':.70}));
  // All direct regions, then the selected region, so the latter stays clear.
  for(const g of [...groups.filter(g=>g.zone!==hover),...groups.filter(g=>g.zone===hover)]){
   const selected=g.zone===hover,alpha=selected?1:map?(hover?.45:.86):0,color=g.zone.color;
   if(alpha===0)continue;
   for(const l of g.lines)line(l.a,l.b,color,selected?5:3.5,alpha,g.aggregate?'4 4':null);
   if(!g.handle)continue;
   if(hypot(g.origin,g.handle)>7)line(g.origin,g.handle,color,1.25,alpha,'2 2');
   const circle=svg('circle',{cx:g.handle[0],cy:g.handle[1],r:selected?7.6:5.7,fill:color,'fill-opacity':alpha,stroke:'#182029','stroke-width':1.4,'stroke-opacity':alpha,'data-bone-zone':g.zone.key});
   layer.append(circle);
  }
  overlay.replaceChildren(layer);
 }
 return {active,controlFor:z=>controls.find(c=>c.zone===z),show:(z,m)=>{hover=z;map=m;dirty()},clear:()=>{hover=null;overlay.setAttribute('hidden','')},drawFrame,pick:(e,forced)=>{const {r,...p}=projection();return pickSkeletalControl(p,[e.clientX-r.left,e.clientY-r.top],forced,e.pointerType==='touch')}};
}
