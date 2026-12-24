import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3,Quaternion} from '../Studio/vendor/three.module.js';
import {decode,MODEL_SHA} from '../Studio/model.js';
import {newState,serialize,deserialize,applyPreset,solveIK,vectorAt,addWorldRotation} from '../Studio/pose.js';
import {objBytes,nomBytes} from '../Studio/export.js';
import {createHash} from 'node:crypto';
globalThis.window=globalThis;
await import('../Studio/vendor/gnm-body.js');
let bytes=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));assert.equal(createHash('sha256').update(bytes).digest('hex'),MODEL_SHA);
globalThis.GNM_BODY_DATA=JSON.parse(bytes.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
let s=new GNMBodyDemo.GNMBodySolver(GNM_BODY_DATA),st=newState(s),evalPose=()=>s.evaluate(st.identity,st.expression,st.rotations,st.translation);
const finite=a=>assert(a.every(Number.isFinite));
let v=evalPose().slice();assert.equal(v.length,37105*3);assert.deepEqual(v,s.templateVertices);finite(s.worldT);assert(s.worldT.some(x=>x!==0));assert.equal(s.numControlJoints,64);assert.equal(s.numDeformationJoints,88);assert.equal(s.sparseW.length,37105*5);for(let i=0;i<s.sparseW.length;i+=5)assert(Math.abs(s.sparseW.slice(i,i+5).reduce((a,b)=>a+b,0)-1)<1e-5);
for(let name of Object.keys(GNMBodyDemo.POSE_PRESETS)){applyPreset(s,st.rotations,name);finite(evalPose());finite(s.computeNormals());if(name!=='apose')assert(s.vOut.some((n,i)=>Math.abs(n-v[i])>.01));}
st.rotations.fill(0);st.identity[10]=1.5;evalPose();assert(s.vOut.some((n,i)=>Math.abs(n-v[i])>.001));st.identity.fill(0);
for(let n of ['left_hand','right_hand','left_foot','right_foot']){st.rotations.fill(0);evalPose();let j=s.jointMap[n],mid=s.jointParents[j],root=s.jointParents[mid],p=vectorAt(s.worldT,root),m=vectorAt(s.worldT,mid),e=vectorAt(s.worldT,j),l1=p.distanceTo(m),l2=m.distanceTo(e),target=p.clone().lerp(e,.8).add(new Vector3(0,0,.07)),err=solveIK(s,st,j,target);console.log(n,'IK residual metres',err);assert(err<.001);assert(Math.abs(vectorAt(s.worldT,root).distanceTo(vectorAt(s.worldT,mid))-l1)<1e-6);assert(Math.abs(vectorAt(s.worldT,mid).distanceTo(vectorAt(s.worldT,j))-l2)<1e-6);finite(s.vOut);}
st.rotations.fill(0);evalPose();let j=s.jointMap.left_arm;addWorldRotation(s,st.rotations,j,new Quaternion().setFromAxisAngle(new Vector3(0,0,1),.4));evalPose();assert(s.vOut.some((n,i)=>Math.abs(n-v[i])>.01));
let before=serialize(st),copy=newState(s);deserialize(copy,before);assert.equal(serialize(copy),before);assert.throws(()=>deserialize(copy,before.replace('PoseLab','other')));assert.equal(serialize(copy),before);
let data=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(data.quads,Uint16Array),uvs:decode(data.uvs,Float32Array),uvFaces:decode(data.uvFaces,Uint32Array)};assert.equal(top.quads.length,148000);assert.equal(top.uvFaces.length,148000);assert(top.quads.every(x=>x<37105));assert(top.uvFaces.every(x=>x<top.uvs.length/2));
let obj=new TextDecoder().decode(objBytes(s.vOut,top));assert.equal((obj.match(/^v /gm)||[]).length,37105);assert.equal((obj.match(/^f /gm)||[]).length,37000);
let nom=nomBytes(s.vOut,top),dv=new DataView(nom.buffer);assert.equal(dv.getUint32(12,true),7);assert.equal(Number(dv.getBigUint64(16,true)),nom.length);let len=Number(dv.getBigUint64(32,true)),bin=Number(dv.getBigUint64(40,true)),p=JSON.parse(new TextDecoder().decode(nom.slice(72,72+len))),m=p.meshes[0];assert.equal(m.count_vertex,37105);assert.equal(m.count_face,37000);assert.equal(m.count_uv,top.uvs.length/2);for(let i=0;i<s.vOut.length;i++)assert.equal(dv.getFloat32(bin+m.vertices.offset+i*4,true),s.vOut[i]);for(let i=0;i<top.quads.length;i++)assert.equal(dv.getInt32(bin+m.faces.offset+i*4,true),top.quads[i]);console.log('PASS: authentic model, presets, shape, 4 IK chains, FK, project, canonical OBJ/NOM bytes');
