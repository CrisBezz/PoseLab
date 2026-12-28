import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {extendModel,decode} from '../Studio/model.js';
import {newState,applyPreset,serialize,deserialize} from '../Studio/pose.js';
import {installLocalShape,setLocalShape,LOCAL_COUNT} from '../Studio/local-shape.js';
import {isStylised,setStylised} from '../Studio/shape-mode.js';
import {validatePhysique} from '../Studio/physique.js';
import {copyPreviewIdentity,blendPhysiqueIdentity} from '../Studio/physique-preview.js';
import {canonicalPhysiqueNOM} from '../Studio/physique-export.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),state=newState(s);
installLocalShape(s);
applyPreset(s,state.rotations,'wave');state.translation.set([.08,.02,-.03]);state.expression[2]=.23;
const original=copyPreviewIdentity(state.identity),fitted=Float32Array.from(extra.presets.find(x=>x.key==='athletic').identity),originalLocal=copyPreviewIdentity(original),fitLocal=copyPreviewIdentity(fitted);
setStylised(originalLocal,true);setLocalShape(originalLocal,Float32Array.from({length:LOCAL_COUNT},(_,i)=>i===3?.2:i===8?-.12:0));
setStylised(fitLocal,true);setLocalShape(fitLocal,Float32Array.from({length:LOCAL_COUNT},(_,i)=>i===0?.18:i===5?.22:0));
const roots=state.translation.slice(),rots=state.rotations.slice(),expression=state.expression.slice();
const params=id=>({values:Array.from(id),stylised:isStylised(id),local:id.localShape?Array.from(id.localShape):null});
const evalID=id=>s.evaluate(id,state.expression,state.rotations,state.translation).slice();
const values=(a,b,t)=>Array.from(a,(n,i)=>Math.fround(n+(b[i]-n)*t));
for(const [a,b] of [[original,fitted],[original,fitLocal],[originalLocal,fitted],[originalLocal,fitLocal]]){
 const aBefore=params(a),bBefore=params(b),va=evalID(a),vb=evalID(b);
 assert.deepEqual(evalID(blendPhysiqueIdentity(a,b,0)),va);
 assert.deepEqual(evalID(blendPhysiqueIdentity(a,b,1)),vb);
 assert.deepEqual(params(blendPhysiqueIdentity(a,b,0)),aBefore);assert.deepEqual(params(blendPhysiqueIdentity(a,b,1)),bBefore);
 let minRMS=Infinity;
 for(const t of [.1,.25,.5,.75,.9]){
  const id=blendPhysiqueIdentity(a,b,t);
  assert.deepEqual(Array.from(id),values(a,b,t));
  assert(validatePhysique(s,{...state,identity:id}));
  const v=evalID(id);assert(v.every(Number.isFinite));
  const rms=z=>Math.sqrt(v.reduce((sum,x,j)=>sum+(x-z[j])**2,0)/v.length);
  minRMS=Math.min(minRMS,rms(va),rms(vb));assert(minRMS>0);
  if(a.localShape||b.localShape)assert.deepEqual(Array.from(id.localShape),Array.from({length:LOCAL_COUNT},(_,i)=>Math.fround((a.localShape?.[i]||0)*(1-t)+(b.localShape?.[i]||0)*t)));
 }
 assert.deepEqual(params(a),aBefore);assert.deepEqual(params(b),bBefore);
 console.log('Preview endpoints and five safe intermediate GNM solves ·',aBefore.stylised?'local':'normal','to',bBefore.stylised?'local':'normal','· nearest endpoint vertex RMS',minRMS.toFixed(5),'m');
}
assert.deepEqual(state.translation,roots);assert.deepEqual(state.rotations,rots);assert.deepEqual(state.expression,expression);
assert.throws(()=>blendPhysiqueIdentity(original,fitted,-.01));assert.throws(()=>blendPhysiqueIdentity(original,fitted,NaN));
const blend=blendPhysiqueIdentity(originalLocal,fitted,.5);state.identity.set(blend);setStylised(state.identity,isStylised(blend));setLocalShape(state.identity,blend.localShape);
const saved=serialize(state),reopened=newState(s);deserialize(reopened,saved);assert.equal(serialize(reopened),saved);
const topology=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(topology.quads,Uint16Array),uvs:decode(topology.uvs,Float32Array),uvFaces:decode(topology.uvFaces,Uint32Array)};
const posed=evalID(state.identity),nom=canonicalPhysiqueNOM(s,state,top,true),v=new DataView(nom.buffer,nom.byteOffset,nom.byteLength),ja=Number(v.getBigUint64(24,true)),jl=Number(v.getBigUint64(32,true)),ba=Number(v.getBigUint64(40,true)),m=JSON.parse(new TextDecoder().decode(nom.subarray(ja,ja+jl))).meshes[0];
assert.equal(m.count_vertex,37105);assert.equal(m.count_face,37000);assert.deepEqual(m.layers.map(x=>x.name),['PHYSIQUE','BODY POSE']);
for(let i=0;i<posed.length;i++)assert.equal(v.getFloat32(ba+m.vertices.offset+i*4,true),posed[i]);
console.log('PASS: exact project roundtrip and all 37,105 vertices of partially blended native NOM; pose/root/expression untouched.');
