// Facial hair fields authored on the verified canonical GNM head in metres.
// Each sample is ray-projected onto a real exterior face, then evaluated on
// the current indexed GNM identity with the exact same triangle barycentrics.
// No face-shaped proxy, generic sphere, or automatic likeness inference.
import * as T from '../Studio/vendor/three.module.js';
import {GROUPS,MAX_GUIDES,makeGuide} from './cards.js?v=H19.0';
export const FACIAL_STYLES=Object.freeze([
 {id:'brows',label:'Natural eyebrows',count:44,defaultGroup:'Fringe'},
 {id:'moustache',label:'Natural moustache',count:38,defaultGroup:'Sides'},
 {id:'beard',label:'Short boxed beard',count:96,defaultGroup:'Back'},
 {id:'goatee',label:'Chin goatee',count:44,defaultGroup:'Crown'},
].map(Object.freeze));
const V=p=>new T.Vector3(...p),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const jitter=(i,k=0)=>{let n=(Math.imul(i+31,0x9e3779b1)^Math.imul(k+91,0x85ebca77))>>>0;n=Math.imul(n^(n>>>16),0x21f0aaad);n=Math.imul(n^(n>>>15),0x735a2d97);return ((n^(n>>>15))>>>0)/4294967296};
const lerp=(a,b,u)=>a+(b-a)*u;
const smooth=x=>x*x*(3-2*x);
function fields(kind){
 const a=[];let i=0;
 function add(x,y,dx,dy,depth,w,len=1){a.push({x,y,dx,dy,depth,w,len,i:++i})}
 if(kind==='brows'){
  // Two tapered arches, slightly raised medial front and descending temple.
  for(let col=0;col<11;col++)for(const side of [-1,1])for(let row=0;row<2;row++){
   const u=(col+.15+.45*jitter(i,1))/11,arc=1.617+.006*Math.sin(u*2.9)-.004*u*u,thick=.0046*(1-.7*u);
   add(side*(.017+.032*u),arc+thick*(row-.5)+(.0012*(jitter(i,2)-.5)),side*(.0048+.0045*u),.0028*(1-u)-.0032*u,.0010,.004+.0011*(1-u));
  }
 }else if(kind==='moustache'){
  // Keep clear of nostrils and the lip surface. Central split, downward
  // sweep with taper toward ends; two staggered coverage rows.
  for(let col=0;col<10;col++)for(const s of [-1,1])for(let row=0;row<2;row++){
   if(col===9&&row===0)continue;
   const u=(col+.16+.5*jitter(i,1))/10,upper=1.553-.009*u*u;
   add(s*(.0029+.028*u),upper-.0049*row+.0011*(jitter(i,2)-.5),s*(.004+.004*u),-.0055-.006*u,.0018,.0044+.0008*(1-u));
  }
 }else{
  // Staggered tight coverage on a tapered neckline rather than uniform
  // random scattering (which leaves islands of discontinuous hair).
  const cols=kind==='beard'?24:11,rows=4,span=kind==='beard'?.065:.027;
  for(let col=0;col<cols;col++)for(let row=0;row<rows;row++){
   const x=((col+.24+.45*jitter(i,19))/cols*2-1)*span,u=Math.abs(x)/span;
   const bottom=kind==='beard'?1.492+.037*u*u:1.495+.008*u*u;
   const top=kind==='beard'?1.521+.045*Math.pow(u,1.65):1.520+.002*u;
   const y=lerp(bottom,top,(row+.19+.50*jitter(i,31))/rows);
   const length=.87+.25*jitter(i,4),side=x<0?-1:1,dx=-side*(kind==='beard'?.0035:.0015)*(1-.25*u),dy=-(kind==='beard'?.012:.011)*length;
   add(x,y,dx,dy,kind==='beard'?.0024:.0032,.0074+.0015*jitter(i,7),length);
  }
 }
 return a;
}
function createSurface(canonical,positions){
 const p=canonical?.positions,q=canonical?.quads;
 if(!ArrayBuffer.isView(p)||p.length!==17821*3||!ArrayBuffer.isView(q)||q.length!==17662*4||!ArrayBuffer.isView(positions)||positions.length!==p.length||!p.every(Number.isFinite)||!positions.every(Number.isFinite)||!q.every(x=>Number.isInteger(x)&&x>=0&&x<17821))throw Error('Choose a verified GNM head before adding facial hair.');
 // Bucket triangles in small canonical XY cells. Only front facial region
 // is placed in these cells; rays evaluate maximum +Z surface first.
 const bins=new Map(),size=.008,baseX=-.09,baseY=1.475,key=(x,y)=>x+':'+y;
 const cellX=x=>Math.floor((x-baseX)/size),cellY=y=>Math.floor((y-baseY)/size);
 function tri(a,b,c){
  const ax=p[3*a],ay=p[3*a+1],az=p[3*a+2],bx=p[3*b],by=p[3*b+1],bz=p[3*b+2],cx=p[3*c],cy=p[3*c+1],cz=p[3*c+2],lowX=Math.min(ax,bx,cx),highX=Math.max(ax,bx,cx),lowY=Math.min(ay,by,cy),highY=Math.max(ay,by,cy);
  if(highX<-.09||lowX>.09||highY<1.475||lowY>1.65||Math.max(az,bz,cz)<.03)return;
  const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-12)return;
  const t={a,b,c,ax,ay,az,bx,by,bz,cx,cy,cz,den};
  for(let x=cellX(lowX);x<=cellX(highX);x++)for(let y=cellY(lowY);y<=cellY(highY);y++){const k=key(x,y);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(t)}
 }
 for(let k=0;k<q.length;k+=4){tri(q[k],q[k+1],q[k+2]);tri(q[k],q[k+2],q[k+3])}
 const vec=i=>V(positions.subarray(i*3,i*3+3));
 return (x,y,lift)=>{
  let best=null,z=-Infinity;
  for(const t of bins.get(key(cellX(x),cellY(y)))||[]){
   const a=((t.by-t.cy)*(x-t.cx)+(t.cx-t.bx)*(y-t.cy))/t.den,b=((t.cy-t.ay)*(x-t.cx)+(t.ax-t.cx)*(y-t.cy))/t.den,c=1-a-b,depth=t.az*a+t.bz*b+t.cz*c;
   if(Math.min(a,b,c)>=-1e-7&&depth>z){z=depth;best={t,a,b,c}}
  }
  if(!best||z<.04)return null;
  const {t,a,b,c}=best,A=vec(t.a),B=vec(t.b),C=vec(t.c),n=B.clone().sub(A).cross(C.clone().sub(A));
  if(n.lengthSq()<1e-16)return null;n.normalize();if(t.den<0)n.negate();
  // Reject unstable reflected or folded photo-fit triangle; front-face
  // hair should not target an inside-out surface.
  if(n.z<-.2)return null;
  return {point:A.multiplyScalar(a).addScaledVector(B,b).addScaledVector(C,c).addScaledVector(n,lift).toArray(),normal:n.toArray()};
 }
}
export function buildFacialStyle(kind,{canonical,positions,group,firstId=1,limit=MAX_GUIDES,scale=1}={}){
 const meta=FACIAL_STYLES.find(s=>s.id===kind);if(!meta)throw Error('Unknown facial-hair style.');
 group??=meta.defaultGroup;
 if(!GROUPS.includes(group)||!Number.isInteger(firstId)||firstId<1||!Number.isInteger(limit)||limit<1||limit>MAX_GUIDES||!Number.isFinite(scale)||scale<.3||scale>3)throw Error('Invalid facial-hair guide settings.');
 const surface=createSurface(canonical,positions),out=[],all=fields(kind);
 const budget=Math.min(limit,all.length),sample=(arr,n)=>Array.from({length:n},(_,j)=>arr[Math.floor((j+.5)*arr.length/n)]);
 const candidates=budget===all.length?all:kind==='brows'||kind==='moustache'?
  [...sample(all.filter(p=>p.x<0),Math.ceil(budget/2)),...sample(all.filter(p=>p.x>0),Math.floor(budget/2))]:sample(all,budget);
 // A smaller budget samples evenly across the style, rather than cutting
 // off one brow or leaving half a beard ungroomed.
 for(let j=0;j<candidates.length;j++){
  const p=candidates[j],r=surface(p.x,p.y,.00055*scale);if(!r)continue;
  const points=[r.point],lengthScale=.85+.30*jitter(p.i,8);
  for(let k=1;k<=5;k++){
   const u=k/5,h=surface(p.x+p.dx*u*lengthScale,p.y+p.dy*u*lengthScale,(.00055+p.depth*Math.sin(u*Math.PI*.65))*scale);
   if(h&&V(h.point).distanceTo(V(points.at(-1)))>.00005)points.push(h.point);
  }
  if(points.length<3)continue;
  out.push(makeGuide(firstId+out.length,group,points,r.normal,{width:clamp(p.w*scale,.004,.012),taper:kind==='brows'?.14:.22,twist:(jitter(p.i,6)-.5)*10,segments:6,arch:.04,tile:2}));
 }
 if(out.length<Math.ceil(Math.min(limit,candidates.length)*.75))throw Error('Current GNM face is too distorted for a safe facial-hair fit.');
 return out;
}
