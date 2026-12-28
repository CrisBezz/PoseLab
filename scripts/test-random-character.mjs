import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {extendModel} from '../Studio/model.js';import {newState,applyPreset,serialize,deserialize,vectorAt} from '../Studio/pose.js';
import {bodyFaceZones} from '../Studio/face-zones.js';import {randomCharacterValues} from '../Studio/random-character.js';import {validatePhysique,measureValue} from '../Studio/physique.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')))));
const st=newState(s);st.translation.set([.12,.06,-.07]);applyPreset(s,st.rotations,'wave');const original=serialize(st);s.evaluate(st.identity,st.expression,st.rotations,st.translation);const baseline=s.vOut.slice(),zones=bodyFaceZones(s);
function seeded(seed){let a=seed;return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
function extent(v,axis){let lo=Infinity,hi=-Infinity;for(let i=axis;i<v.length;i+=3){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i])}return hi-lo}
const rows=s.raw.physique.measurements,report=Object.fromEntries(rows.map(m=>[m.label,[Infinity,-Infinity]]));let minJoint=Infinity,maxJoint=0,minRms=Infinity,maxRms=0,minPair=Infinity,prev=null,minChanged=Infinity,minExpr=Infinity,minHeight=Infinity,maxHeight=0;
const seededA=randomCharacterValues(s,st,zones,seeded(7)),seededB=randomCharacterValues(s,st,zones,seeded(7));assert.deepEqual(seededA,seededB);
for(let seed=1;seed<=192;seed++){
 const k=randomCharacterValues(s,st,zones,seeded(seed));assert.equal(serialize(st),original);assert.deepEqual(s.vOut,baseline);
 const q={...st,...k};assert(validatePhysique(s,q));
 assert(k.identity.every(Number.isFinite)&&k.expression.every(Number.isFinite));
 const active=k.identity.filter(v=>Math.abs(v)>1e-6).length,exActive=k.expression.filter(v=>Math.abs(v)>1e-6).length;minChanged=Math.min(minChanged,active);minExpr=Math.min(minExpr,exActive);assert.equal(active,96);assert.equal(exActive,43);
 for(let j=1;j<s.numControlJoints;j++){
  if(s.jointNames[j].endsWith('_eye'))continue;const parent=s.jointParents[j],rest=vectorAt(s.templateJoints,j).sub(vectorAt(s.templateJoints,parent)),next=vectorAt(s.jBind,j).sub(vectorAt(s.jBind,parent)),len=rest.length();if(len<=1e-5)continue;
  minJoint=Math.min(minJoint,next.dot(rest)/(len*len));maxJoint=Math.max(maxJoint,next.length()/len);
 }
 for(const m of rows){const val=measureValue(m,k.identity),a=report[m.label];assert(val>0);a[0]=Math.min(a[0],val);a[1]=Math.max(a[1],val)}
 if(prev){const d=Math.hypot(...k.identity.map((v,i)=>v-prev.identity[i]));minPair=Math.min(minPair,d);assert(d>1);assert(k.expression.some((v,i)=>v!==prev.expression[i]))}prev=k;
 s.evaluate(k.identity,k.expression,st.rotations,st.translation);assert(s.vOut.every(Number.isFinite));assert(s.computeNormals().every(Number.isFinite));assert.equal(s.vOut.length,baseline.length);
 const rms=Math.sqrt(s.vOut.reduce((sum,v,i)=>sum+(v-baseline[i])**2,0)/s.vOut.length*3);assert(rms>.004&&rms<.20,JSON.stringify({seed,rms}));minRms=Math.min(minRms,rms);maxRms=Math.max(maxRms,rms);const height=extent(s.vOut,1);assert(height>1.3&&height<2.2);minHeight=Math.min(minHeight,height);maxHeight=Math.max(maxHeight,height);
 const saved=serialize(q),loaded=newState(s);deserialize(loaded,saved);assert.deepEqual(loaded.identity,k.identity);assert.deepEqual(loaded.expression,k.expression);assert.deepEqual(loaded.rotations,st.rotations);assert.deepEqual(loaded.translation,st.translation);
 s.evaluate(st.identity,st.expression,st.rotations,st.translation);
}
console.log('192 seeded real GNM characters', {minChanged,minExpr,minJoint,maxJoint,minRmsMM:minRms*1000,maxRmsMM:maxRms*1000,minPair,minHeight,maxHeight,measurementsCM:Object.fromEntries(Object.entries(report).map(([k,v])=>[k,v.map(x=>+(x*100).toFixed(2))]))});
console.log('Authentic 96 identity and 43 expression coefficients changed; deterministic seeds, finite posed vertices/normals, joint guard, state preservation and exact project codec PASS.');
