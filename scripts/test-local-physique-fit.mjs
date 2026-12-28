import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync,deflateSync,inflateSync} from 'node:zlib';import {extendModel} from '../Studio/model.js';import {newState,applyPreset,serialize,deserialize} from '../Studio/pose.js';import {features,fit,silhouette,bodyHeight,standingReferencePose,STANCE_INITIAL,yawSilhouette,fitCalibrated,ROWS} from '../Studio/physique-fit.js';import {extractMask,maskFeatures,validateEditedMask,detectSideDirection} from '../Studio/physique-mask.js';import {paintMaskStroke} from '../Studio/physique-mask-editor.js';
import {refineLocalPhysique} from '../Studio/local-physique-fit.js';import {installLocalShape,setLocalShape} from '../Studio/local-shape.js';import {setStylised} from '../Studio/shape-mode.js';import {validatePhysique} from '../Studio/physique.js';import {frontRegionConstraints} from '../Studio/physique-regions.js';import {canonicalPhysiqueNOM} from '../Studio/physique-export.js';import {decode} from '../Studio/model.js';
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

installLocalShape(s);
const score=(v,target,angle)=>error(yawSilhouette(v,s.visibleTriangles,angle),yawSilhouette(target,s.visibleTriangles,angle));
let count=0;
for(const [preset,pose,edits] of [
 ['neutral','apose',[[0,.58],[2,.6],[3,-.45],[5,.6],[9,.35]]],
 ['feminine','tpose',[[1,.45],[3,-.40],[5,.5],[6,.25],[10,.45]]],
 ['athletic','apose',[[0,.5],[3,-.35],[7,.55],[8,.35],[9,.5]]]
]){
 const st=newState(s);st.identity.set(s.raw.physique.presets.find(p=>p.key===preset).identity);setStylised(st.identity,true);const local=new Float32Array(16);for(const [i,v] of edits)local[i]=v;setLocalShape(st.identity,local);applyPreset(s,st.rotations,pose);
 assert(validatePhysique(s,st),preset+' sample invalid');const truth=s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice();
 const px=[render(truth,0),render(truth,2)],masks=px.map(p=>extractMask(p,W,H)),target=[...maskFeatures(masks[0]),...maskFeatures(masks[1]),bodyHeight(truth)*.7];
 const frames=masks.map(m=>({w:W,h:H,x0:m.x0,x1:m.x1,y0:m.y0,y1:m.y1,height:m.height,flip:false}));
 const normal=fitCalibrated(s,target,pose,null,6),normalV=s.evaluate(normal.identity,st.expression,st.rotations,st.translation).slice();
 const r=refineLocalPhysique(s,target,pose,normal,[],[],frames,masks.map(m=>m.mask));const id=Float32Array.from(r.identity);setStylised(id,true);setLocalShape(id,r.localShape);const actual=s.evaluate(id,st.expression,st.rotations,st.translation).slice();
 const heldBefore=[35,-45,125].map(a=>score(normalV,truth,a)),heldAfter=[35,-45,125].map(a=>score(actual,truth,a)),vertexBefore=error(normalV,truth),vertexAfter=error(actual,truth);
 console.log(preset,pose,'training',normal.shapeRMSAfter*100,r.shapeRMSAfter*100,'held-out',heldBefore.map(x=>x*100),heldAfter.map(x=>x*100),'vertex RMS',vertexBefore*1000,vertexAfter*1000,'refine',r.localRefinement);
 assert(r.localRefinement.applied,preset);count++;assert.deepEqual(Array.from(r.identity),Array.from(normal.identity));assert(validatePhysique(s,{...st,identity:id}));assert(r.shapeRMSAfter<normal.shapeRMSAfter*.65);assert(heldAfter.every((v,i)=>v<heldBefore[i]*.80));assert(vertexAfter<vertexBefore);assert(r.localRefinement.overlapAfter.every((v,i)=>v>r.localRefinement.overlapBefore[i]));assert(r.localShape.slice(11).every(v=>v===0));
 const denied=refineLocalPhysique(s,target,pose,normal,[],[],[],[]);assert(!denied.localRefinement.applied);assert.deepEqual(denied.identity,normal.identity);
 if(preset==='neutral'){
  const tooFar=refineLocalPhysique(s,target,pose,{...normal,shapeRMSAfter:.05},[],[],frames,masks.map(m=>m.mask));assert(!tooFar.localRefinement.applied&&!tooFar.localShape);
  const close=refineLocalPhysique(s,target,pose,{...normal,shapeRMSAfter:.0004},[],[],frames,masks.map(m=>m.mask));assert(!close.localRefinement.applied&&!close.localShape);
  const wrongMasks=masks.map(m=>new Uint8Array(m.mask.length));const refused=refineLocalPhysique(s,target,pose,normal,[],[],frames,wrongMasks);assert(!refused.localRefinement.applied&&!refused.localShape&&refused.localRefinement.reason.includes('Full reference'));assert.deepEqual(refused.identity,normal.identity);console.log('Local fit rejects too-distant / already-close fits and incompatible full masks without replacing normal result');
  // Physically flip the actual raster and use the shared mirrored-side
  // calibration. Full pixel comparison must also flip the projected body.
  const flip=px[1].slice();for(let y=0;y<H;y++)for(let x=0;x<W;x++)flip.set(px[1].subarray((y*W+W-1-x)*4,(y*W+W-x)*4),(y*W+x)*4);
  const mm=extractMask(flip,W,H),mf={w:W,h:H,x0:mm.x0,x1:mm.x1,y0:mm.y0,y1:mm.y1,height:mm.height,flip:true};
  const mirrored=[...maskFeatures(masks[0]),...maskFeatures(mm,true),target.at(-1)];assert.deepEqual(mirrored,target);
  const mirroredResult=refineLocalPhysique(s,mirrored,pose,normal,[],[],[frames[0],mf],[masks[0].mask,mm.mask]);assert(mirroredResult.localRefinement.applied);assert.deepEqual(mirroredResult.localShape,r.localShape);assert(Math.abs(mirroredResult.localRefinement.overlapAfter[1]-r.localRefinement.overlapAfter[1])<.002);console.log('Mirrored side mask/geometry exact local coefficients PASS');
  const savedState=newState(s);savedState.identity.set(id);setStylised(savedState.identity,true);setLocalShape(savedState.identity,r.localShape);savedState.expression[2]=.23;applyPreset(s,savedState.rotations,'wave');savedState.translation.set([.08,0,-.02]);const blob=serialize(savedState),reopened=newState(s);deserialize(reopened,blob);assert.equal(serialize(reopened),blob);
  const zero=new Float32Array(192),translation=new Float32Array(3),plain=s.evaluate(new Float32Array(96),reopened.expression,zero,translation).slice(),shaped=s.evaluate(reopened.identity,reopened.expression,zero,translation).slice(),posed=s.evaluate(reopened.identity,reopened.expression,reopened.rotations,reopened.translation).slice();
  const d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)},bytes=canonicalPhysiqueNOM(s,reopened,top,true),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ja=Number(v.getBigUint64(24,true)),jl=Number(v.getBigUint64(32,true)),ba=Number(v.getBigUint64(40,true)),m=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl))).meshes[0];assert.deepEqual(m.layers.map(l=>l.name),['PHYSIQUE','BODY POSE']);let e=0;
  for(let i=0;i<posed.length;i++){const f=v.getFloat32(ba+m.vertices.offset+i*4,true),q=f-v.getFloat32(ba+m.layers[1].offsets.offset+i*4,true),p=q-v.getFloat32(ba+m.layers[0].offsets.offset+i*4,true);e=Math.max(e,Math.abs(f-posed[i]),Math.abs(q-shaped[i]),Math.abs(p-plain[i]))}assert(e<2e-7);console.log('Actual local fit native PHYSIQUE and BODY POSE endpoints max error',e);
 }
 if(process.env.POSEL_LOCAL_FIT_FIXTURE&&preset==='neutral'){fs.writeFileSync(process.env.POSEL_LOCAL_FIT_FIXTURE+'-front.png',png(px[0]));fs.writeFileSync(process.env.POSEL_LOCAL_FIT_FIXTURE+'-side.png',png(px[1]));fs.writeFileSync(process.env.POSEL_LOCAL_FIT_FIXTURE+'.json',JSON.stringify({height:bodyHeight(truth)*100,pose}))}
}
assert(count>=2);console.log('Local-refinement candidates:',count);

