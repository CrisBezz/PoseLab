// Prove every existing Detail raw slider is represented once and reaches
// its exact genuine GNM coefficient endpoint (not a guessed local morph).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {extendModel} from '../Studio/model.js';
import {detailPcaGroups} from '../Studio/physique-ui.js';
import {newState} from '../Studio/pose.js';
globalThis.window=globalThis;
await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),st=newState(s),groups=detailPcaGroups(s);
assert.deepEqual(groups.map(g=>[g.key,g.field,g.controls.length]),[['face-identity','identity',24],['hand-identity','identity',8],['expression-modes','expression',43]]);
assert.deepEqual(groups[0].controls.map(c=>c.index),[...Array.from({length:10},(_,i)=>24+i),...extra.identityKinds.flatMap((k,i)=>k==='face'?[42+i]:[])]);
assert.deepEqual(groups[0].controls.map(c=>c.label),Array.from({length:24},(_,i)=>'Face '+(i+1)));
assert.deepEqual(groups[1].controls.map(c=>c.index),Array.from({length:8},(_,i)=>34+i));
assert.deepEqual(groups[1].controls.map(c=>c.label),Array.from({length:8},(_,i)=>'Hand '+(i+1)));
assert.deepEqual(groups[2].controls.map(c=>c.index),Array.from({length:43},(_,i)=>i));
assert.deepEqual(groups[2].controls.map(c=>c.label),s.raw.expressionLabels);
const base=s.templateVertices.slice(),visible=new Set(s.visibleTriangles);
for(const g of groups){
 let minField=Infinity,maxField=0;
 for(const c of g.controls){
  assert.equal(c.min,-3);assert.equal(c.max,3);
  const basis=(g.field==='identity'?s.idSparse:s.exSparse)[c.index],values=st[g.field],expect=new Float32Array(base.length);
  let peak=0;
  for(let k=0;k<basis.count;k++){const v=basis.indices[k],d=basis.deltas.subarray(k*3,k*3+3);expect.set(d,v*3);if(visible.has(v))peak=Math.max(peak,Math.hypot(...d))}
  assert(peak>1e-6,[g.key,c.label,'no genuine renderable surface influence']);
  minField=Math.min(minField,peak);maxField=Math.max(maxField,peak);
  for(const amount of [-1,1]){
   values[c.index]=amount;s.evaluate(st.identity,st.expression,st.rotations,st.translation);
   let maxError=0;for(let i=0;i<base.length;i++)maxError=Math.max(maxError,Math.abs(s.vBind[i]-base[i]-amount*expect[i]));
   assert(maxError<3e-7,[g.key,c.label,amount,maxError]);assert(s.vOut.every(Number.isFinite));
  }
  values[c.index]=0;
 }
 console.log(g.title,g.controls.length+' modes · all exact ±1 genuine bind endpoints · rendered peak range '+(minField*1000).toFixed(3)+'–'+(maxField*1000).toFixed(3)+' mm');
}
console.log('All 75 existing raw PCA Detail controls are enumerated exactly once in their own group.');
if(process.env.POSEL_DETAIL_PCA_FIXTURE){
 const T=await import('../Studio/vendor/three.module.js');
 s.evaluate(st.identity,st.expression,st.rotations,st.translation);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(s.vOut,3));geo.setIndex(new T.BufferAttribute(s.visibleTriangles,1));const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.updateMatrixWorld(true);
 const camera=new T.PerspectiveCamera(33,1.2,.01,30),ray=new T.Raycaster(),point=new T.Vector3(),ndc=new T.Vector2(),fixture={};
 for(const [key,field,index,joint,offset,dist] of [['face-identity','identity',95,'head',.06,.58],['hand-identity','identity',41,'right_hand_middle_1',0,.52],['expression-modes','expression',35,'head',.06,.58]]){
  const center=new T.Vector3().fromArray(s.worldT,s.jointMap[joint]*3);center.y+=offset;if(joint==='head')center.z+=.02;
  camera.position.copy(center).add(new T.Vector3(0,0,dist));camera.lookAt(center);camera.updateMatrixWorld(true);
  const b=(field==='identity'?s.idSparse:s.exSparse)[index],mag=new Float32Array(s.numVertices);
  for(let i=0;i<b.count;i++)mag[b.indices[i]]=Math.hypot(...b.deltas.subarray(i*3,i*3+3));
  let max=0;for(const v of mag)max=Math.max(max,v);
  const t=s.visibleTriangles,candidates=[];for(let i=0;i<t.length;i+=3){const score=(mag[t[i]]+mag[t[i+1]]+mag[t[i+2]])/3;if(score>max*.25)candidates.push([i,score])}
  candidates.sort((a,b)=>b[1]-a[1]);let best=null;
  for(const [i] of candidates.slice(0,800)){
   point.set(0,0,0);for(let k=0;k<3;k++)point.add(new T.Vector3().fromArray(s.vOut,t[i+k]*3));point.multiplyScalar(1/3).project(camera);
   if(Math.abs(point.x)>.72||Math.abs(point.y)>.72)continue;
   ray.setFromCamera(ndc.set(point.x,point.y),camera);const hit=ray.intersectObject(mesh,false)[0];if(!hit?.face)continue;
   const score=(mag[hit.face.a]+mag[hit.face.b]+mag[hit.face.c])/(3*max);if(score<.3)continue;
   best={center:center.toArray(),point:hit.point.toArray(),dist,label:groups.find(g=>g.key===key).controls.find(c=>c.index===index).label,field,index};break;
  }
  assert(best,'No front-visible real influence target: '+key);fixture[key]=best;
 }
 fs.writeFileSync(process.env.POSEL_DETAIL_PCA_FIXTURE,JSON.stringify(fixture));
}
