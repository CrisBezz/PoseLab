import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {Vector3} from '../Studio/vendor/three.module.js';
import {MODEL_SHA,PHYSIQUE_SHA,extendModel} from '../Studio/model.js';
import {newState,serialize,deserialize,applyPreset,vectorAt,quatAt} from '../Studio/pose.js';
import {measureValue,setMeasurement,validatePhysique,makePreset,physiqueJSON,parsePhysique,readPresetLibrary,savePresetLibrary,tongueOffset,setTongue,buildMouthControl} from '../Studio/physique.js';
import {gazeSignals,fitGaze,calibrateFace,buildFaceFit,observeFace} from '../Studio/performance-pose.js';
windowInit();function windowInit(){globalThis.window=globalThis}
await import('../Studio/vendor/gnm-body.js');
const bytes=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));assert.equal(createHash('sha256').update(bytes).digest('hex'),MODEL_SHA);
const raw=JSON.parse(bytes.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const gz=fs.readFileSync('Studio/assets/physique-v1.json.gz');assert.equal(createHash('sha256').update(gz).digest('hex'),PHYSIQUE_SHA);
const extra=JSON.parse(gunzipSync(gz)),old=new GNMBodyDemo.GNMBodySolver(raw),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra));
assert.equal(s.numIdentity,96);assert.equal(s.numExpression,43);assert.equal(s.numControlJoints,64);
let a=newState(old);a.identity[10]=1.3;a.identity[16]=.8;a.identity[25]=-.25;a.expression[3]=.2;a.expression[13]=.2;applyPreset(old,a.rotations,'wave');
let st=newState(s);deserialize(st,serialize(a));assert.deepEqual(st.identity.slice(0,42),a.identity);assert.deepEqual(st.expression.slice(0,16),a.expression);assert(st.identity.slice(42).every(x=>x===0));assert(st.expression.slice(16).every(x=>x===0));assert.deepEqual(st.rotations,a.rotations);
old.evaluate(a.identity,a.expression,a.rotations,a.translation);s.evaluate(st.identity,st.expression,st.rotations,st.translation);
assert.deepEqual(s.vOut,old.vOut);assert.deepEqual(s.worldT,old.worldT);console.log('P1 v1 → P4 v2 exact posed vertex and joint parity');
let original=serialize(st);let invalid=JSON.parse(original);invalid.identity[95]=99;assert.throws(()=>deserialize(st,JSON.stringify(invalid)));assert.equal(serialize(st),original);
let full=newState(s);full.identity[95]=.7;full.expression[42]=.2;deserialize(st,serialize(full));assert.equal(serialize(st),serialize(full));assert.throws(()=>deserialize(a,serialize(full)));
const binding=JSON.parse(fs.readFileSync('Studio/assets/face-binding.json','utf8')),mouth=buildMouthControl(s,JSON.parse(fs.readFileSync('Studio/assets/mouth-support.json','utf8')));assert(mouth.range>.002);
const neutral=newState(s);s.evaluate(neutral.identity,neutral.expression,neutral.rotations,neutral.translation);const v0=s.vOut.slice(),presets=[];assert.equal(s.raw.physique.presets.length,14);assert.deepEqual(s.raw.physique.presets.slice(0,6),extra.presets);
for(const p of s.raw.physique.presets){
 let z=newState(s);z.identity.set(p.identity);assert(validatePhysique(s,z),p.key);
 s.evaluate(z.identity,z.expression,z.rotations,z.translation);assert(s.vOut.every(Number.isFinite));assert(s.computeNormals().every(Number.isFinite));if(p.key!=='neutral')assert(s.vOut.some((v,i)=>Math.abs(v-v0[i])>.005),p.key);
 for(const m of extra.measurements){
  let measured=0;
  for(const t of m.terms){
   let avg=indices=>indices.reduce((sum,i)=>sum+t.axis.reduce((v,x,k)=>v+x*s.vOut[i*3+k],0),0)/indices.length;
   measured+=t.weight*(avg(t.hi)-avg(t.lo));
  }
  assert(Math.abs(measured-measureValue(m,z.identity))<2e-6,[p.key,m.label,measured,measureValue(m,z.identity)]);
 }
 presets.push({key:p.key,height:Math.max(...Array.from({length:s.numVertices},(_,i)=>s.vOut[i*3+1])),waist:measureValue(extra.measurements.find(m=>m.label==='Waist width'),z.identity),projection:measureValue(extra.measurements.find(m=>m.label==='Chest projection'),z.identity),hips:measureValue(extra.measurements.find(m=>m.label==='Hip width'),z.identity)});
}
const masc=presets.find(p=>p.key==='masculine'),fem=presets.find(p=>p.key==='feminine');assert(masc.projection<fem.projection*.5);assert(fem.hips>masc.hips*1.08);console.log('Preset actual neutral spans (m)',presets);
const presetOf=k=>s.raw.physique.presets.find(p=>p.key===k),metric=(p,k)=>measureValue(extra.measurements.find(m=>m.label===k),presetOf(p).identity);
const presetHeight=k=>presets.find(p=>p.key===k).height;
assert(presetHeight('tall-slender')>presetHeight('petite')+.06);
assert(presetHeight('long-legged')>presetHeight('compact-athletic')+.04);
assert(metric('pear-shaped','Hip width')>metric('pear-shaped','Chest width')+.04);
assert(metric('powerful','Upper arm thickness')>metric('lean','Upper arm thickness')+.02);
assert(metric('soft-curvy','Waist depth')>metric('lean','Waist depth')+.04);
assert.equal(new Set(presets.map(p=>p.key)).size,14);
for(let i=0;i<s.raw.physique.presets.length;i++)for(let j=0;j<i;j++)assert(Math.hypot(...s.raw.physique.presets[i].identity.map((v,k)=>v-s.raw.physique.presets[j].identity[k]))>.1);
const svg=fs.readFileSync('Studio/assets/physique-silhouettes.svg','utf8');for(const p of presets)assert(svg.includes('id="'+p.key+'"'));

