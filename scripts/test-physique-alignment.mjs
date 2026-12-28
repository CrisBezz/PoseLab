import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync,deflateSync,inflateSync} from 'node:zlib';import {extendModel} from '../Studio/model.js';import {newState,applyPreset} from '../Studio/pose.js';import {features,fit,silhouette,bodyHeight,standingReferencePose,STANCE_INITIAL,yawSilhouette,fitCalibrated,ROWS} from '../Studio/physique-fit.js';import {extractMask,maskFeatures,validateEditedMask,detectSideDirection} from '../Studio/physique-mask.js';import {paintMaskStroke} from '../Studio/physique-mask-editor.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e));
const W=640,H=640;
// Independent projected triangle rasterizer (not fitting scanline features).
function render(v,axis){
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(let i=0;i<v.length;i+=3){x0=Math.min(x0,v[i+axis]);x1=Math.max(x1,v[i+axis]);y0=Math.min(y0,v[i+1]);y1=Math.max(y1,v[i+1])}
 const scale=Math.min((W-120)/(x1-x0),(H-120)/(y1-y0)),xmid=(x0+x1)/2,ymid=(y0+y1)/2;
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


import {validateAlignmentGuides,alignmentForMask} from '../Studio/physique-alignment.js';
import {validateFitFocuses,focusForView,featureConfidence,focusOverlap} from '../Studio/physique-focus.js';
import {buildComparison,fullSilhouetteIoU,comparisonPixels} from '../Studio/physique-compare.js';
import {extractMask as maskFromPixels} from '../Studio/physique-mask.js';
import {frontRegionConstraints} from '../Studio/physique-regions.js';
assert.equal(validateAlignmentGuides({crown:0,sole:0,centre:0}),null);
for(const g of [{crown:-1,sole:0,centre:0},{crown:21,sole:0,centre:0},{crown:0,sole:21,centre:0},{crown:0,sole:0,centre:26},{crown:2.5,sole:0,centre:0}])assert.throws(()=>validateAlignmentGuides(g),/guides/);
const focus=[null,{top:10,bottom:10}];assert.deepEqual(validateFitFocuses(focus,2),focus);assert.throws(()=>validateFitFocuses(focus,3),/confidence/);assert.equal(focusForView(focus,0),null);
const weights=featureConfidence(ROWS,2,focus);assert(weights.slice(0,120).every(v=>v===1));assert(weights.slice(120).some(v=>v<.9));
const st=newState(s);applyPreset(s,st.rotations,'apose');st.identity.set(e.presets.find(p=>p.key==='athletic').identity);st.identity[10]+=.4;st.identity[16]+=.3;
const truth=s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice(),clean=[render(truth,0),render(truth,2)],cleanMasks=clean.map(p=>extractMask(p,W,H));
const side=clean[1].slice(),m=cleanMasks[1],extentAt=y=>{
 const xs=[];for(let x=m.x0;x<=m.x1;x++)if(m.mask[y*W+x])xs.push(x);return [xs[0],xs.at(-1)]};
function drawRect(x0,x1,y0,y1){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(!m.mask[y*W+x])side.set([91,83,75,255],(y*W+x)*4)}
// Side-only tall asymmetric headwear, extending beyond the natural head
// AND the horizontal bounding edge; platforms extend well below the soles.
const [hl,hr]=extentAt(m.y0+8),[fl,fr]=extentAt(m.y1-5),hatLeft=Math.min(m.x0-15,hl-12),hatRight=hr+15;
drawRect(hl-12,hatRight,m.y0-32,m.y0+10);drawRect(hatLeft,hatRight,m.y0+5,m.y0+12);drawRect(fl-8,fr+8,m.y1-8,m.y1+30);
const dirty=extractMask(side,W,H);assert(dirty.height>m.height+40);assert(dirty.x0<m.x0);
const trueCenter=(m.x0+m.x1+1)/2,dirtyCenter=(dirty.x0+dirty.x1+1)/2;
const guides={crown:Math.round(100*(m.y0-dirty.y0)/dirty.height),sole:Math.round(100*(dirty.y1-m.y1)/dirty.height),centre:Math.round(100*(trueCenter-dirtyCenter)/(dirty.x1-dirty.x0+1))};
console.log('Synthetic side guide ground truth',guides,alignmentForMask(dirty,guides));assert(validateAlignmentGuides(guides));
const base=maskFeatures(cleanMasks[0]),sideTruth=maskFeatures(m),sideRaw=maskFeatures(dirty),sideCal=maskFeatures(dirty,false,guides);
const errors=[error(sideTruth,sideRaw),error(sideTruth,sideCal)];console.log('Known side registration residual',errors);assert(errors[1]<errors[0]*.35);
assert.deepEqual(maskFeatures(m,false,{crown:0,sole:0,centre:0}),sideTruth);
assert.deepEqual(frontRegionConstraints(cleanMasks[0],ROWS),frontRegionConstraints(cleanMasks[0],ROWS,{crown:0,sole:0,centre:0}));
const height=bodyHeight(truth)*.7,plainTarget=[...base,...sideRaw,height],target=[...base,...sideCal,height];
const plain=fitCalibrated(s,plainTarget,'apose',null,6,()=>{},[],false,[],focus),calibrated=fitCalibrated(s,target,'apose',null,6,()=>{},[],false,[],focus);
const evalId=id=>s.evaluate(id,st.expression,st.rotations,st.translation).slice(),a=evalId(plain.identity),b=evalId(calibrated.identity),origin=evalId(newState(s).identity);
const heldOut=v=>[-45,35,130].map(angle=>error(yawSilhouette(v,s.visibleTriangles,angle),yawSilhouette(truth,s.visibleTriangles,angle)));
const geo=v=>error(v,truth)*Math.sqrt(3)*1000;
console.log('Actual independent unseen camera RMS',heldOut(a),heldOut(b),'vertex mm',geo(a),geo(b),'registered residual',calibrated.shapeRMSBefore,calibrated.shapeRMSAfter);
assert(geo(b)<=geo(a)+1);assert(heldOut(b).every((v,i)=>v<heldOut(a)[i]*.75));assert(calibrated.shapeRMSAfter<.025);assert(calibrated.heightError<.075);
const frames=[cleanMasks[0],dirty].map((x,i)=>({w:W,h:H,x0:x.x0,x1:x.x1,y0:x.y0,y1:x.y1,height:x.height,flip:false,...(i?{guides}:{})}));
for(let i=0;i<frames.length;i++){
 const f=frames[i],ref={...f,mask:i?dirty.mask:cleanMasks[0].mask},c=buildComparison(origin,b,s.visibleTriangles,f,i*90,i*90),x=focusOverlap(c,ref,c.before,focus[i]),y=focusOverlap(c,ref,c.after,focus[i]);console.log('Registered mask full/weighted coverage',comparisonPixels(c,ref,c.after).iou,x,y);assert(y>=.70&&y>=x-.01);
 assert(Math.abs(comparisonPixels(c,ref,c.after).iou-fullSilhouetteIoU(b,s.visibleTriangles,f,ref.mask,i*90))<1e-12);
}
// Mirrored registration must flip the midpoint offset too, not the vertical guides.
const mirrored=new Uint8Array(dirty.mask.length);for(let y=0;y<H;y++)for(let x=0;x<W;x++)mirrored[y*W+x]=dirty.mask[y*W+(W-1-x)];
const mirroredMask={...dirty,x0:W-1-dirty.x1,x1:W-1-dirty.x0,mask:mirrored};
const reversed=maskFeatures(mirroredMask,true,{...guides,centre:-guides.centre});assert(error(reversed,sideCal)<1e-12);
// Three active views must weight only their own rows, including front/side warm start.
const extra=[45],third=yawSilhouette(truth,s.visibleTriangles,45),three=fitCalibrated(s,[...target.slice(0,-1),...third,height],'apose',null,2,()=>{},extra,false,[],[null,focus[1],{top:0,bottom:6}]);assert.equal(three.focus.length,3);assert(three.fitFeatures.length===361);
if(process.env.POSEL_ALIGN_FIXTURE){const dest=process.env.POSEL_ALIGN_FIXTURE;fs.writeFileSync(dest+'-front.png',png(clean[0]));fs.writeFileSync(dest+'-side.png',png(side));fs.writeFileSync(dest+'.json',JSON.stringify({pose:'apose',height:bodyHeight(truth)*100,guides,focus}));}
console.log('Actual asymmetric accessory calibration PASS; full pixel comparison counts retained, mirrored exact, per-view confidence warm start verified.');
