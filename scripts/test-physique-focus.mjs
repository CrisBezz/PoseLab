import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync,deflateSync,inflateSync} from 'node:zlib';import {extendModel} from '../Studio/model.js';import {newState,applyPreset} from '../Studio/pose.js';import {features,fit,silhouette,bodyHeight,standingReferencePose,STANCE_INITIAL,yawSilhouette,fitCalibrated,ROWS} from '../Studio/physique-fit.js';import {extractMask,maskFeatures,validateEditedMask,detectSideDirection} from '../Studio/physique-mask.js';import {paintMaskStroke} from '../Studio/physique-mask-editor.js';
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
 return pixels;
}
const crc=buf=>{let v=0xffffffff;for(const b of buf){v^=b;for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0)}return (v^0xffffffff)>>>0};
function png(p){const chunk=(key,data)=>{const name=Buffer.from(key),head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);tail.writeUInt32BE(crc(Buffer.concat([name,data])));return Buffer.concat([head,name,data,tail])};const ih=Buffer.alloc(13);ih.writeUInt32BE(W,0);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=6;const rows=Buffer.alloc(H*(1+W*4));for(let i=0;i<H;i++)rows.set(p.subarray(i*W*4,(i+1)*W*4),i*(1+W*4)+1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))])}
const held=(v)=>{const a=v.slice();for(let i=0;i<v.length;i+=3)a[i]=Math.cos(.62)*v[i]+Math.sin(.62)*v[i+2];return silhouette(a,s.visibleTriangles,0)};
const error=(a,b)=>Math.sqrt(a.reduce((z,x,i)=>z+(x-b[i])**2,0)/a.length);