// Additional calibrated standing view with a real limb/torso mask and frozen
// estimated camera yaw. The optional local stage must not reinterpret pose.
{
 const st=newState(s);st.identity.set(s.raw.physique.presets.find(p=>p.key==='feminine').identity);setStylised(st.identity,true);const local=new Float32Array(16);local[0]=.45;local[2]=.4;local[3]=-.4;local[5]=.5;local[9]=.4;setLocalShape(st.identity,local);standingReferencePose(s,st.rotations,[-.48,.08,.18,.27,.02]);assert(validatePhysique(s,st));const truth=s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice(),h=bodyHeight(s.vBind);
 function renderYaw(v,deg){const a=deg*Math.PI/180,c=Math.cos(a),q=Math.sin(a),out=v.slice();for(let i=0;i<v.length;i+=3){out[i]=c*v[i]+q*v[i+2];out[i+2]=-q*v[i]+c*v[i+2]}return render(out,0)}
 const actualAngles=[6,85,43],nominalExtra=[42],px=actualAngles.map(a=>renderYaw(truth,a)),masks=px.map(p=>extractMask(p,W,H)),target=[...masks.flatMap(m=>maskFeatures(m)),h*.7],frames=masks.map(m=>({w:W,h:H,x0:m.x0,x1:m.x1,y0:m.y0,y1:m.y1,height:m.height,flip:false}));
 const region=frontRegionConstraints(masks[0],ROWS),regions=region.length>=12?region:[];
 const normal=fitCalibrated(s,target,'standing',null,6,()=>{},nominalExtra,true,regions);
 const r=refineLocalPhysique(s,target,'standing',normal,nominalExtra,regions,frames,masks.map(m=>m.mask));
 assert.deepEqual(r.referenceStance,normal.referenceStance);assert.deepEqual(r.cameraAngles,normal.cameraAngles);assert.deepEqual(r.identity,normal.identity);
 if(r.localRefinement.applied){assert(r.shapeRMSAfter<normal.shapeRMSAfter);const id=Float32Array.from(r.identity);setStylised(id,true);setLocalShape(id,r.localShape);standingReferencePose(s,st.rotations,r.referenceStance);assert(validatePhysique(s,{...st,identity:id}));}
 else{assert.equal(r.shapeRMSAfter,normal.shapeRMSAfter);assert(!r.localShape)}
 console.log('Standing + third view + camera refinement / regions',regions.length,'normal → local',normal.shapeRMSAfter*100,r.shapeRMSAfter*100,r.localRefinement);
}
