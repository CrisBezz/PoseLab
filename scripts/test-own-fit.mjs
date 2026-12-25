import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {extendModel} from '../Studio/model.js';
import {newState,serialize,applyPreset,vectorAt,deserialize} from '../Studio/pose.js';
import {configureFit,fitNode,resetFitNode,validFit,fitGroup} from '../Studio/own-fit.js';
import {pairedJoint} from '../Studio/pose-symmetry.js';
import {parseOwnOBJ,parseOwnNOM} from '../Studio/own-mesh.js';
import {bindTransforms,exportPoseVertices,transferWeights,bounds} from '../Studio/own-rig.js';
import {serializeOwnProject,deserializeOwnProject} from '../Studio/own-project.js';
import {objBytes} from '../Studio/export.js';
import {ownNOM} from '../Studio/own-export.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra));
const state=newState(s);applyPreset(s,state.rotations,'tpose');
const evaluate=()=>s.evaluate(state.identity,state.expression,state.rotations,state.translation);
evaluate();const original=s.worldT.slice(),guide=s.vOut.slice(),j=s.jointMap.left_elbow,r=pairedJoint(s,j),center=vectorAt(s.worldT,s.jointMap.hips).x;
assert(j>0&&r>0);
const targets=[vectorAt(s.worldT,j).add(new T.Vector3(.045,.05,.025))];
fitNode(s,state,j,targets[0],true);evaluate();
assert(vectorAt(s.worldT,j).distanceTo(targets[0])<1e-8);
assert(vectorAt(s.worldT,r).distanceTo(new T.Vector3(2*center-targets[0].x,targets[0].y,targets[0].z))<1e-8);
for(let k=0;k<64;k++)if(k!==j&&k!==r)assert(vectorAt(s.worldT,k).distanceTo(vectorAt(original,k))<1e-8,'untouched joint '+k);
assert(s.vOut.some((v,i)=>Math.abs(v-guide[i])>.005),'transfer guide did not move');
const mirrorResult=s.worldT.slice(),side=vectorAt(s.worldT,r).add(new T.Vector3(0,0,.065));
fitNode(s,state,r,side,false);evaluate();assert(vectorAt(s.worldT,r).distanceTo(side)<1e-8);assert(vectorAt(s.worldT,j).distanceTo(vectorAt(mirrorResult,j))<1e-8);
console.log('Fitted bilateral elbow positions exactly; independent right depth adjustment 65 mm; unrelated joints held.');
const prior=s.fitOffsets.slice(),before=s.worldT.slice();assert.throws(()=>fitNode(s,state,j,vectorAt(s.worldT,s.jointParents[j]),false),/collapse|stretch/);assert.deepEqual(s.fitOffsets,prior);
evaluate();assert.deepEqual(s.worldT,before);
// P8.1: select wrist, transport all 20 distal joints as a rigid group.
// Use the already altered elbow fit and both non-neutral poses to verify
// the inverse-parent coordinate update is not a translation in rest space.
const hand=s.jointMap.left_hand,other=pairedJoint(s,hand),finger=s.jointMap.left_hand_index_2;
const handNodes=fitGroup(s,hand),otherNodes=fitGroup(s,other);
assert.equal(handNodes.length,21);assert.equal(otherNodes.length,21);
assert.deepEqual(fitGroup(s,finger),[finger]);assert.deepEqual(fitGroup(s,hand,false),[hand]);
const vAt=(a,k)=>vectorAt(a,k),same=(a,b)=>assert(a.distanceTo(b)<1e-8);
const displaced=(old,k,d)=>same(vAt(s.worldT,k),vAt(old,k).add(d));
let old=s.worldT.slice(),delta=new T.Vector3(.025,.018,.013);
fitNode(s,state,hand,vAt(old,hand).add(delta),true);evaluate();
const dOther=vAt(s.worldT,other).sub(vAt(old,other));
for(let k=0;k<64;k++)displaced(old,k,handNodes.includes(k)?delta:otherNodes.includes(k)?dOther:new T.Vector3());
same(vAt(s.worldT,other),new T.Vector3(2*center-vAt(s.worldT,hand).x,vAt(s.worldT,hand).y,vAt(s.worldT,hand).z));
old=s.worldT.slice();const fDelta=new T.Vector3(0,.002,.001);
fitNode(s,state,finger,vAt(old,finger).add(fDelta),false);evaluate();
for(let k=0;k<64;k++)displaced(old,k,k===finger?fDelta:new T.Vector3());
old=s.worldT.slice();delta=new T.Vector3(-.012,.009,.008);
fitNode(s,state,hand,vAt(old,hand).add(delta),false);evaluate();
for(let k=0;k<64;k++)displaced(old,k,handNodes.includes(k)?delta:new T.Vector3());
old=s.worldT.slice();delta=new T.Vector3(0,.002,0);
fitNode(s,state,hand,vAt(old,hand).add(delta),false,false);evaluate();
for(let k=0;k<64;k++)displaced(old,k,k===hand?delta:new T.Vector3());
old=s.worldT.slice();resetFitNode(s,state,hand,false);evaluate();
const resetDelta=vAt(s.worldT,hand).sub(vAt(old,hand));
same(vAt(s.worldT,hand),vAt(original,hand));
for(let k=0;k<64;k++)displaced(old,k,handNodes.includes(k)?resetDelta:new T.Vector3());
console.log('P8.1 hand fit PASS: both 21-node groups move rigidly, unilateral and finger-only changes, wrist-only toggle and group reset.');
// Keep the original elbow/skin transfer specimen independent of P8.1.
configureFit(s,prior);evaluate();assert.deepEqual(s.worldT,before);
// Make an actual stylised specimen from the genuine GNM guide, then bind the
// unchanged source topology to the fitted GNM. Its pivot positions are the
// custom fitted joints, not the old canonical joints.
const t=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),decode=(b,C)=>new C(Uint8Array.from(Buffer.from(b,'base64')).buffer),topo={quads:decode(t.quads,Uint16Array),uvs:decode(t.uvs,Float32Array),uvFaces:decode(t.uvFaces,Uint32Array)},mesh=parseOwnOBJ(new TextDecoder().decode(objBytes(s.vOut,topo)),'Stylised GNM test');
const rest=mesh.positions.slice(),height=bounds(rest).size[1],alignment={matrix:new T.Matrix4().toArray(),scale:1,height,settings:{up:'y',yaw:0,relativeScale:1,offset:[0,0,0]}};
const binding={...transferWeights({target:rest,reference:s.vOut,triangles:s.visibleTriangles,skinJ:s.sparseJ,skinW:s.sparseW,height,faces:mesh.faceIndices,offsets:mesh.faceOffsets}),...bindTransforms(s)};
assert(binding.report.coverage>.99);
const own={mesh,rest,alignment,binding,fitOffsets:s.fitOffsets.slice(),bindPose:serialize(state)};
assert.deepEqual(exportPoseVertices(own,s),mesh.positions);
const pivot=vectorAt(s.worldT,j);state.rotations[j*3]+=.4;evaluate();assert(vectorAt(s.worldT,j).distanceTo(pivot)<1e-8);
const posed=exportPoseVertices(own,s);assert(posed.some((v,i)=>Math.abs(v-mesh.positions[i])>.01));
const nom=parseOwnNOM(ownNOM(mesh,posed,{layer:true}));assert.deepEqual(nom.positions,posed);assert.deepEqual(nom.faceIndices,mesh.faceIndices);
const project=serializeOwnProject(own,state);assert.equal(JSON.parse(project).version,2);
configureFit(s,null);const loaded=deserializeOwnProject(project,s);assert.equal(serializeOwnProject(loaded.own,loaded.state),project);
configureFit(s,loaded.own.fitOffsets);s.evaluate(loaded.state.identity,loaded.state.expression,loaded.state.rotations,loaded.state.translation);assert.deepEqual(exportPoseVertices(loaded.own,s),posed);
const tampered=JSON.parse(project);tampered.fitOffsets[j*3]+=.03;assert.throws(()=>deserializeOwnProject(JSON.stringify(tampered),s),/fitted GNM|invalid/i);
deserialize(state,own.bindPose);evaluate();assert.deepEqual(exportPoseVertices(own,s),mesh.positions);
configureFit(s,null);evaluate();assert.deepEqual(s.worldT,original);assert.deepEqual(s.vOut,guide);
console.log('P8 fit PASS: real GNM rest pivots, guide warp, actual 100% target transfer, original topology/UV, v2 project and native layer, no canonical mutation.');
// Independent stylisation stress on the CC0 MakeHuman specimen: shorten the
// legs, elongate the torso and widen the shoulder/arm span. Source has
// different topology from GNM. Compare actual transfer alignment, not just
// whether a guide generated from itself can be bound.
import {makeAlignment,alignmentMatrix,transformVertices,fitDriverWrists} from '../Studio/own-rig.js';
const hm=parseOwnOBJ(gunzipSync(fs.readFileSync('Studio/assets/own-example.obj.gz')).toString(),'MakeHuman stylisation stress');
const fresh=newState(s);s.evaluate(fresh.identity,fresh.expression,fresh.rotations,fresh.translation);
const al=makeAlignment(hm.positions,s.vOut),aligned=transformVertices(hm.positions,alignmentMatrix(al));
// Neutral GNM geometry is used here so world targets equal rest offsets.
const j0=s.worldT.slice(),hipY=j0[s.jointMap.hips*3+1],min=bounds(s.vOut).lo[1],max=bounds(s.vOut).hi[1];
const compress=.72,hipNew=min+(hipY-min)*compress,upperScale=(max-hipNew)/(max-hipY);
const warp=(x,y,z)=>[x*(1+Math.max(0,Math.min(1,(y-hipY)/.3))*.23),y<hipY?min+(y-min)*compress:hipNew+(y-hipY)*upperScale,z];
const stylised=aligned.slice();
for(let i=0;i<stylised.length;i+=3)stylised.set(warp(...aligned.subarray(i,i+3)),i);
const quality=()=>transferWeights({target:stylised,reference:s.vOut,triangles:s.visibleTriangles,skinJ:s.sparseJ,skinW:s.sparseW,height:bounds(s.vOut).size[1],smooth:false}).report;
const unfitted=quality(),o=new Float64Array(j0.length);
for(let i=0;i<j0.length;i+=3){const t=warp(...j0.subarray(i,i+3));for(let k=0;k<3;k++)o[i+k]=t[k]-j0[i+k]}
configureFit(s,o);s.evaluate(fresh.identity,fresh.expression,fresh.rotations,fresh.translation);assert(validFit(s));
const fitted=quality();console.log('Independent stylised HM08 fit distance:',unfitted.coverage,'→',fitted.coverage,'mean metres:',unfitted.mean,'→',fitted.mean);
assert(fitted.mean<unfitted.mean,'fitted guide should be closer to distinct stylised target');
configureFit(s,null);
