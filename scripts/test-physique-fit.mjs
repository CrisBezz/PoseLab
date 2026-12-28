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
let state=newState(s);const samplePose='tpose';let sample=null;
for(const p of e.presets.filter(p=>['feminine','stocky','athletic'].includes(p.key))){
 const pose=p.key==='athletic'?'apose':samplePose;applyPreset(s,state.rotations,pose);state.identity.fill(0);
 const base=s.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
 const id=p.identity.slice();id[10]+=.3;id[16]+=.25;id[19]-=.4;id[62]+=.35;state.identity.set(id);
 const target=s.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
 const front=render(target,0),side=render(target,2),fm=extractMask(front,W,H),sm=extractMask(side,W,H);
 const targetFeature=[...maskFeatures(fm),...maskFeatures(sm),bodyHeight(target)*.7];
 let start=Date.now(),r=fit(s,targetFeature,pose,null,6);
 const fitted=s.evaluate(r.identity,state.expression,state.rotations,state.translation).slice();
 const before3=error(held(base),held(target)),after3=error(held(fitted),held(target)),vBefore=error(base,target)*Math.sqrt(3),vAfter=error(fitted,target)*Math.sqrt(3);
 console.log(p.key,pose,'silhouette raster %',r.shapeRMSBefore*100,r.shapeRMSAfter*100,'heldout 3/4 %',before3*100,after3*100,'vertex mm',vBefore*1000,vAfter*1000,'fit ms',Date.now()-start);
 assert(r.shapeRMSAfter<r.shapeRMSBefore*.6);assert(after3<before3*.7);assert(vAfter<vBefore*1.05);assert(r.heightError<.045);
 assert(r.identity.slice(24,42).every(x=>x===0));assert(r.identity.slice(82).every(x=>x===0));
 if(p.key==='stocky')sample={format:'PoseLab sample turnaround',pose,height:Math.round(bodyHeight(target)*1000)/10,front:png(front).toString('base64'),side:png(side).toString('base64')};
}
const white=new Uint8Array(W*H*4).fill(255);assert.throws(()=>extractMask(white,W,H),/No clear/);

 const manualTruth=extractMask(render(s.evaluate(newState(s).identity,newState(s).expression,newState(s).rotations,newState(s).translation).slice(),0),W,H),draft=manualTruth.mask.slice();
 // Paint an actual connected rendered figure: remove an enclosed small area,
 // preserve every edit (including holes), then restore using interpolated stroke.
 const cx=(manualTruth.x0+manualTruth.x1)/2,cy=manualTruth.y0+manualTruth.height*.32;
 assert(paintMaskStroke(draft,W,H,{x:cx,y:cy},{x:cx+5,y:cy},4,0));
 const edited=validateEditedMask(draft,W,H);
 assert.deepEqual(edited.mask,draft);assert.notDeepEqual(edited.mask,manualTruth.mask);assert.equal(edited.method,'manual');
 const invalid=draft.slice();paintMaskStroke(invalid,W,H,{x:2,y:2},{x:2,y:2},2,1);
 assert.throws(()=>validateEditedMask(invalid,W,H),/disconnected/);
 assert.throws(()=>validateEditedMask(new Uint8Array(W*H),W,H),/complete character/);
 assert(paintMaskStroke(draft,W,H,{x:cx,y:cy},{x:cx+5,y:cy},4,1));assert.deepEqual(draft,manualTruth.mask);
 assert.deepEqual(maskFeatures(validateEditedMask(draft,W,H)),maskFeatures(manualTruth));


 // A tight transparent cutout must reconstruct exactly the same mask features
 // even with no empty margin. A narrow profile occupies several corner patches.
 function tightCutout(pixels,w,h){const m=extractMask(pixels,w,h),out=new Uint8Array(m.width*m.height*4);for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){const i=(y+m.y0)*w+x+m.x0,k=(y*m.width+x)*4;out.set(pixels.subarray(i*4,i*4+3),k);out[k+3]=m.mask[i]?255:0}return {m,out}}
 const tightStart=newState(s);applyPreset(s,tightStart.rotations,'apose');
 const tightTarget=s.evaluate(tightStart.identity,tightStart.expression,tightStart.rotations,tightStart.translation).slice();
 for(const axis of [0,2]){
  const {m,out}=tightCutout(render(tightTarget,axis),W,H);
  const cut=extractMask(out,m.width,m.height);
  assert(cut.alpha&&cut.tight);assert.deepEqual(maskFeatures(cut),maskFeatures(m));
 }
 // A narrow alpha-cutout with opaque corner patches: current algorithm must use
 // exterior transparency, not require most corner samples to be transparent.
 // Preserve a known enclosed alpha-clear area inside the connected figure.
 const alphaSource=render(tightTarget,0),alphaTruth=extractMask(alphaSource,W,H),alphaPixels=alphaSource.slice();
 const holeX=Math.round((alphaTruth.x0+alphaTruth.x1)/2),holeY=Math.round(alphaTruth.y0+alphaTruth.height*.32),holeExpected=alphaTruth.mask.slice();
 for(let y=holeY-3;y<=holeY+3;y++)for(let x=holeX-3;x<=holeX+3;x++){assert(alphaTruth.mask[y*W+x]);holeExpected[y*W+x]=0}
 for(let i=0;i<holeExpected.length;i++)alphaPixels[i*4+3]=holeExpected[i]?255:0;
 assert.deepEqual(extractMask(alphaPixels,W,H).mask,holeExpected,'authoritative enclosed alpha negative space');
 const narrowW=87,narrowH=579,narrow=new Uint8Array(narrowW*narrowH*4);
 for(let y=0;y<narrowH;y++){let left=y<80?8:y>535?0:23,right=y<80?83:y>535?86:69;if(y===0){left=29;right=65}for(let x=left;x<=right;x++)narrow[(y*narrowW+x)*4+3]=255}
 const ns=extractMask(narrow,narrowW,narrowH);assert(ns.alpha&&ns.tight&&ns.height===narrowH);
 const opaqueCut=narrow.slice();for(let i=0;i<opaqueCut.length;i+=4){opaqueCut[i]=opaqueCut[i+1]=opaqueCut[i+2]=opaqueCut[i+3]?220:20;opaqueCut[i+3]=255}
 assert.throws(()=>extractMask(opaqueCut,narrowW,narrowH),/boundary|uniform/);

 // Independent shaded-background fixtures from genuine rendered topology.
 // A thin low-contrast neck band and opposite-sign floor shadow must not
 // disconnect the head or merge the cast shadow into the body.
 for(const axis of [0,2]){
  const original=render(tightTarget,axis),truth=extractMask(original,W,H,38,'plain');
  assert.equal(extractMask(original,W,H).method,'plain');
  for(const sign of [1,-1]){
   const shaded=new Uint8Array(original.length);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,k=i*4,bg=100+20*y/(H-1)+6*x/(W-1);
    let shade=truth.mask[i]?bg+sign*(48+17*Math.sin(x*.025)):bg;
    if(truth.mask[i]&&Math.abs(y-(truth.y0+Math.round(truth.height*.13)))<3)shade=bg;
    if(!truth.mask[i]&&y>=truth.y1-2&&y<=truth.y1+9&&x>W*.32&&x<W*.68)shade=bg-sign*17;
    shaded.set([shade,shade,shade,255],k);
   }
   const m=extractMask(shaded,W,H);
   assert.equal(m.method,sign===1?'light':'dark');assert.equal(m.y0,truth.y0);
   let union=0,overlap=0;for(let i=0;i<m.mask.length;i++){union+=m.mask[i]|truth.mask[i];overlap+=m.mask[i]&truth.mask[i]}
   assert(overlap/union>.97,'shaded mask IoU '+overlap/union);
   assert.deepEqual(m.mask,extractMask(shaded,W,H,38,sign===1?'light':'dark').mask);
  }
 }
 // Default Auto only: stable, genuinely low-contrast opaque render masks.
 // Source topology is authentic GNM; recolour the known foreground and
 // verify pixel overlap instead of treating successful extraction as proof.
 for(const axis of [0,2]){
  const original=render(tightTarget,axis),truth=extractMask(original,W,H,38,'plain');
  for(const kind of ['uniform','colour','gradient']){
   const im=new Uint8Array(original.length);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,m=truth.mask[i],bg=kind==='gradient'?100+20*y/(H-1)+6*x/(W-1):120;
    im.set(kind==='colour'?[120+14*m,120-14*m,120,255]:[bg+(kind==='gradient'?10:14)*m,bg+(kind==='gradient'?10:14)*m,bg+(kind==='gradient'?10:14)*m,255],i*4);
   }
   const rescued=extractMask(im,W,H);assert(rescued.lowContrast,kind);
   let intersection=0,union=0;for(let i=0;i<rescued.mask.length;i++){intersection+=rescued.mask[i]&truth.mask[i];union+=rescued.mask[i]|truth.mask[i]}
   assert(intersection/union>.98,kind+' IoU '+intersection/union);console.log('Default Auto low contrast',axis,kind,(intersection/union).toFixed(5));
   assert.throws(()=>extractMask(im,W,H,38,'plain'),/No clear|boundary|uniform|standing/);
   assert.throws(()=>extractMask(im,W,H,55,'auto'),/No clear|boundary|uniform|standing/);
  }
  const noise=new Uint8Array(original.length);for(let i=0;i<noise.length;i+=4){const k=(i/4),v=120+((k*23+Math.floor(k/W)*37)%5)-2;noise.set([v,v,v,255],i)}
  assert.throws(()=>extractMask(noise,W,H),/No clear/);
  if(axis===2){
   const duplicates=new Uint8Array(original.length),cropped=new Uint8Array(original.length);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,shift=Math.round(W*.23),cropOffset=truth.x0+5;
    const twin=(x>=shift&&truth.mask[y*W+x-shift])||(x+shift<W&&truth.mask[y*W+x+shift]),cut=x+cropOffset<W&&truth.mask[y*W+x+cropOffset];
    for(const [out,m] of [[duplicates,twin],[cropped,cut]]){const q=120+(m?14:0);out.set([q,q,q,255],i*4)}
   }
   assert.throws(()=>extractMask(duplicates,W,H),/No clear/,'ambiguous foreground is never rescued');
   assert.throws(()=>extractMask(cropped,W,H),/No clear/,'cropped foreground is never rescued');
  }
 }

