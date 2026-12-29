// Original hairstyle library: authored directional patterns on the actual
// head surface. All presets are editable H1 guides, not imported mesh assets.
// World metres, Y up, face +Z. Caller supplies the canonical/fitted scalp ray.
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,MAX_GUIDES} from './cards.js?v=H19.0';

export const STARTER_STYLES=Object.freeze([
 {id:'sidepart',label:'Side-part sweep',strandSettings:{density:24,clump:.38,curl:.06,flyaways:.035,lengthVariation:.18,width:.88}},
 {id:'centrepart',label:'Centre-part lob',strandSettings:{density:24,clump:.30,curl:.04,flyaways:.025,lengthVariation:.13,width:.90}},
 {id:'layers',label:'Long layered waves',strandSettings:{density:28,clump:.33,curl:.22,flyaways:.06,lengthVariation:.16,width:.92}},
 {id:'slickback',label:'Slicked-back taper',strandSettings:{density:24,clump:.50,curl:.02,flyaways:.01,lengthVariation:.10,width:.85}},
 {id:'curlycrop',label:'Tousled curly crop',strandSettings:{density:28,clump:.43,curl:.24,flyaways:.075,lengthVariation:.19,width:.80}},
 {id:'ponytail',label:'Gathered ponytail',strandSettings:{density:28,clump:.48,curl:.10,flyaways:.03,lengthVariation:.12,width:.84}},
 {id:'frenchbob',label:'French bob & fringe',dense:true,strandSettings:{density:30,clump:.40,curl:.05,flyaways:.025,lengthVariation:.08,width:.83}},
 {id:'pixie',label:'Textured pixie',dense:true,strandSettings:{density:26,clump:.36,curl:.12,flyaways:.06,lengthVariation:.17,width:.72}},
 {id:'pompadour',label:'Sculpted pompadour',dense:true,strandSettings:{density:30,clump:.48,curl:.04,flyaways:.025,lengthVariation:.10,width:.79}},
 {id:'coils',label:'Natural tight coils',dense:true,strandSettings:{density:30,clump:.22,curl:.35,flyaways:.06,lengthVariation:.20,width:.78}},
 {id:'silk',label:'Long straight curtain',dense:true,strandSettings:{density:30,clump:.32,curl:.015,flyaways:.015,lengthVariation:.09,width:.82}},
 {id:'twintails',label:'Twin low ponytails',dense:true,strandSettings:{density:30,clump:.55,curl:.08,flyaways:.03,lengthVariation:.12,width:.79}},
 {id:'lowbun',label:'Low wrapped bun',dense:true,strandSettings:{density:30,clump:.62,curl:.03,flyaways:.015,lengthVariation:.05,width:.82}},
 {id:'mohawk',label:'Textured mohawk',dense:true,strandSettings:{density:26,clump:.36,curl:.12,flyaways:.06,lengthVariation:.22,width:.73}}
].map(s=>Object.freeze({...s,strandSettings:Object.freeze(s.strandSettings)})));

const tau=Math.PI*2,V=p=>new T.Vector3(...p),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sm=x=>x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t;
const dir=(theta,phi)=>new T.Vector3(Math.sin(theta)*Math.sin(phi),Math.cos(theta),Math.sin(theta)*Math.cos(phi));
const rand=(i,k=0)=>{let n=Math.imul(i+1229,0x9e3779b1)^Math.imul(k+171,0x85ebca77);n=Math.imul(n^(n>>>16),0x21f0aaad);n=Math.imul(n^(n>>>15),0x735a2d97);return ((n^(n>>>15))>>>0)/4294967296};
const phiOf=d=>Math.atan2(d.x,d.z),thetaOf=d=>Math.acos(clamp(d.y,-1,1));
const slerp=(a,b,u)=>{
 const angle=Math.acos(clamp(a.dot(b),-1,1));
 if(angle<.0001)return a.clone().lerp(b,u).normalize();
 const s=Math.sin(angle);if(Math.abs(s)<1e-7)return a.clone().lerp(b,u).normalize();
 return a.clone().multiplyScalar(Math.sin((1-u)*angle)/s).addScaledVector(b,Math.sin(u*angle)/s).normalize()
};
// A modest widow/temple shape, exposed ear zone and longer back/nape.
// Front rays stop above the forehead; back rays stop at the actual nape.
function capEnd(phi){
 const c=Math.cos(phi),a=Math.abs(Math.sin(phi));
 if(c>.45)return 1.10+.12*Math.cos(phi*2)+.055*Math.cos(phi*5)-.035*a;
 if(c>-.25)return 1.34+(1-c)*.13;
 return 1.60+.36*sm(clamp((-c-.25)/.75,0,1));
}
function groupFor(d,theta){return theta<.56?'Crown':d.z>.42&&theta>.84?'Fringe':d.z<-.42?'Back':'Sides'}

