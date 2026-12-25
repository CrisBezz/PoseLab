import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3,Quaternion,Matrix4,Euler} from '../Studio/vendor/three.module.js';
import {decode} from '../Studio/model.js';
import {newState,vectorAt,matrixAt,applyPreset,serialize} from '../Studio/pose.js';
import {buildGNMAtlas,uvBounds,ATLAS_GUTTER} from '../Studio/uv-atlas.js';
import {HEAD_POINTS} from '../Studio/head-reference.js';
import {fitPhotoPose,photoLandmarks} from '../Studio/photo-pose.js';
import {captureFrame} from '../Studio/performance-pose.js';
import {objBytes,nomBytes} from '../Studio/export.js';
import {parseOwnNOM,parseOwnOBJ} from '../Studio/own-mesh.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const solver=new GNMBodyDemo.GNMBodySolver(raw),state=newState(solver);
const t=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(t.quads,Uint16Array),uvs:decode(t.uvs,Float32Array),uvFaces:decode(t.uvFaces,Uint32Array)};
const orig=top.uvs.slice(),origFaces=top.uvFaces.slice();
const atlas=buildGNMAtlas(top,solver.templateVertices);
assert.equal(atlas.charts.length,52);assert.equal(atlas.quads,top.quads);assert.equal(atlas.uvFaces.length,148000);assert.equal(atlas.uvs.length/2,38984);
assert.deepEqual(top.uvs,orig);assert.deepEqual(top.uvFaces,origFaces);assert(!uvBounds(atlas.uvs).tiled&&!uvBounds(top.uvs).tiled);
assert(atlas.charts.some(c=>c.densityScale<.1));assert(atlas.charts.some(c=>c.densityScale>.8));
let usedArea=0;
for(let f=0;f<37000;f++){
 const c=atlas.charts[atlas.ids[f]],r=atlas.rects[c.id],k=atlas.scale*c.densityScale;
 const source=top.uvFaces.slice(f*4,f*4+4),dest=atlas.uvFaces.slice(f*4,f*4+4);
 for(let n=0;n<4;n++){
  const u=orig[source[n]*2],v=orig[source[n]*2+1],x=atlas.uvs[dest[n]*2],y=atlas.uvs[dest[n]*2+1];
  assert(Math.abs(x-(r.x+(u-c.minU)*k))<6e-8);assert(Math.abs(y-(r.y+(v-c.minV)*k))<6e-8);
 }
}
for(let i=0;i<atlas.rects.length;i++){
 const a=atlas.rects[i],c=atlas.charts[i];
 assert(a.x>=ATLAS_GUTTER-1e-7&&a.y>=ATLAS_GUTTER-1e-7&&a.x+a.w<=1-ATLAS_GUTTER+1e-7&&a.y+a.h<=1-ATLAS_GUTTER+1e-7);
 for(let j=0;j<i;j++){const b=atlas.rects[j];assert(a.x+a.w+ATLAS_GUTTER*2<=b.x+1e-7||b.x+b.w+ATLAS_GUTTER*2<=a.x+1e-7||a.y+a.h+ATLAS_GUTTER*2<=b.y+1e-7||b.y+b.h+ATLAS_GUTTER*2<=a.y+1e-7)}
 usedArea+=c.areaUV*(c.densityScale*atlas.scale)**2;
}
assert(usedArea>.6&&usedArea<.7);
const evalPose=a=>solver.evaluate(a.identity,a.expression,a.rotations,a.translation);
const init=evalPose(state).slice();applyPreset(solver,state.rotations,'wave');const pose=evalPose(state).slice();assert(init.some((x,i)=>Math.abs(x-pose[i])>.02));
for(const layout of [top,atlas]){
 const obj=parseOwnOBJ(new TextDecoder().decode(objBytes(pose,layout)));
 assert.deepEqual(obj.positions,pose);assert.deepEqual([...obj.faceIndices],[...top.quads]);assert.deepEqual(obj.uvs,layout.uvs);assert.deepEqual([...obj.uvIndices],[...layout.uvFaces]);
 const nom=nomBytes(pose,layout),m=parseOwnNOM(nom);
 assert.deepEqual(m.positions,pose);assert.deepEqual([...m.faceIndices],[...top.quads]);assert.deepEqual([...m.uvIndices],[...layout.uvFaces]);assert(m.uvs.every((v,i)=>Math.abs(v-layout.uvs[i])<6e-8));
 if(layout===atlas&&process.env.POSEL_UV_FIXTURE)fs.writeFileSync(process.env.POSEL_UV_FIXTURE,nom);
}
assert.deepEqual(buildGNMAtlas(top,solver.templateVertices).uvs,atlas.uvs,'UVs must not depend on current pose/physique');
console.log('P5.1 UV PASS: original 52 charts, 38,655 → 38,984 indexed UVs; 62.1% polygon area; uniform per-chart transform and padded non-overlap, exact posed export and preserved original option.');
// Verify the six neutral anchors exactly match the existing audited binding.
const binding=JSON.parse(fs.readFileSync('Studio/assets/face-binding.json','utf8'));
for(const [k,p] of Object.entries(HEAD_POINTS))assert.deepEqual(p,binding.points[k]);
function pt(i){const {ids,w}=HEAD_POINTS[i];return ids.reduce((v,j,k)=>v.addScaledVector(vectorAt(solver.templateVertices,j),w[k]),new Vector3())}
const mid=(a,b)=>a.clone().add(b).multiplyScalar(.5),left=mid(pt(263),pt(362)),right=mid(pt(33),pt(133)),neutral=[left,right,pt(291),pt(61)];
const head=solver.jointMap.head;
const toQuat=()=>{const e=matrixAt(solver.worldR,head).elements;return new Quaternion().setFromRotationMatrix(new Matrix4().set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1))};
function observation(q,options={}){
 const world=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0,presence:1}));
 function set(i,v){v=v.clone().applyQuaternion(q);world[i]={x:v.x,y:-v.y,z:-v.z,visibility:1,presence:1}}
 if(!options.earsOnly)for(const [i,v] of [[2,neutral[0]],[5,neutral[1]],[9,neutral[2]],[10,neutral[3]]])set(i,v);
 if(options.earsOnly){set(7,new Vector3(.075,1.60,.03));set(8,new Vector3(-.075,1.60,.03));set(0,new Vector3(0,1.56,.13))}
 return {worldLandmarks:[world],landmarks:[world.map(p=>({...p,x:.5+p.x/2,y:.9+p.y/2}))]};
}
const base=newState(solver);
const cases=[[0,0,0],[.45,0,0],[-.45,0,0],[0,.52,0],[0,-.48,0],[0,0,.33],[.3,.22,-.18]];
for(const [x,y,z] of cases){
 const q=new Quaternion().setFromEuler(new Euler(x,y,z)),obs=observation(q);
 const photo=fitPhotoPose(solver,base,photoLandmarks(obs,1),{ground:false});assert(photo.changed.includes('head'));
 evalPose(photo.state);assert(toQuat().angleTo(q)<.0005,[x,y,z,toQuat().angleTo(q)]);
 const live=captureFrame(solver,base,{body:obs},{aspect:1,threshold:.55,alpha:1,ground:false});
 evalPose(live.state);assert(toQuat().angleTo(q)<.0005);
}
const fallback=fitPhotoPose(solver,base,photoLandmarks(observation(new Quaternion(),{earsOnly:true}),1),{ground:false});
evalPose(fallback.state);assert(toQuat().angleTo(new Quaternion())<.001,'neutral ear fallback must not cause backward tilt');
const source=newState(solver);source.rotations[head*3]=.31;const no=observation(new Quaternion());for(const p of no.worldLandmarks[0])p.visibility=0;
const before=serialize(source);assert.throws(()=>fitPhotoPose(solver,source,photoLandmarks(no,1),{ground:false}));assert.equal(serialize(source),before);
for(const [i,name] of [[11,'left_arm'],[12,'right_arm'],[23,'left_leg'],[24,'right_leg']]){
 evalPose(base);const v=vectorAt(solver.worldT,solver.jointMap[name]);const pt={x:v.x,y:-v.y,z:-v.z,visibility:1,presence:1};no.worldLandmarks[0][i]=pt;no.landmarks[0][i]=pt;
}
const missing=fitPhotoPose(solver,source,photoLandmarks(no,1),{ground:false});assert(!missing.changed.includes('head'));
assert.deepEqual(missing.state.rotations.slice(head*3,head*3+3),source.rotations.slice(head*3,head*3+3));console.log('P5.1 head PASS: exact neutral, signed pitch/yaw/roll and mixed rotations using anatomical frames in photo/live; neutral ear fallback upright.');
