import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';import {extendModel} from '../Studio/model.js';import {newState,applyPreset} from '../Studio/pose.js';import {bodyHeight,yawSilhouette} from '../Studio/physique-fit.js';import {extractMask} from '../Studio/physique-mask.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e));
const W=640,H=640;
// Independent projected triangle rasterizer (not fitting scanline features).
function render(v,axis){
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(let i=0;i<v.length;i+=3){x0=Math.min(x0,v[i+axis]);x1=Math.max(x1,v[i+axis]);y0=Math.min(y0,v[i+1]);y1=Math.max(y1,v[i+1])}
 const scale=Math.min((W-36)/(x1-x0),(H-36)/(y1-y0)),xmid=(x0+x1)/2,ymid=(y0+y1)/2;
 const projected=new Float64Array(v.length);for(let i=0;i<v.length;i+=3){projected[i]=W/2+(v[i+axis]-xmid)*scale;projected[i+1]=H/2-(v[i+1]-ymid)*scale;projected[i+2]=axis===0?v[i+2]:-v[i]}
 const pixels=new Uint8Array(W*H*4),zbuf=new Float32Array(W*H).fill(-Infinity);
 for(let i=0;i<pixels.length;i+=4)pixels.set([238,236,229,255],i);
 const edge=(ax,ay,bx,by,x,y)=>(x-ax)*(by-ay)-(y-ay)*(bx-ax);
 const tri=s.visibleTriangles;
 for(let j=0;j<tri.length;j+=3){
  const a=tri[j]*3,b=tri[j+1]*3,c=tri[j+2]*3,ax=projected[a],ay=projected[a+1],bx=projected[b],by=projected[b+1],cx=projected[c],cy=projected[c+1],den=edge(ax,ay,bx,by,cx,cy);
  if(Math.abs(den)<1e-7)continue;
  const dx=v[b]-v[a],dy=v[b+1]-v[a+1],dz=v[b+2]-v[a+2],ex=v[c]-v[a],ey=v[c+1]-v[a+1],ez=v[c+2]-v[a+2];let nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;const norm=Math.hypot(nx,ny,nz)||1;nx/=norm;ny/=norm;nz/=norm;
  const shade=Math.round(103+56*Math.abs(.3*nx+.5*ny+.8*nz));
  for(let y=Math.max(0,Math.floor(Math.min(ay,by,cy)));y<=Math.min(H-1,Math.ceil(Math.max(ay,by,cy)));y++)for(let x=Math.max(0,Math.floor(Math.min(ax,bx,cx)));x<=Math.min(W-1,Math.ceil(Math.max(ax,bx,cx)));x++){
   const u=edge(bx,by,cx,cy,x+.5,y+.5)/den,w=edge(cx,cy,ax,ay,x+.5,y+.5)/den,t=1-u-w;if(u<0||w<0||t<0)continue;
   const z=u*projected[a+2]+w*projected[b+2]+t*projected[c+2],k=y*W+x;if(z>zbuf[k]){zbuf[k]=z;pixels.set([shade,shade-10,shade-17,255],k*4)}
  }
 }
 return {pixels,scale,xmid,ymid};
}
const error=(a,b)=>Math.sqrt(a.reduce((z,x,i)=>z+(x-b[i])**2,0)/a.length);