import {validateFitFocus,rowConfidence,featureConfidence,weightedRMS,focusOverlap} from '../Studio/physique-focus.js';
import {buildComparison} from '../Studio/physique-compare.js';
import {refineLocalPhysique} from '../Studio/local-physique-fit.js';
const focus={top:21,bottom:15};
assert.equal(validateFitFocus({top:0,bottom:0}),null);
for(const bad of [{top:-1,bottom:0},{top:26,bottom:0},{top:12,bottom:21},{top:3.2,bottom:0},true])assert.throws(()=>validateFitFocus(bad));
assert.equal(rowConfidence(.50,focus),1);assert.equal(rowConfidence(.03,focus),.08);assert.equal(rowConfidence(.90,focus),.08);
function accessories(px){
 const clean=extractMask(px,W,H),out=px.slice(),h=clean.height;
 // Width-only hats and bulky boots. Preserve full vertical bounds, avoid
 // disconnected artefacts and preserve unobserved true body for validation.
 for(let y=clean.y0;y<=clean.y1;y++){
  const t=(y-clean.y0)/h;let pad=t>.06&&t<.195?Math.round(h*.055*Math.sin(Math.PI*(t-.06)/.135)):t>.865&&t<.985?Math.round(h*.035*Math.sin(Math.PI*(t-.865)/.12)):0;
  if(!pad)continue;
  const run=[];let lo=-1;for(let x=0;x<=W;x++){const a=x<W&&clean.mask[y*W+x];if(a&&lo<0)lo=x;if(!a&&lo>=0){run.push([lo,x]);lo=-1}}
  for(const [l,r] of run)for(let x=Math.max(clean.x0,l-pad);x<Math.min(clean.x1+1,r+pad);x++)if(!clean.mask[y*W+x])out.set([91,83,75,255],(y*W+x)*4);
 }
 return out;
}
for(const [key,pose] of [['athletic','apose'],['feminine','tpose']]){
 const st=newState(s);applyPreset(s,st.rotations,pose);st.identity.set(e.presets.find(p=>p.key===key).identity);st.identity[10]+=.38;st.identity[16]+=.25;
 const truth=s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice();
 const clean=[render(truth,0),render(truth,2)],dirty=clean.map(accessories),m=dirty.map(p=>extractMask(p,W,H)),cm=clean.map(p=>extractMask(p,W,H));
 for(let i=0;i<2;i++){assert.equal(m[i].height,cm[i].height);assert(m[i].mask.some((x,j)=>x!==cm[i].mask[j]))}
 const target=[...maskFeatures(m[0]),...maskFeatures(m[1]),bodyHeight(truth)*.7],plain=fitCalibrated(s,target,pose,null,6),focused=fitCalibrated(s,target,pose,null,6,()=>{},[],false,[],focus);
 const evalId=id=>s.evaluate(id,st.expression,st.rotations,st.translation).slice(),a=evalId(plain.identity),b=evalId(focused.identity);
 const scores=v=>[35,-45,125].map(angle=>error(yawSilhouette(v,s.visibleTriangles,angle),yawSilhouette(truth,s.visibleTriangles,angle)));
 const metric=v=>error(v,truth)*Math.sqrt(3)*1000;const ys=Array.from({length:truth.length/3},(_,i)=>truth[i*3+1]),lo=Math.min(...ys),hi=Math.max(...ys);const coreVertices=v=>{let sum=0,n=0;for(let i=0;i<ys.length;i++){const t=(ys[i]-lo)/(hi-lo);if(t<.18||t>.76)continue;for(let k=0;k<3;k++)sum+=(v[i*3+k]-truth[i*3+k])**2;n++}return Math.sqrt(sum/n)*1000};const core=v=>[35,-45,125].map(angle=>weightedRMS(yawSilhouette(v,s.visibleTriangles,angle),yawSilhouette(truth,s.visibleTriangles,angle),featureConfidence(ROWS,1,focus)));
 console.log(key,'held-out clean error',scores(a),scores(b),'core',core(a),core(b),'vertex mm',metric(a),metric(b),'core vertex mm',coreVertices(a),coreVertices(b),'weighted',focused.shapeRMSBefore,focused.shapeRMSAfter,'full',focused.fullShapeRMSBefore,focused.fullShapeRMSAfter);
 assert(metric(b)<metric(a)+2);assert(coreVertices(b)<coreVertices(a)*.95);assert(scores(b).every((v,i)=>v<scores(a)[i]*.95));assert(core(b).reduce((s,x)=>s+x,0)<core(a).reduce((s,x)=>s+x,0));
 assert(focused.shapeRMSAfter<focused.shapeRMSBefore);assert(focused.heightError<.045);assert(focused.fullShapeRMSAfter<.06);
 const origin=evalId(newState(s).identity);
 for(let i=0;i<2;i++){const f={w:W,h:H,x0:m[i].x0,x1:m[i].x1,y0:m[i].y0,y1:m[i].y1,height:m[i].height,flip:false},c=buildComparison(origin,b,s.visibleTriangles,f,i*90,i*90),ref={...f,mask:m[i].mask},x=focusOverlap(c,ref,c.before,focus),y=focusOverlap(c,ref,c.after,focus);console.log('coverage',x,y);assert(y>=.70&&y>x-.01)}
 if(key==='athletic'){const frames=m.map(x=>({w:W,h:H,x0:x.x0,x1:x.x1,y0:x.y0,y1:x.y1,height:x.height,flip:false}));const local=refineLocalPhysique(s,target,pose,focused,[],[],frames,m.map(x=>x.mask));assert.deepEqual(local.identity,focused.identity);assert.deepEqual(local.focus,focus);if(local.localRefinement.applied){assert(local.shapeRMSAfter<focused.shapeRMSAfter);assert(local.localRefinement.overlapAfter.every((v,i)=>v>=local.localRefinement.overlapBefore[i]-.003));assert(Number.isFinite(local.fullShapeRMSAfter))}else assert(!local.localShape);console.log('Focused optional local pass:',local.localRefinement.reason??'accepted with full-mask guard');}
 if(key==='athletic'&&process.env.POSEL_FOCUS_FIXTURE){for(let i=0;i<2;i++)fs.writeFileSync(process.env.POSEL_FOCUS_FIXTURE+'-'+['front','side'][i]+'.png',png(dirty[i]));fs.writeFileSync(process.env.POSEL_FOCUS_FIXTURE+'.json',JSON.stringify({pose,height:bodyHeight(truth)*100,focus}))}
}
console.log('Confidence bands improve both underlying core-body geometry and held-out clean views; source masks retained. Full-body vertex metric can worsen slightly.');
