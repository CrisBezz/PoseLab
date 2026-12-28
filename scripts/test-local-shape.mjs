import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {extendModel,decode} from '../Studio/model.js';import {newState,applyPreset,serialize,deserialize} from '../Studio/pose.js';
import {measureValue,setMeasurement,validatePhysique,physiqueJSON,parsePhysique} from '../Studio/physique.js';
import {setStylised,measurementBounds} from '../Studio/shape-mode.js';import {buildBodyZones,bodyZoneApply} from '../Studio/body-zones.js';import {setLocalShape,hasLocalShape,copyLocalShape,LOCAL_COUNT,installLocalShape} from '../Studio/local-shape.js';
import {moveGroundedTarget,seatFeetOnGround,soleHeights} from '../Studio/freepose.js';import {Vector3} from '../Studio/vendor/three.module.js';import {vectorAt} from '../Studio/pose.js';
import {canonicalPhysiqueNOM} from '../Studio/physique-export.js';globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),st=newState(s);
const startFields=performance.now();installLocalShape(s);const fieldMS=performance.now()-startFields;const model=buildBodyZones(s),metrics=s.raw.physique.measurements,neutral=s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice(),base=s.vBind.slice();
function edgeQuality(vertices){
 let lo=1e9,hi=0,flips=0,triangles=0;const t=s.visibleTriangles;
 for(let i=0;i<t.length;i+=3){
  const [a,b,c]=t.subarray(i,i+3);let x=[],y=[],X=[],Y=[];
  for(let k=0;k<3;k++){x.push(base[3*b+k]-base[3*a+k]);y.push(base[3*c+k]-base[3*a+k]);X.push(vertices[3*b+k]-vertices[3*a+k]);Y.push(vertices[3*c+k]-vertices[3*a+k])}
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],n=cross(x,y),N=cross(X,Y);if(Math.hypot(...n)>1e-8){triangles++;if(n.reduce((s,v,i)=>s+v*N[i],0)<0)flips++}
  for(const [u,v] of [[x,X],[y,Y]]){const l=Math.hypot(...u);if(l>.0001){const q=Math.hypot(...v)/l;lo=Math.min(lo,q);hi=Math.max(hi,q)}}
 }
 return {lo,hi,flips,triangles};
}
for(let i=0;i<metrics.length;i++){
 const m=metrics[i],id=setStylised(new Float32Array(96),true),t=measurementBounds(m,true,id)[1];assert(setMeasurement(m,id,t,metrics),m.label);assert(id.every(v=>v===0));assert(hasLocalShape(id));assert(Math.abs(measureValue(m,id)-t)<1e-6);
 st.identity.set(id);setStylised(st.identity,true);copyLocalShape(st.identity,id);assert(validatePhysique(s,st));const q=s.vBind.slice();let outside=0;for(let j=0;j<q.length;j+=3)if(m.label.startsWith('Chest')&&(base[j+1]<1.16||base[j+1]>1.40))outside=Math.max(outside,Math.hypot(q[j]-base[j],q[j+1]-base[j+1],q[j+2]-base[j+2]));assert.equal(outside,0);
 const quality=edgeQuality(q);assert.equal(quality.flips,0,m.label);assert(quality.lo>.42&&quality.hi<2.06);console.log(m.label,Math.round((t-m.base)*1000),'mm',quality,s.localShapeFields[i].indices.length);
 const negative=setStylised(new Float32Array(96),true);assert(setMeasurement(m,negative,measurementBounds(m,true,negative)[0],metrics));copyLocalShape(st.identity,negative);assert(validatePhysique(s,st),m.label+' negative');assert.equal(edgeQuality(s.vBind).flips,0,m.label+' shrink');

}
const id=setStylised(new Float32Array(96),true);for(const label of ['Chest projection','Hip width','Waist width','Thigh thickness','Jaw width']){const m=metrics.find(m=>m.label===label),t=measurementBounds(m,true,id)[label==='Waist width'?0:1],v=(t+measureValue(m,id))*.5;assert(setMeasurement(m,id,v,metrics))}
copyLocalShape(st.identity,id);assert(validatePhysique(s,st));console.log('Combined',edgeQuality(s.vBind));
applyPreset(s,st.rotations,'wave');st.translation.set([.08,0,-.02]);s.evaluate(st.identity,st.expression,st.rotations,st.translation);const posed=s.vOut.slice(),save=serialize(st),next=newState(s);assert.equal(JSON.parse(save).version,4);deserialize(next,save);assert.equal(serialize(next),save);s.evaluate(next.identity,next.expression,next.rotations,next.translation);assert.deepEqual(s.vOut,posed);
assert.equal(JSON.parse(physiqueJSON('Local',st.identity)).version,3);assert(parsePhysique(physiqueJSON('Local',st.identity)).localShape);
const old=newState(s);setStylised(old.identity,true);old.identity[14]=5;const oldBytes=serialize(old);assert.equal(JSON.parse(oldBytes).version,3);deserialize(next,oldBytes);assert.equal(serialize(next),oldBytes);assert(!hasLocalShape(next.identity));
const normal=newState(s);const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];function bench(w){const a=[];for(let i=0;i<30;i++){w.rotations[0]=i*.001;const t=performance.now();s.evaluate(w.identity,w.expression,w.rotations,w.translation);a.push(performance.now()-t)}return median(a)}
console.log('field initialization ms',fieldMS.toFixed(1),'normal pose median ms',bench(normal).toFixed(2),'local pose median ms',bench(st).toFixed(2));
deserialize(st,save);s.evaluate(st.identity,st.expression,st.rotations,st.translation);
const localRest=s.evaluate(st.identity,st.expression,new Float32Array(192),new Float32Array(3)).slice(),plainRest=s.evaluate(new Float32Array(96),st.expression,new Float32Array(192),new Float32Array(3)).slice();s.evaluate(st.identity,st.expression,st.rotations,st.translation);
const d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)},bytes=canonicalPhysiqueNOM(s,st,top,true),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ja=Number(v.getBigUint64(24,true)),jl=Number(v.getBigUint64(32,true)),m=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl))).meshes[0];assert.equal(m.count_vertex,37105);assert.equal(m.count_face,37000);assert.deepEqual(m.layers.map(l=>l.name),['PHYSIQUE','BODY POSE']);assert.deepEqual(s.vOut,posed);
const ba=Number(v.getBigUint64(40,true));let endpointError=0;for(let i=0;i<posed.length;i++){const final=v.getFloat32(ba+m.vertices.offset+i*4,true),shape=final-v.getFloat32(ba+m.layers[1].offsets.offset+i*4,true),plain=shape-v.getFloat32(ba+m.layers[0].offsets.offset+i*4,true);endpointError=Math.max(endpointError,Math.abs(final-posed[i]),Math.abs(shape-localRest[i]),Math.abs(plain-plainRest[i]))}assert(endpointError<2e-7);console.log('Native layer endpoint max error',endpointError);
const localSaved=Array.from(st.identity.localShape);applyPreset(s,st.rotations,'apose');st.translation.fill(0);st.translation[1]=.22;s.evaluate(st.identity,st.expression,st.rotations,st.translation);assert(seatFeetOnGround(s,st).accepted);const hip=vectorAt(s.worldT,s.jointMap.hips);assert(moveGroundedTarget(s,st,s.jointMap.hips,hip.clone().add(new Vector3(0,-.2,0))).accepted);assert(Math.min(...Object.values(soleHeights(s,st)))>=-.0015);assert.deepEqual(Array.from(st.identity.localShape),localSaved);console.log('Actual artist-local shape ground crouch and exact retained strengths PASS');
console.log('Local fields, exact zero distant chest vertices, real layered NOM and v4 project PASS.');
