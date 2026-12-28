import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {extendModel,decode} from '../Studio/model.js';import {newState,applyPreset,serialize,deserialize} from '../Studio/pose.js';
import {measureValue,setMeasurement,validatePhysique} from '../Studio/physique.js';
import {setStylised,measurementBounds} from '../Studio/shape-mode.js';import {buildBodyZones,bodyZoneApply} from '../Studio/body-zones.js';import {canonicalPhysiqueNOM} from '../Studio/physique-export.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),st=newState(s);
const metrics=s.raw.physique.measurements;
function realMetric(m,v){return m.terms.reduce((sum,t)=>sum+t.weight*t.axis.reduce((p,a,k)=>p+a*(t.hi.reduce((p,i)=>p+v[3*i+k],0)/t.hi.length-t.lo.reduce((p,i)=>p+v[3*i+k],0)/t.lo.length),0),0)}
function realMetrics(id){s.evaluate(id,new Float32Array(43),new Float32Array(192),new Float32Array(3));return metrics.map(m=>realMetric(m,s.vBind))}
const base=realMetrics(st.identity);let maxDrift=0,legacyMax=0,full=0,low=1;
for(let k=0;k<metrics.length;k++){
 const m=metrics[k],bounds=measurementBounds(m,true);
 for(const target of bounds){
  const legacy=new Float32Array(96);setStylised(legacy,true);setMeasurement(m,legacy,target);
  const id=setStylised(new Float32Array(96),true);const exact=setMeasurement(m,id,target,metrics);
  st.identity.set(id);setStylised(st.identity,true);assert(validatePhysique(s,st),m.label+' rejected');assert(id.every(Number.isFinite));
  const real=realMetrics(id),old=realMetrics(legacy),change=real[k]-base[k],off=Math.max(...real.map((x,j)=>j===k?0:Math.abs(x-base[j]))),legacyOff=Math.max(...old.map((x,j)=>j===k?0:Math.abs(x-base[j])));
  maxDrift=Math.max(maxDrift,off);legacyMax=Math.max(legacyMax,legacyOff);const reached=Math.abs(change/(target-m.base));low=Math.min(low,reached);if(exact)full++;
  assert(Math.sign(change)===Math.sign(target-m.base));assert(reached>.45);assert(off<.00001);assert(Math.abs(real[k]-measureValue(m,id))<.00001);
  console.log(m.label,target>m.base?'grow':'shrink','target/reached cm',((target-m.base)*100).toFixed(2),(change*100).toFixed(2),'off-target mm',(off*1000).toFixed(5),'old off-target mm',(legacyOff*1000).toFixed(2));
 }
}
console.log({full,lowestFraction:low,maxActualOffTargetMM:maxDrift*1000,oldMaxMM:legacyMax*1000});
function bindVertices(id){s.evaluate(id,new Float32Array(43),new Float32Array(192),new Float32Array(3));return s.vBind.slice()}
const neutral=bindVertices(new Float32Array(96)),visible=new Set(s.visibleTriangles);
function regional(v,lo,hi){let n=0,rms=0,max=0,xLo=Infinity,xHi=-Infinity,zLo=Infinity,zHi=-Infinity;for(const i of visible){const y=neutral[i*3+1];if(y<lo||y>hi||Math.abs(neutral[i*3])>.23)continue;const [x,_,z]=v.subarray(i*3,i*3+3),d=Math.hypot(x-neutral[i*3],v[i*3+1]-y,z-neutral[i*3+2]);rms+=d*d;max=Math.max(max,d);n++;xLo=Math.min(xLo,x);xHi=Math.max(xHi,x);zLo=Math.min(zLo,z);zHi=Math.max(zHi,z)}return {rms:Math.sqrt(rms/n)*1000,max:max*1000,width:(xHi-xLo)*1000,depth:(zHi-zLo)*1000}}
for(const k of [0,1,2]){
 const m=metrics[k],id=setStylised(new Float32Array(96),true),legacy=setStylised(new Float32Array(96),true),target=m.base+Math.min((m.max-m.base)*2,.05);setMeasurement(m,id,target,metrics);setMeasurement(m,legacy,target);
 const a=bindVertices(id),b=bindVertices(legacy);const report={};for(const [name,lo,hi] of [['hips',.90,.97],['waist',1.07,1.15]]){const n=regional(neutral,lo,hi),r=regional(a,lo,hi),o=regional(b,lo,hi);report[name]={oldRmsMM:o.rms,newRmsMM:r.rms,oldWidthMM:o.width-n.width,newWidthMM:r.width-n.width,oldDepthMM:o.depth-n.depth,newDepthMM:r.depth-n.depth}}
 console.log('Whole region drift',m.label,report);
}

assert(full>=16);
const zones=buildBodyZones(s),z=zones.groups[0].zones.find(z=>z.label==='Chest projection');const initial=setStylised(new Float32Array(96),true);const direct=bodyZoneApply(z,initial,1,true);
assert(isFinite(direct[16])&&direct.some(x=>x!==0));assert(realMetrics(direct).every((x,j)=>j===2||Math.abs(x-base[j])<.00001));
// Sequential exaggerated edits preserve all non-selected metrics after every
// edit, including already changed chest/hip/waist values.
st.identity.fill(0);setStylised(st.identity,true);for(const label of ['Chest projection','Hip width','Waist width','Thigh thickness','Jaw width']){
 const i=metrics.findIndex(m=>m.label===label),m=metrics[i],previous=realMetrics(st.identity);const target=previous[i]+(label==='Waist width'?-1:1)*.25*(m.max-m.base);
 assert(setMeasurement(m,st.identity,target,metrics));assert(validatePhysique(s,st));const now=realMetrics(st.identity);assert(Math.abs(now[i]-target)<.00001);
 assert(now.every((v,k)=>k===i||Math.abs(v-previous[k])<.00001),label);
}
applyPreset(s,st.rotations,'wave');st.translation.set([.1,0,-.02]);const saved=serialize(st),next=newState(s);deserialize(next,saved);assert.equal(serialize(next),saved);
const d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)};
s.evaluate(st.identity,st.expression,st.rotations,st.translation);const bytes=canonicalPhysiqueNOM(s,st,top,true),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ja=Number(v.getBigUint64(24,true)),jl=Number(v.getBigUint64(32,true)),m=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl))).meshes[0];assert.equal(m.count_vertex,37105);assert.equal(m.count_face,37000);assert.deepEqual(m.layers.map(l=>l.name),['PHYSIQUE','BODY POSE']);
console.log('All 16 named dimensions both directions on genuine vBind, exact other landmarks, sequential direct edits, finite geometry/bones, exact project/native layered shape PASS.');