function verifySample(asset,sample){
 const text=JSON.stringify(sample)+'\n';if(process.argv.includes('--write-sample'))fs.writeFileSync(asset,text);else{
 const saved=JSON.parse(fs.readFileSync(asset,'utf8'));assert.equal(saved.format,sample.format);assert.equal(saved.height,sample.height);assert.equal(saved.pose,sample.pose);
 const unpack=base64=>{const data=Buffer.from(base64,'base64'),parts=[];for(let at=8;at<data.length;){let n=data.readUInt32BE(at);if(data.toString('ascii',at+4,at+8)==='IDAT')parts.push(data.subarray(at+8,at+8+n));at+=12+n}return inflateSync(Buffer.concat(parts))};
 for(const k of ['front','side']){const x=unpack(saved[k]),y=unpack(sample[k]);assert.equal(x.length,y.length);let different=0;for(let i=0;i<x.length;i++)if(x[i]!==y[i])different++;assert(different<x.length*.001,'sample raster mismatch')}
}

}
verifySample('Studio/assets/physique-reference-sample.json',sample);
const stance=[-.75,.18,.55,.5,.1],start=newState(s);standingReferencePose(s,start.rotations,STANCE_INITIAL);
const initialRef=s.evaluate(start.identity,start.expression,start.rotations,start.translation).slice(),initialNeutral=s.vBind.slice();
const id=e.presets.find(p=>p.key==='stocky').identity.slice();id[10]+=.3;id[16]+=.25;id[19]-=.4;id[62]+=.35;start.identity.set(id);
standingReferencePose(s,start.rotations,stance);const targetRef=s.evaluate(start.identity,start.expression,start.rotations,start.translation).slice(),trueNeutral=s.vBind.slice(),front=render(targetRef,0),side=render(targetRef,2);
const target=[...maskFeatures(extractMask(front,W,H)),...maskFeatures(extractMask(side,W,H)),bodyHeight(trueNeutral)*.7],r=fit(s,target,'standing',null,8);
standingReferencePose(s,start.rotations,r.referenceStance);const fittedRef=s.evaluate(r.identity,start.expression,start.rotations,start.translation).slice(),neutralFit=s.vBind.slice();
const b3=error(held(initialRef),held(targetRef)),a3=error(held(fittedRef),held(targetRef)),bn=error(initialNeutral,trueNeutral)*Math.sqrt(3),an=error(neutralFit,trueNeutral)*Math.sqrt(3);
console.log('Relaxed non-A/T references',r.shapeRMSBefore*100,r.shapeRMSAfter*100,'heldout',b3*100,a3*100,'neutral vertex mm',bn*1000,an*1000,'height cm',r.heightError*100,'calibrated stance',r.referenceStance);
assert(r.shapeRMSAfter<r.shapeRMSBefore*.4 && a3<b3*.5 && an<bn*.5 && r.heightError<.04);
const relaxed={format:'PoseLab sample turnaround',pose:'standing',height:Math.round(bodyHeight(trueNeutral)*1000)/10,front:png(front).toString('base64'),side:png(side).toString('base64')};
verifySample('Studio/assets/physique-reference-relaxed.json',relaxed);
if(process.env.POSEL_PHYSIQUE_SAMPLE_DIR){fs.mkdirSync(process.env.POSEL_PHYSIQUE_SAMPLE_DIR,{recursive:true});for(const v of ['front','side'])fs.writeFileSync(process.env.POSEL_PHYSIQUE_SAMPLE_DIR+'/'+v+'.png',Buffer.from(sample[v],'base64'))}
console.log('Independent rasterized GNM A/T reference photo proof; held-out 3/4 view and per-vertex errors, actual coefficients only.');