// Root positions are distributed on a non-symmetric, hairline-aware cap.
// The two partings are narrow lanes, not a painted texture. Slight disorder
// avoids the perfectly even guide rows / identical haircut lengths of H2.
function capRoots(kind){
 const rings=kind==='ponytail'?[[.07,3],[.24,11],[.41,19],[.58,26],[.75,32],[.91,39]]:[[.065,4],[.205,12],[.35,20],[.50,27],[.65,32],[.80,36],[.95,38]];
 const result=[];let i=1;
 for(const [f,count] of rings)for(let j=0;j<count;j++){
  const id=i++,phi=(j+rand(id,3)*.56+(Math.floor(f*100)%2)*.31)*tau/count+f*1.11,theta=clamp(f+(rand(id,5)-.5)*.065,.022,.988)*capEnd(phi);
  let d=dir(theta,phi);
  if(kind==='sidepart'||kind==='centrepart'||kind==='layers'){
   const part=kind==='sidepart'?.26:kind==='layers'?-.16:0;
   // The part extends front to upper back, narrowest near the crown.
   const lane=.012+(1-f)*.005;
   if(d.z>-.68&&Math.abs(d.x-part)<lane){
    d.x=part+(d.x<part?-1:1)*lane;d.normalize();
   }
  }
  result.push({i:id,d,theta:thetaOf(d),phi:phiOf(d),f});
 }
 // Fill staggered areas between rings, rather than adding another regular
 // row. A real thin scalp part is built from closely spaced bilateral roots.
 const fillCount=kind==='ponytail'?23:kind==='curlycrop'||kind==='slickback'?55:27;
 for(let j=0;j<fillCount;j++){
  const id=i++,phi=j*2.399963+.19,frac=.34+.61*Math.sqrt(rand(id,3)),d=dir(frac*capEnd(phi),phi);
  const part=kind==='sidepart'?.26:kind==='layers'?-.16:0;
  if(['sidepart','centrepart','layers'].includes(kind)&&d.z>-.68&&Math.abs(d.x-part)<.018){d.x=part+(d.x<part?-1:1)*.018;d.normalize()}
  result.push({i:id,d,theta:thetaOf(d),phi:phiOf(d),f:frac});
 }
 if(['sidepart','centrepart','layers'].includes(kind)){
  const part=kind==='sidepart'?.26:kind==='layers'?-.16:0;
  for(let j=0;j<16;j++)for(const side of [-1,1]){
   const a=mix(-.91,1.22,j/15),x=part+side*(.012+.003*Math.sin(a*3)),rest=Math.sqrt(1-x*x);
   const d=new T.Vector3(x,rest*Math.cos(a),rest*Math.sin(a)),id=i++;
   result.push({i:id,d,theta:thetaOf(d),phi:phiOf(d),f:thetaOf(d)/capEnd(phiOf(d)),partLane:true});
  }
 }
 return result;
}