import {fitPosedPhysique,posedPhysiqueSample,JOINT_GUIDES} from '../Studio/posed-physique-fit.js';
import {installLocalShape,setLocalShape} from '../Studio/local-shape.js';
import {setStylised} from '../Studio/shape-mode.js';
const src=newState(s),truth=newState(s);
const evalV=st=>s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice();
const heldError=(a,b)=>[32,58,-41].map(angle=>error(yawSilhouette(a,s.visibleTriangles,angle),yawSilhouette(b,s.visibleTriangles,angle)));
for(const [pose,key,local] of [['stride','athletic',false],['wave','feminine',true]]){
 applyPreset(s,src.rotations,pose);truth.rotations.set(src.rotations);
 truth.identity.set(e.presets.find(p=>p.key===key).identity);setStylised(truth.identity,local);if(local){installLocalShape(s);const l=new Float32Array(16);l[0]=.55;l[3]=.4;l[5]=-.25;setLocalShape(truth.identity,l)}else setLocalShape(truth.identity,null);
 const before=evalV(src),target=evalV(truth),height=bodyHeight(s.vBind);
 const views=[0,2].map((axis,i)=>{
  const {pixels,scale,xmid,ymid}=render(target,axis),m=extractMask(pixels,W,H),frame={w:W,h:H,x0:m.x0,x1:m.x1,y0:m.y0,y1:m.y1,height:m.height,flip:false};
  const points=Object.fromEntries(JOINT_GUIDES.map(name=>{const j=3*s.jointMap[name],p=s.worldT;return [name,{x:(W/2+(p[j+axis]-xmid)*scale)/W,y:(H/2-(p[j+1]-ymid)*scale)/H}]}));
  return {frame,mask:m.mask,points};
 });
 const req={identity:Array.from(src.identity),rotations:Array.from(src.rotations),height,views,localRefine:local},original=JSON.stringify(req);
 const result=fitPosedPhysique(s,req);console.log(pose,key,local,result.before,result.after,result.localNote,'accepted',result.acceptable);
 assert(result.acceptable);assert.equal(JSON.stringify(req),original);assert(result.after.outlineRMS<result.before.outlineRMS*.72);
 const next=newState(s);next.rotations.set(src.rotations);next.identity.set(result.identity);setLocalShape(next.identity,result.localShape);setStylised(next.identity,!!result.localShape);
 const posed=evalV(next),held0=heldError(before,target),held1=heldError(posed,target);
 console.log('Held out true pose orthos',held0,held1,'vertex RMS mm',error(before,target)*Math.sqrt(3)*1000,error(posed,target)*Math.sqrt(3)*1000);
 assert(held1.reduce((a,b)=>a+b,0)<held0.reduce((a,b)=>a+b,0)*.7);
 assert(error(posed,target)<error(before,target)*.85);
 assert.deepEqual(Array.from(next.rotations),Array.from(src.rotations));
 const estimateReq=structuredClone(req),estimateSource=newState(s);estimateReq.rotations=Array.from(estimateSource.rotations);estimateReq.estimatePose=true;estimateReq.localRefine=false;
 const est=fitPosedPhysique(s,estimateReq);assert(est.referenceEstimate&&est.acceptable,'Estimated reference pose candidate should pass its stricter geometry guard');
 const neutralTruth=newState(s);neutralTruth.identity.set(truth.identity);setStylised(neutralTruth.identity,local);setLocalShape(neutralTruth.identity,truth.identity.localShape);
 const neutralNext=newState(s);neutralNext.identity.set(est.identity);const nv=evalV(neutralTruth),base=evalV(estimateSource),nv1=evalV(neutralNext),h0=heldError(base,nv),h1=heldError(nv1,nv);
 console.log('Independent estimated reference',pose,est.before,est.after,'bind RMS mm',error(base,nv)*Math.sqrt(3)*1000,error(nv1,nv)*Math.sqrt(3)*1000,'held-out neutral',h0,h1);
 assert(error(nv1,nv)<error(base,nv)*.92);
 assert(h1.reduce((a,b)=>a+b,0)<h0.reduce((a,b)=>a+b,0));assert(estimateReq.rotations.every(x=>x===0));
 const missingEstimate=structuredClone(estimateReq);delete missingEstimate.views[1].points.left_hand;assert.throws(()=>fitPosedPhysique(s,missingEstimate),/all twelve/);
 const wrong=structuredClone(req);wrong.views[1].points.left_knee.y+=.25;assert.throws(()=>fitPosedPhysique(s,wrong),/disagree vertically|outside/);
 const missing=structuredClone(req);missing.views[1].points={};assert.throws(()=>fitPosedPhysique(s,missing),/at least four/);
 const badMask=structuredClone(req);badMask.views[0].mask[0]=2;assert.throws(()=>fitPosedPhysique(s,badMask),/Invalid known-pose/);
 if(!local){
  const mirrored=structuredClone(req),v=mirrored.views[1],f=v.frame,x0=f.x0;f.x0=f.w-1-f.x1;f.x1=f.w-1-x0;f.flip=true;
  for(let y=0;y<H;y++)v.mask.subarray(y*W,(y+1)*W).reverse();
  Object.values(v.points).forEach(p=>p.x=1-p.x);
  const r=fitPosedPhysique(s,mirrored);assert(r.acceptable);assert(r.after.outlineRMS<.005);assert(Math.abs(r.after.outlineRMS-result.after.outlineRMS)<.00001);
  const wrongPose=structuredClone(req),wrongState=newState(s);applyPreset(s,wrongState.rotations,'tpose');wrongPose.rotations=Array.from(wrongState.rotations);
  let refused=false;try{refused=!fitPosedPhysique(s,wrongPose).acceptable}catch(e){refused=/differs too much|too short/.test(e.message)}
  assert(refused,'Incompatible current pose must be refused');
 }
}
const sample=posedPhysiqueSample(s,{identity:Array.from(src.identity),rotations:Array.from(src.rotations)});
const result=fitPosedPhysique(s,{identity:Array.from(src.identity),rotations:Array.from(src.rotations),height:sample.height,views:sample.samples,localRefine:false});
console.log('Live rendered sample',result.before,result.after,result.acceptable);assert(result.acceptable);
console.log('Known asymmetric pose preserved, actual GNM geometry, independent held-out angles, marker guards PASS');