// Generated independent three/four-view standing turnarounds. Compare the
// actual 3D neutral rest geometry and a held-out camera against the two-view
// fit, and check the precise original fit on the same input remains unchanged.
const multiState=newState(s);standingReferencePose(s,multiState.rotations,[-.58,.13,.29,.27,.08]);
const multiIdentity=e.presets.find(x=>x.key==='feminine').identity.slice();multiIdentity[8]+=.45;multiIdentity[15]-=.3;multiIdentity[21]+=.45;multiIdentity[61]+=.4;multiState.identity.set(multiIdentity);
const multiTrue=s.evaluate(multiState.identity,multiState.expression,multiState.rotations,multiState.translation).slice(),multiRest=s.vBind.slice();
function rotatedReference(v,angle){const a=angle*Math.PI/180,rot=v.slice();for(let i=0;i<v.length;i+=3){rot[i]=Math.cos(a)*v[i]+Math.sin(a)*v[i+2];rot[i+2]=-Math.sin(a)*v[i]+Math.cos(a)*v[i+2]}return rot}
const angles=[0,90,42,-48,120],multiRaster=angles.map(a=>render(rotatedReference(multiTrue,a),0)),multiPhotos=multiRaster.map(p=>maskFeatures(extractMask(p,W,H))),multiHeight=bodyHeight(multiRest)*.7;
const two=fit(s,[...multiPhotos.slice(0,2).flat(),multiHeight],'standing',null,8);
const multi=fitCalibrated(s,[...multiPhotos.slice(0,4).flat(),multiHeight],'standing',null,8,()=>{},[42,-48]);
function metrics(r){multiState.identity.set(r.identity);standingReferencePose(s,multiState.rotations,r.referenceStance);const v=s.evaluate(multiState.identity,multiState.expression,multiState.rotations,multiState.translation).slice();return {held:error(yawSilhouette(v,s.visibleTriangles,120),multiPhotos[4]),rest:error(s.vBind,multiRest)*Math.sqrt(3)}}
const twoMetrics=metrics(two),multiMetrics=metrics(multi);
console.log('Multi-view held out %',twoMetrics.held*100,multiMetrics.held*100,'neutral vertex mm',twoMetrics.rest*1000,multiMetrics.rest*1000,'views',multi.viewRMSAfter.map(x=>x*100));
assert(multiMetrics.held<twoMetrics.held*.8&&multiMetrics.rest<twoMetrics.rest*.9);
assert(multi.viewRMSAfter.length===4&&multi.viewRMSAfter.every(x=>x<.004));
assert.throws(()=>fitCalibrated(s,[...multiPhotos.slice(0,4).flat(),multiHeight],'standing',null,8,()=>{},[42,181]),/Invalid/);
const multiSample={format:'PoseLab sample turnaround',pose:'standing',height:Math.round(bodyHeight(multiRest)*1000)/10,front:png(multiRaster[0]).toString('base64'),side:png(multiRaster[1]).toString('base64'),extra:[{angle:42,image:png(multiRaster[2]).toString('base64')},{angle:-48,image:png(multiRaster[3]).toString('base64')}]};
const multiPath='Studio/assets/physique-reference-multi.json',multiText=JSON.stringify(multiSample)+'\n';
if(process.argv.includes('--write-sample'))fs.writeFileSync(multiPath,multiText);
else{const saved=JSON.parse(fs.readFileSync(multiPath,'utf8'));assert.equal(saved.format,multiSample.format);assert.equal(saved.height,multiSample.height);assert.deepEqual(saved.extra.map(x=>x.angle),multiSample.extra.map(x=>x.angle));verifySample(multiPath,multiSample); // verifySample checks front and side
 for(let i=0;i<2;i++){const unpack=b64=>{const data=Buffer.from(b64,'base64'),parts=[];for(let p=8;p<data.length;){const n=data.readUInt32BE(p);if(data.toString('ascii',p+4,p+8)==='IDAT')parts.push(data.subarray(p+8,p+8+n));p+=12+n}return inflateSync(Buffer.concat(parts))};const a=unpack(saved.extra[i].image),b=unpack(multiSample.extra[i].image);assert.equal(a.length,b.length);let differences=0;for(let j=0;j<a.length;j++)if(a[j]!==b[j])differences++;assert(differences<a.length*.001,'extra raster mismatch')}}