let z=newState(s);const m=extra.measurements.find(m=>m.label==='Waist width');const base=measureValue(m,z.identity),target=base*.90;assert(setMeasurement(m,z.identity,target));assert(Math.abs(measureValue(m,z.identity)-target)<1e-5);assert(validatePhysique(s,z));assert(z.identity.slice(58,82).some(v=>Math.abs(v)>.001));assert(z.identity.every(v=>Math.abs(v)<=3.000001));
let extreme=newState(s);extreme.identity[10]=NaN;assert(!validatePhysique(s,extreme));let worst=null;
for(let i=1;i<s.numControlJoints;i++){
 if(s.jointNames[i].endsWith('_eye'))continue;
 const parent=s.jointParents[i],rest=vectorAt(s.templateJoints,i).sub(vectorAt(s.templateJoints,parent)),len=rest.lengthSq();if(len<1e-10)continue;
 const grad=Array.from({length:s.numIdentity},(_,k)=>{
  const off=k*s.numControlJoints*3;let d=new Vector3().fromArray(s.idJointBasis,off+i*3).sub(new Vector3().fromArray(s.idJointBasis,off+parent*3));return d.dot(rest)/len;
 });
 const ratio=1-3*grad.reduce((a,v)=>a+Math.abs(v),0);if(!worst||ratio<worst.ratio)worst={ratio,grad};
}
assert(worst.ratio<.18);extreme.identity.set(worst.grad.map(v=>-3*Math.sign(v)));assert(!validatePhysique(s,extreme),'collapsed combined skeletal coefficients must be refused');
let t=newState(s);t.identity.set(extra.presets[2].identity);const previous=t.identity.slice();assert(setTongue(extra.tongue,t.expression,.01));assert(Math.abs(tongueOffset(extra.tongue,t.expression)-.01)<1e-6);assert(setTongue(mouth,t.expression,.008));assert(Math.abs(tongueOffset(mouth,t.expression)-.008)<1e-6);assert.deepEqual(t.identity,previous);
const preset=makePreset('My character',t.identity),file=physiqueJSON(preset.name,preset.identity);assert.deepEqual(parsePhysique(file),preset);let fake=new Map(),storage={getItem:k=>fake.get(k),setItem:(k,v)=>fake.set(k,v)};savePresetLibrary([preset],storage);assert.deepEqual(readPresetLibrary(storage),[preset]);
const gaze=Object.fromEntries(['left','right'].map(x=>[x,{x:0,y:0,blink:0}])),obs={q:new (await import('../Studio/vendor/three.module.js')).Quaternion(),features:[],gaze};
const calibrated=calibrateFace(s,neutral,obs),out=newState(s);
const left=s.jointMap.left_eye,right=s.jointMap.right_eye;
assert.equal(fitGaze(s,out,calibrated,{gaze:{left:{x:.7,y:.4,blink:0},right:{x:-.3,y:-.2,blink:0}}}),2);
assert(vectorAt(out.rotations,left).length()>.1&&vectorAt(out.rotations,right).length()>.1);
assert(quatAt(out.rotations,left).angleTo(quatAt(out.rotations,right))>.15);
const hold=out.rotations.slice(left*3,left*3+3);assert.equal(fitGaze(s,out,calibrated,{gaze:{left:{x:-1,y:1,blink:.9},right:{x:.4,y:.3,blink:0}}}),1);assert.deepEqual(out.rotations.slice(left*3,left*3+3),hold);
const categories=[];for(const side of ['Left','Right'])for(const k of ['eyeLookOut','eyeLookIn','eyeLookUp','eyeLookDown','eyeBlink'])categories.push({categoryName:k+side,score:k==='eyeLookOut'?.7:0});
assert(gazeSignals({faceBlendshapes:[{categories}]}).left.x>0&&gazeSignals({faceBlendshapes:[{categories}]}).right.x<0);
console.log('P4 PASS: 96 identity / 43 expression, original topology and exact legacy compatibility, 14 genuine starters, linear measurements, physical shape guard, saved physique files, tongue/mouth and independent gaze/closed-eye hold.');
