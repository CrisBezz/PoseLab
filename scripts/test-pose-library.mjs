import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {Vector3} from '../Studio/vendor/three.module.js';
import {decode,extendModel} from '../Studio/model.js';
import {newState,applyPreset,quatAt,vectorAt,serialize} from '../Studio/pose.js';
import {makePose,poseJSON,parsePose,readPoseLibrary,savePoseLibrary,blendPose,applyHandPreset,MAX_POSES} from '../Studio/pose-library.js';
import {nomBytes} from '../Studio/export.js';import {parseOwnNOM,importOwnFile} from '../Studio/own-mesh.js';
import {buildGNMAtlas} from '../Studio/uv-atlas.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),a=newState(s);
const evalPose=st=>s.evaluate(st.identity,st.expression,st.rotations,st.translation);
a.identity[10]=1.1;a.expression[3]=.24;applyPreset(s,a.rotations,'wave');a.translation.set([.12,-.04,.2]);
const saved=makePose('Wave at café',a),file=poseJSON(saved);assert.deepEqual(parsePose(file),saved);assert(!file.includes('identity')&&!file.includes('expression'));
assert.throws(()=>parsePose(file.replace('GNM Body v4','Other rig')));assert.throws(()=>makePose('',a));assert.throws(()=>makePose('Broken',{rotations:[1],translation:[0,0,0]}));
const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};assert.deepEqual(readPoseLibrary(storage),[]);savePoseLibrary([saved],storage);assert.deepEqual(readPoseLibrary(storage),[saved]);assert.throws(()=>savePoseLibrary([saved,saved],storage));assert.throws(()=>savePoseLibrary(Array(MAX_POSES+1).fill(saved),storage));
const b=newState(s);b.identity[10]=-.5;b.identity[95]=.3;b.expression[3]=-.3;applyPreset(s,b.rotations,'stride');const start=makePose('Stride',b),id=b.identity.slice(),expr=b.expression.slice();
blendPose(b,start,saved,0);assert.deepEqual([...b.rotations],start.rotations);assert.deepEqual([...b.translation],start.translation);
blendPose(b,start,saved,.5);for(let j=0;j<64;j++){const q=quatAt(b.rotations,j),target=quatAt(start.rotations,j).slerp(quatAt(saved.rotations,j),.5);assert(q.angleTo(target)<5e-7)}
assert(b.translation.every((v,k)=>Math.abs(v-(saved.translation[k]+start.translation[k])*.5)<1e-7));assert.deepEqual(b.identity,id);assert.deepEqual(b.expression,expr);
blendPose(b,start,saved,1);assert.deepEqual([...b.rotations],saved.rotations);assert.deepEqual([...b.translation],saved.translation);
const turnA=makePose('Turn A',newState(s)),turnB=makePose('Turn B',newState(s));turnA.rotations[3]=170*Math.PI/180;turnB.rotations[3]=-170*Math.PI/180;blendPose(b,turnA,turnB,.5);assert(Math.abs(Math.abs(b.rotations[3])-Math.PI)<1e-6,'shortest quaternion arc across +180/-180');
console.log('Pose library: strict portable pose-only codec, persistent named records, exact 0/100 and shortest-arc interpolation, independent shape/expression.');
const h=newState(s);applyPreset(s,h.rotations,'wave');const old=h.rotations.slice();
applyHandPreset(s,h,'left','open');evalPose(h);const at=n=>vectorAt(s.worldT,s.jointMap[n]);const fingers=['index','middle','ring','pinky'],open=fingers.map(f=>at('left_hand_'+f+'_4').distanceTo(at('left_hand')));
applyHandPreset(s,h,'left','fist');evalPose(h);const curled=fingers.map(f=>at('left_hand_'+f+'_4').distanceTo(at('left_hand')));
console.log('Actual left hand open-to-fist tip distances',open,curled);
assert(curled.every((d,i)=>d<open[i]*.85));assert.deepEqual(h.rotations.slice(0,36*3),old.slice(0,36*3));assert.deepEqual(h.rotations.slice(56*3),old.slice(56*3));
applyHandPreset(s,h,'left','point');evalPose(h);assert(at('left_hand_index_4').distanceTo(at('left_hand'))>curled[0]*1.1);assert(at('left_hand_middle_4').distanceTo(at('left_hand'))<open[1]*.85);
const left=h.rotations.slice(36*3,56*3);applyHandPreset(s,h,'right','fist');assert.deepEqual(h.rotations.slice(36*3,56*3),left);assert.deepEqual(h.rotations.slice(11*3,12*3),old.slice(11*3,12*3));evalPose(h);assert(s.vOut.every(Number.isFinite));
console.log('Hand gestures actual GNM articulation: left/right isolation, wrist/body fixed, Fist/Point visible motion.');
const t=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(t.quads,Uint16Array),uvs:decode(t.uvs,Float32Array),uvFaces:decode(t.uvFaces,Uint32Array)};
const atlas=buildGNMAtlas(top,s.templateVertices);const zero=newState(s);zero.identity.set(a.identity);zero.expression.set(a.expression);const base=evalPose(zero).slice(),posed=evalPose(a).slice();
for(const layout of [top,atlas]){
 const legacy=nomBytes(posed,layout),native=nomBytes(posed,layout,{baseVertices:base}),dv=new DataView(native.buffer),jo=Number(dv.getBigUint64(24,true)),jl=Number(dv.getBigUint64(32,true)),bo=Number(dv.getBigUint64(40,true)),m=JSON.parse(new TextDecoder().decode(native.slice(jo,jo+jl))).meshes[0];
 const layer=m.layers[0];assert.equal(layer.name,'POSE');assert.equal(layer.factor,1);assert.equal(layer.offsets.count,37105);
 let max=0;
 for(let i=0;i<base.length;i++){const v=dv.getFloat32(bo+m.vertices.offset+4*i,true),d=dv.getFloat32(bo+layer.offsets.offset+4*i,true);assert.equal(v,posed[i]);max=Math.max(max,Math.abs(v-d-base[i]))}
 assert(max<2e-7,max);const loaded=parseOwnNOM(native);assert.deepEqual(loaded.positions,posed);assert.deepEqual([...loaded.faceIndices],[...top.quads]);assert.deepEqual([...loaded.uvIndices],[...layout.uvFaces]);
 assert.deepEqual(parseOwnNOM(legacy).positions,posed);console.log('NOM POSE layer',layout===top?'Original':'Atlas','max source error',max);
 if(layout===top&&process.env.POSEL_LAYER_FIXTURE){fs.writeFileSync(process.env.POSEL_LAYER_FIXTURE,native);fs.writeFileSync(process.env.POSEL_LAYER_FIXTURE+'.source',Buffer.from(base.buffer));}
 const selected=await importOwnFile({name:'Character.NOM',size:native.length,type:'application/octet-stream',arrayBuffer:async()=>native.buffer});assert.deepEqual(selected.positions,posed);
}
assert.throws(()=>nomBytes(base,top,{baseVertices:base}),/pose change/);await assert.rejects(()=>importOwnFile({name:'other.txt',size:5}),/Choose a static/);
console.log('P6 PASS: reusable pose files, live blend mathematics, hand gestures, canonical NOM layer and unrestricted NOM file validation.');