// A slight reference yaw error is not body deformation. Fit camera offsets
// within ±15° while keeping the same actual model and working pose separate.
const offAngles=[8,82,52,-38,120],offRaster=offAngles.map(a=>render(rotatedReference(multiTrue,a),0)),offPhotos=offRaster.map(p=>maskFeatures(extractMask(p,W,H))),offTarget=[...offPhotos.slice(0,4).flat(),multiHeight];
const fixedCamera=fitCalibrated(s,offTarget,'standing',null,8,()=>{},[45,-45],false),correctCamera=fitCalibrated(s,offTarget,'standing',null,8,()=>{},[45,-45],true);
const fixedMetrics=metrics(fixedCamera),refinedMetrics=metrics(correctCamera);
console.log('Off-angle fixed → refined %',fixedCamera.shapeRMSAfter*100,correctCamera.shapeRMSAfter*100,'heldout',fixedMetrics.held*100,refinedMetrics.held*100,'neutral mm',fixedMetrics.rest*1000,refinedMetrics.rest*1000,'yaw',correctCamera.cameraAngles);
assert(correctCamera.shapeRMSAfter<fixedCamera.shapeRMSAfter*.5&&refinedMetrics.held<fixedMetrics.held*.75&&refinedMetrics.rest<fixedMetrics.rest*.8);
assert(correctCamera.cameraAngles.every((a,i)=>Math.abs(a-[0,90,45,-45][i])<=15.0001));
const sideMask=extractMask(multiRaster[1],W,H);assert.equal(detectSideDirection(sideMask),'right');
const mirrored=sideMask.mask.slice();for(let y=0;y<H;y++)for(let x=0;x<W;x++)mirrored[y*W+x]=sideMask.mask[y*W+W-1-x];
assert.equal(detectSideDirection(validateEditedMask(mirrored,W,H)),'left');
const noFoot={...sideMask,mask:new Uint8Array(W*H)};assert.equal(detectSideDirection(noFoot),null);
const offSample={format:'PoseLab sample turnaround',pose:'standing',height:multiSample.height,front:png(offRaster[0]).toString('base64'),side:png(offRaster[1]).toString('base64'),extra:[{angle:45,image:png(offRaster[2]).toString('base64')},{angle:-45,image:png(offRaster[3]).toString('base64')}]};
const offPath='Studio/assets/physique-reference-offset.json';if(process.argv.includes('--write-sample'))fs.writeFileSync(offPath,JSON.stringify(offSample)+'\n');else{verifySample(offPath,offSample);const saved=JSON.parse(fs.readFileSync(offPath,'utf8'));assert.deepEqual(saved.extra.map(x=>x.angle),offSample.extra.map(x=>x.angle));for(let i=0;i<2;i++){const extract=b64=>{const data=Buffer.from(b64,'base64'),parts=[];for(let p=8;p<data.length;){const n=data.readUInt32BE(p);if(data.toString('ascii',p+4,p+8)==='IDAT')parts.push(data.subarray(p+8,p+8+n));p+=12+n}return inflateSync(Buffer.concat(parts))};const a=extract(saved.extra[i].image),b=extract(offSample.extra[i].image);let diff=0;assert.equal(a.length,b.length);for(let j=0;j<a.length;j++)if(a[j]!==b[j])diff++;assert(diff<a.length*.001)}}