export function buildStarterStyle(kind,{scalpRay,scale=1}={}){
 if(!STARTER_STYLES.some(s=>s.id===kind))throw new Error('Unknown hairstyle starter.');
 if(typeof scalpRay!=='function'||!Number.isFinite(scale)||scale<.3||scale>3)throw new Error('Invalid scalp reference.');
 if(STARTER_STYLES.find(s=>s.id===kind).dense)return buildDenseStarter(kind,scalpRay,scale);
 const S=scale,guides=[],ray=(d,offset)=>scalpRay(d.toArray(),offset*S),top=ray(new T.Vector3(0,1,0),0);
 if(!top)throw new Error('The current head has no detectable scalp crown.');
 const topY=top.point[1],cx=top.point[0];
 const addPoint=(a,p)=>{if(p&&p.every(Number.isFinite)&&V(p).distanceTo(V(a.at(-1)))>.00065*S)a.push(p)};
 function add(root,pts,style,group){
  if(pts.length<2||guides.length>=MAX_GUIDES)return;
  guides.push(makeGuide(guides.length+1,group,pts,root.normal,style))
 }
 function surfacePath(root,a,b,lift,segments=6){
  const pts=[root.point];
  for(let k=1;k<=segments;k++){
   const u=k/segments,d=slerp(a,b,u),h=ray(d,.003+lift*sm(Math.min(1,u*2.1)));
   if(h)addPoint(pts,h.point);
  }
  return pts;
 }
 const styleVar=(id,w,t,seg,arch,twist=0)=>({width:clamp(w*S*(.86+.28*rand(id,9)),.004,.12),taper:clamp(t*(.8+.4*rand(id,11)),.04,1),twist:twist+(rand(id,19)-.5)*7,segments:seg,arch,tile:rand(id,12)>.78?2:rand(id,13)>.78?3:1});
 for(const r of capRoots(kind)){
  const {i,d,theta,phi,f}=r,root=ray(d,.0025);
  if(!root)continue;
  const n=V(root.normal),group=groupFor(d,theta),j=rand(i,15),j2=rand(i,17);
  if(kind==='curlycrop'){
   // Coiled guide centreline: actual loops along an outward/tangential stem,
   // progressively opening from the root rather than pre-bent flat ribbons.
   const taper=.60+.40*(1-sm(clamp((f-.65)/.35,0,1))),length=(.020+.023*j)*taper*S;
   const a=V(root.point),side=new T.Vector3().crossVectors(n,Math.abs(n.y)>.85?new T.Vector3(0,0,-1):new T.Vector3(0,1,0)).normalize();
   const tangent=new T.Vector3().crossVectors(side,n).normalize();
   // A short lower layer tracks the scalp under the outward coils. This
   // is real groom guides (not a coloured scalp cap); it breaks scalp gaps.
   if(i%5<3){
    const travel=(.20+.48*Math.max(0,d.y)+.20*Math.max(0,d.z))*(.85+.30*j),axis=new T.Vector3(1,0,0),aim=d.clone().applyAxisAngle(axis,-travel);
    const pts=surfacePath(root,d,aim,.004+.003*j2,5);
    add(root,pts,styleVar(i,.043*taper,.58,14,.15,(j-.5)*20),group);continue
   }
   const stem=n.clone().multiplyScalar(.90).addScaledVector(tangent,.48*(j2-.3)).normalize(),b=side.clone().addScaledVector(stem,-side.dot(stem)).normalize(),c=new T.Vector3().crossVectors(stem,b).normalize();
   const pts=[root.point],phase=tau*rand(i,23),turns=1.10+.62*rand(i,25),rad=(.0045+.005*j2)*taper*S;
   for(let k=1;k<=13;k++){
    const u=k/13,ang=phase+u*tau*turns,radius=rad*sm(Math.min(1,u*3.6))*(1-.18*u);
    const p=a.clone().addScaledVector(stem,length*u).addScaledVector(b,radius*Math.cos(ang)).addScaledVector(c,radius*Math.sin(ang));
    addPoint(pts,p.toArray());
   }
   add(root,pts,styleVar(i,.019*taper,.30,24,.14,(j-.5)*52),group);continue
  }
  if(kind==='slickback'){
   const axis=new T.Vector3(1,0,0),side=Math.abs(d.x),upper=Math.max(0,d.y);
   // Crown sweeps backwards along the head; shorter temple/nape guides
   // gradually recede. Root coverage remains dense along the hairline.
   const travel=(.28+.92*upper+.34*Math.max(0,d.z))*(.84+.31*j)*(1-.23*side);
   const pts=[root.point],maxCap=capEnd(phi)+.13;
   for(let k=1;k<=6;k++){
    const u=k/6,e=d.clone().applyAxisAngle(axis,-travel*u);
    if(thetaOf(e)>Math.max(maxCap,capEnd(phiOf(e))+.13))break;
    const h=ray(e,.003+(.004+.008*upper)*Math.sin(u*Math.PI*.78));if(h)addPoint(pts,h.point)
   }
   if(pts.length<2){const e=d.clone().applyAxisAngle(axis,-.07),h=ray(e,.005);if(h)addPoint(pts,h.point)}
   add(root,pts,styleVar(i,.034*(.90+.10*upper),.34,16,.10,(j2-.5)*18),group);continue
  }
  if(kind==='ponytail'){
   const end=dir(1.23+(j-.5)*.21,Math.PI+(j2-.5)*.24);
   const pts=surfacePath(root,d,end,.009+.003*j,7);
   add(root,pts,styleVar(i,.027,.16,16,.12,(j-.5)*18),group);continue
  }
  // 3 individually designed parting/fall profiles. Hair flows over the true
  // scalp first, then off the head in side/back curtains, not through face.
  const part=kind==='sidepart'?.26:kind==='layers'?-.16:0,side=d.x<part?-1:1;
  const back=clamp((-d.z+.16)/1.12,0,1),front=clamp((d.z+.13)/.95,0,1);
  const endPhi=side*clamp(Math.max(kind==='sidepart'?.96:1.03,Math.abs(phi)+.14),.96,3.11);
  const endTheta=mix(1.44,1.82,back)+(j-.5)*.13;
  const end=dir(endTheta,endPhi+(j2-.5)*.18);
  if(kind==='sidepart'){
   // A sculpted low asymmetrical sweep, with the longer section traversing
   // the crown and softly curved towards the temple. Narrow side tucked.
   const longSide=side<0,reach=clamp((.45+.43*front+.30*longSide+.22*(1-f))*(.86+.23*j),.44,1);
   const aim=slerp(d,end,reach),pts=surfacePath(root,d,aim,(.009+.010*(longSide?1:0))*(1-.28*f),6);
   const last=V(pts.at(-1)),normal=V(ray(aim,.014)?.normal||root.normal),hang=longSide?.025+.021*front:.008+.009*front;
   const p=last.clone().addScaledVector(normal,.006*S).add(new T.Vector3(side*.002,-hang*(.75+.5*j)*S,-(.009+.007*j2)*S));
   addPoint(pts,p.toArray());
   add(root,pts,styleVar(i,longSide?.035:.031,longSide?.32:.30,16,.18,side*(j-.5)*22),group);continue
  }
  const isLong=kind==='layers';
  const pts=surfacePath(root,d,end,isLong?.017:.013,7);
  const last=V(pts.at(-1)),out=new T.Vector3(end.x,0,end.z).normalize();
  const frame=isLong?.20*front:.13*front,base=isLong?.327:.254;
  // Crown layers and face framing shorten subtly, preserving a broken hem.
  const depth=base-frame*.17-(1-f)*(isLong?.049:.025)+(j-.5)*(isLong?.047:.032);
  const targetY=topY-depth*S;
  const fall=Math.max(.021*S,last.y-targetY),phase=tau*(.10+.55*rand(i,21));
  const steps=isLong?7:5;
  for(let k=1;k<=steps;k++){
   const u=k/steps,wave=isLong?(.010+.009*j2)*Math.sin(phase+u*tau*1.18)*Math.sin(u*Math.PI*.92):.0035*Math.sin(phase+u*Math.PI)*u,
    width=isLong?.018:.011;
   // Move away from cheek/neck; face frames sit out at the temples.
   const p=last.clone().add(new T.Vector3(0,-fall*u,0)).addScaledVector(out,S*(width*sm(u)+wave));
   if(front>.3){const outward=side*(isLong?.009:.006)*S*sm(u);p.x+=outward;p.z+=.008*S*sm(u)}
   addPoint(pts,p.toArray())
  }
  add(root,pts,styleVar(i,isLong?.031:.029,isLong?.24:.36,isLong?22:18,.18,side*(j-.5)*(isLong?38:20)),group)
 }
 if(kind==='ponytail'){
  // Genuine scalp-rooted tail guides around the gathering zone, then a
  // backward arc and free tapered tail. No accessory or glued-on mesh.
  for(let j=0;j<30;j++){
   const i=301+j,a=j*2.399963,r=.22*Math.sqrt((j+.5)/30),d=dir(1.24+r*Math.cos(a),Math.PI+r*.86*Math.sin(a)),root=ray(d,.0028);
   if(!root)continue;
   const p=V(root.point),pts=[root.point],dx=(rand(i,5)-.5),spread=.016+.009*rand(i,21),drop=.235+.035*rand(i,12);
   for(let k=1;k<=10;k++){
    const u=k/10,arch=Math.sin(Math.min(1,u*1.55)*Math.PI*.87),wave=Math.sin(u*8+a)*.005;
    const v=p.clone().add(new T.Vector3(dx*spread*sm(u)+wave*u,-drop*Math.pow(u,1.23),-(.036*arch+.036*u+.007*Math.sin(u*6+a)*u)).multiplyScalar(S));
    addPoint(pts,v.toArray());
   }
   add(root,pts,styleVar(i,.030,.28,24,.18,dx*22),'Back')
  }
 }
 if(guides.length<20)throw Error('The current head did not provide enough scalp roots.');
 return guides;
}