import {frontRegionConstraints,projectedRegionFeatures,validRegionConstraints} from '../Studio/physique-regions.js';


// Separated limb/torso intervals provide additional independently visible
// constraints beyond the old silhouette's outer bounds and total row area.
const detailedRegions=frontRegionConstraints(extractMask(multiRaster[0],W,H),ROWS);
assert(detailedRegions.length>=30&&validRegionConstraints(detailedRegions,ROWS));
const detailedFit=fitCalibrated(s,[...multiPhotos.slice(0,2).flat(),multiHeight],'standing',null,8,()=>{},[],false,detailedRegions),detailedMetrics=metrics(detailedFit);
const regionTruth=detailedRegions.flatMap(x=>[x.lo,x.hi]);multiState.identity.set(two.identity);standingReferencePose(s,multiState.rotations,two.referenceStance);let vTwo=s.evaluate(multiState.identity,multiState.expression,multiState.rotations,multiState.translation).slice();
const twoRegionRMS=error(projectedRegionFeatures(s,vTwo,detailedRegions,0,yawSilhouette),regionTruth);
console.log('Detailed anatomical interval %',twoRegionRMS*100,detailedFit.regionRMS*100,'held-out %',twoMetrics.held*100,detailedMetrics.held*100,'neutral vertex mm',twoMetrics.rest*1000,detailedMetrics.rest*1000);
assert(detailedFit.regionRMS<twoRegionRMS*.8&&detailedMetrics.rest<twoMetrics.rest*.8&&detailedMetrics.held<twoMetrics.held);
assert(!validRegionConstraints([{row:200,group:'bogus',lo:0,hi:1}],ROWS));