// H20: deliberately authored, denser scalp patterns. These use the same
// authoritative guide/card schema and actual current-head rays as H9.
// Root distribution and curve recipes vary by cut, not a mesh scale preset.
function buildDenseStarter(kind,scalpRay,S){
 const guides=[],ray=(d,offset)=>scalpRay(d.toArray(),offset*S),top=ray(new T.Vector3(0,1,0),0);
 if(!top)throw Error('The current head has no detectable scalp crown.');
 const topY=top.point[1],cx=top.point[0];
 const rings=[[.045,5],[.13,14],[.23,23],[.33,32],[.43,40],[.53,45],[.63,49],[.73,52],[.83,54],[.94,56]];
 const roots=[];let index=1200;
 for(const [f,n] of rings)for(let j=0;j<n;j++){
  const i=index++,phi=tau*(j+.45*rand(i,3)+(Math.round(f*100)%2)*.35)/n+f*.69;
  const fraction=clamp(f+(rand(i,5)-.5)*.055,.01,.985);
  let d=dir(fraction*capEnd(phi),phi);
  if(['silk','twintails'].includes(kind)&&d.z>-.82&&Math.abs(d.x)<.017){d.x=(d.x<0?-1:1)*.017;d.normalize()}
  roots.push({i,d,f:fraction});
 }
 // Closely spaced bilateral part roots keep the natural centre lane narrow.
 if(['silk','twintails'].includes(kind))for(let k=0;k<20;k++)for(const side of [-1,1]){
  const a=mix(-.82,1.17,k/19),x=side*(.012+.002*Math.sin(a*3)),rest=Math.sqrt(1-x*x),d=new T.Vector3(x,rest*Math.cos(a),rest*Math.sin(a));roots.push({i:index++,d,f:thetaOf(d)/capEnd(phiOf(d))});
 }
 // Extra dispersed short coil roots fill inter-ring gaps; still editable.
 if(kind==='coils')for(let k=0;k<150;k++){const i=index++,phi=k*2.399963+.31,f=.25+.72*Math.sqrt(rand(i,4));roots.push({i,d:dir(f*capEnd(phi),phi),f})}
 // Extra front fringe roots and a short dense side layer at natural hairline.
 if(kind==='frenchbob')for(let j=0;j<38;j++){let phi=mix(-.88,.88,j/37),d=dir(capEnd(phi)*(.91+.035*Math.sin(j*2.4)),phi);roots.push({i:index++,d,f:.94})}
 const push=(pts,p)=>{if(p?.every(Number.isFinite)&&V(p).distanceTo(V(pts.at(-1)))>.00065*S)pts.push(p)};
 function add(root,pts,i,g,w,taper=.28,segments=20,arch=.16,twist=0){
  if(pts.length<2||guides.length>=MAX_GUIDES)return;
  guides.push(makeGuide(guides.length+1,g,pts,root.normal,{width:clamp(w*S*(.84+.32*rand(i,9)),.004,.12),taper,segments,arch,twist:twist+(rand(i,19)-.5)*8,tile:rand(i,12)>.83?2:rand(i,13)>.83?3:1}));
 }
 function follow(root,d,aim,lift,steps=7){
  const pts=[root.point];
  for(let k=1;k<=steps;k++){const u=k/steps,h=ray(slerp(d,aim,u),.003+lift*Math.sin(u*Math.PI*.78));if(h)push(pts,h.point)}
  return pts;
 }
 function shortFlow(root,d,aim,lift,steps=6){
  return follow(root,d,aim,lift,steps);
 }
 function freeFall(pts,aim,targetY,side,amp,phase,steps=10,clearance=.012){
  const p=V(pts.at(-1)),out=new T.Vector3(aim.x,0,aim.z).normalize(),drop=Math.max(.012*S,p.y-targetY);
  for(let k=1;k<=steps;k++){
   const u=k/steps,w=amp*Math.sin(phase+u*tau*.85)*Math.sin(u*Math.PI);
   const q=p.clone().add(new T.Vector3(side*.005*S*sm(u),-drop*u,.004*S*sm(u))).addScaledVector(out,(clearance*sm(u)+w)*S);
   push(pts,q.toArray());
  }
 }
 const tailAnchor=side=>dir(1.48,side*2.10);
 for(const {i,d,f} of roots){
  const root=ray(d,.0025);if(!root)continue;
  const theta=thetaOf(d),phi=phiOf(d),side=d.x<0?-1:1,j=rand(i,15),j2=rand(i,17),n=V(root.normal),g=groupFor(d,theta),front=Math.max(0,d.z),crown=Math.max(0,d.y);
  if(kind==='pixie'||kind==='pompadour'||kind==='mohawk'){
   const crest=kind==='mohawk'?Math.exp(-Math.pow(d.x/.27,2))*Math.max(0,d.y+.20):kind==='pompadour'?Math.exp(-Math.pow(d.x/.74,2))*Math.max(0,d.y+.30)*(.35+.75*front):0;
   const length=kind==='pixie'?.17+.38*crown+.17*front:kind==='mohawk'?.09+.27*crest:.12+.85*crest;
   // Short tapered sides, longer asymmetrical top / swept raised crest.
   const axis=kind==='pixie'?new T.Vector3(.54,0,-.84).normalize():new T.Vector3(1,0,0);
   const travel=(.8+.35*j)*length*(kind==='pixie'?1: -1),aim=d.clone().applyAxisAngle(axis,travel);
   const cap=capEnd(phiOf(aim));if(thetaOf(aim)>cap+.16)aim.copy(dir(cap+.12,phiOf(aim)));
   const lift=kind==='pixie'?(.004+.013*crown)*(.75+.45*j):kind==='pompadour'?.004+.052*crest*(.85+.30*j):.003+.049*crest;
   let pts=shortFlow(root,d,aim,lift,7);
   if(kind==='mohawk'&&crest>.45){
    const p=V(pts.at(-1));push(pts,p.add(new T.Vector3(-side*.005,.018*crest,-.005).multiplyScalar(S)).toArray())
   }
   add(root,pts,i,g,kind==='pixie'?.022:kind==='mohawk'?.016+.010*crest:.023,.15+.25*j,kind==='pixie'?14:20,.12,(j-.5)*24);continue;
  }
  if(kind==='coils'){
   // Each spring is true guide geometry. A short surface layer beneath
   // the spring field gives a substantial, less patchy coil silhouette.
   const p=V(root.point),sidev=new T.Vector3().crossVectors(n,Math.abs(n.y)>.85?new T.Vector3(0,0,-1):new T.Vector3(0,1,0)).normalize();
   const tangent=new T.Vector3().crossVectors(sidev,n).normalize();
   const taper=.68+.32*sm(clamp((1-f)*1.4,0,1));
   if(i%5<2){
    const aim=d.clone().applyAxisAngle(new T.Vector3(1,0,0),-.21-.14*j);add(root,follow(root,d,aim,.006,5),i,g,.026,.45,14,.12);continue;
   }
   const stem=n.clone().addScaledVector(tangent,(j2-.5)*.36).normalize(),b=sidev.clone().addScaledVector(stem,-sidev.dot(stem)).normalize(),c=new T.Vector3().crossVectors(stem,b).normalize();
   const pts=[root.point],turns=2.15+.75*j,phase=tau*rand(i,23),length=(.043+.021*j)*taper*S,rad=(.004+.0025*j2)*S*taper;
   for(let k=1;k<=23;k++){
    const u=k/23,a=phase+u*tau*turns,r=rad*sm(Math.min(1,u*4))*(1-.18*u);
    push(pts,p.clone().addScaledVector(stem,length*u).addScaledVector(b,r*Math.cos(a)).addScaledVector(c,r*Math.sin(a)).toArray());
   }
   add(root,pts,i,g,.014*taper,.24,34,.12,(j-.5)*32);continue;
  }
  if(kind==='twintails'||kind==='lowbun'){
   const aim=kind==='lowbun'?dir(1.50+(j-.5)*.15,Math.PI+(j2-.5)*.18):tailAnchor(side);
   const pts=follow(root,d,aim,.008+.004*j,8);
   add(root,pts,i,g,.022,.14,22,.11,(j-.5)*18);continue;
  }
  // Straight curtains / rounded blunt bob with real directional fringe.
  const fringe=kind==='frenchbob'&&d.z>.42&&Math.abs(d.x)<.65&&(theta>.72||f>.60);
  if(fringe){
   const aim=dir(1.46+(j-.5)*.07,phi*.65+(j2-.5)*.12);
   const pts=follow(root,d,aim,.010+.006*j,8);
   add(root,pts,i,'Fringe',.021,.53,20,.11,(j-.5)*9);continue;
  }
  const back=clamp((-d.z+.16)/1.12,0,1),end=dir(1.45+.35*back+(j-.5)*.10,side*clamp(Math.max(1.04,Math.abs(phi)+.13),1.04,3.12));
  const pts=follow(root,d,end,kind==='silk'?.014:.012,8);
  const depth=kind==='silk'?.405-.035*(1-f)+.014*(j-.5):.225-.032*front+.015*(j-.5);
  freeFall(pts,end,topY-depth*S,side,kind==='silk'?.002:.007,tau*j2,kind==='silk'?12:6,kind==='silk'?.038:.012);
  add(root,pts,i,g,kind==='silk'?.023:.024,kind==='silk'?.34:.54,kind==='silk'?30:22,.15,(j-.5)*16);
 }
 if(kind==='twintails'||kind==='lowbun'){
  // Additional scalp-rooted strands form two free tails or wrapped bun.
  // A continuous actual curve from near the gathering region, not an accessory.
  const sides=kind==='twintails'?[-1,1]:[1];
  for(const side of sides)for(let k=0;k<(kind==='twintails'?60:100);k++){
   const i=index++,a=k*2.399963,r=.22*Math.sqrt((k+.5)/(kind==='twintails'?60:100)),aim=kind==='lowbun'?dir(1.50+r*Math.cos(a),Math.PI+r*Math.sin(a)):dir(1.48+r*Math.cos(a),side*2.10+r*Math.sin(a)),root=ray(aim,.0025);
   if(!root)continue;
   const pts=[root.point],base=V(root.point),j=rand(i,15),j2=rand(i,17);
   if(kind==='twintails'){
    const gather=ray(tailAnchor(side),.025);if(!gather)continue;
    const p=V(gather.point),dx=(j-.5)*.032,drop=.215+.045*j2;
    push(pts,base.clone().lerp(p,.5).add(new T.Vector3(side*.004,0,-.004).multiplyScalar(S)).toArray());
    push(pts,p.toArray());
    for(let l=1;l<=13;l++){
     const u=l/13,spread=side*(.023*Math.sin(Math.PI*u)+.019*u);
     push(pts,p.clone().add(new T.Vector3(spread+dx*sm(u),-drop*u,-.025*Math.sin(u*Math.PI*.72)-.027*u+.005*Math.sin(a+u*9)).multiplyScalar(S)).toArray());
    }
    add(root,pts,i,'Back',.025,.22,28,.14,dx*200);continue;
   }
   const centerHit=ray(dir(1.50,Math.PI),.041);if(!centerHit)continue;
   const c=V(centerHit.point),phase=a,turn=1.05+.16*j;
   // First sweep away from scalp, then wrap a flattened spiral in X/Y.
   const startVector=new T.Vector3(.030*Math.cos(phase),.030*Math.sin(phase),-.013).multiplyScalar(S);
   push(pts,base.clone().lerp(c.clone().add(startVector),.48).toArray());
   for(let l=0;l<=23;l++){
    const u=l/23,t=phase+tau*turn*u,rad=(.031-.018*u)*(.86+.22*j);
    const p=c.clone().add(new T.Vector3(rad*Math.cos(t),rad*.84*Math.sin(t),-.010-.014*Math.sin(Math.PI*u)-.008*j2).multiplyScalar(S));
    push(pts,p.toArray());
   }
   add(root,pts,i,'Back',.017,.32,36,.13,(j-.5)*16);
  }
 }
 if(guides.length<220)throw Error('The current head did not provide enough scalp roots for this starter.');
 return guides;
}
