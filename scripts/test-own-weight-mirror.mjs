import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';import {extendModel} from '../Studio/model.js';import {newState,applyPreset,serialize} from '../Studio/pose.js';import {parseOwnOBJ} from '../Studio/own-mesh.js';import {makeAlignment,alignmentMatrix,transformVertices,transferWeights,bindTransforms,exportPoseVertices,bounds,OWN_K} from '../Studio/own-rig.js';import {buildWeightMirror,mirrorDabGroups,MIN_MIRROR_COVERAGE} from '../Studio/own-weight-mirror.js';import {controlWeight,weightAdjacency,brushVertices,makeStroke,paintDab,finishStroke,applyWeightPatch} from '../Studio/own-weights.js';import {serializeOwnProject,deserializeOwnProject} from '../Studio/own-project.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))))),state=newState(s),ev=()=>s.evaluate(state.identity,state.expression,state.rotations,state.translation);
ev();const mesh=parseOwnOBJ(gunzipSync(fs.readFileSync('Studio/assets/own-example.obj.gz')).toString(),'HM'),alignment=makeAlignment(mesh.positions,s.vOut),rest=transformVertices(mesh.positions,alignmentMatrix(alignment)),binding={...transferWeights({target:rest,reference:s.vOut,triangles:s.visibleTriangles,skinJ:s.sparseJ,skinW:s.sparseW,height:bounds(rest).size[1],faces:mesh.faceIndices,offsets:mesh.faceOffsets}),...bindTransforms(s)};
const own={mesh,rest,alignment,binding,bindPose:serialize(state)},mirror=buildWeightMirror(rest),adj=weightAdjacency(mesh),map=s.rigCtrlIdx,c=s.jointMap.left_hand,other=s.jointMap.right_hand;
console.log('Actual independent MakeHuman symmetry',mirror.coverage,mirror.matched,mirror.central,'tol',mirror.tolerance);
assert(mirror.coverage>.85);assert(mirror.matched>10000);
for(let i=0;i<mirror.total;i++){let j=mirror.pairs[i];if(j>=0){assert.equal(mirror.pairs[j],i);if(j!==i)assert(Math.hypot(rest[j*3]+rest[i*3]-2*mirror.centre,rest[j*3+1]-rest[i*3+1],rest[j*3+2]-rest[i*3+2])<=mirror.tolerance)}}
let i=0;for(let k=0;k<mirror.total;k++)if(mirror.pairs[k]>=0&&mirror.pairs[k]!==k&&Math.hypot(rest[k*3]-.14,rest[k*3+1]-1.27)<Math.hypot(rest[i*3]-.14,rest[i*3+1]-1.27))i=k;
const j=mirror.pairs[i];assert(j>=0&&j!==i);
const initialJ=binding.joints.slice(),initialW=binding.weights.slice(),left=controlWeight(binding,map,i,c),right=controlWeight(binding,map,j,other);
const stroke=makeStroke();paintDab(binding,s,adj,[[i,1],[j,.5]],c,'add',.6,stroke,mirror,other);
assert.equal(stroke.size,2);assert(Math.abs(controlWeight(binding,map,i,c)-(left+(1-left)*.6))<1e-6);assert(Math.abs(controlWeight(binding,map,j,other)-(right+(1-right)*.6))<1e-6);
const patch=finishStroke(binding,stroke);applyWeightPatch(binding,patch,false);assert.deepEqual(binding.joints,initialJ);assert.deepEqual(binding.weights,initialW);applyWeightPatch(binding,patch,true);
assert.deepEqual(exportPoseVertices(own,s),mesh.positions);
applyPreset(s,state.rotations,'wave');ev();const prior=exportPoseVertices(own,s),oldJ=binding.joints.slice(),oldW=binding.weights.slice();
const verts=brushVertices(rest,adj,[i],rest.slice(i*3,i*3+3),.065),second=makeStroke();
paintDab(binding,s,adj,verts,c,'add',.8,second,mirror,other);const p=finishStroke(binding,second);assert(p.ids.length>5);
const posed=exportPoseVertices(own,s);assert(posed.some((v,k)=>Math.abs(v-prior[k])>.001));
applyWeightPatch(binding,p,false);assert.deepEqual(binding.joints,oldJ);assert.deepEqual(binding.weights,oldW);applyWeightPatch(binding,p,true);assert.deepEqual(exportPoseVertices(own,s),posed);
for(const mode of ['remove','smooth'])assert(paintDab(binding,s,adj,verts,c,mode,.6,makeStroke(),mirror,other)>0);
for(let k=0;k<binding.weights.length;k+=OWN_K)assert(Math.abs(binding.weights.subarray(k,k+OWN_K).reduce((a,b)=>a+b,0)-1)<1e-5);
const saved=serializeOwnProject(own,state),loaded=deserializeOwnProject(saved,s);assert.equal(serializeOwnProject(loaded.own,loaded.state),saved);
const centre=mirror.pairs.findIndex((x,k)=>x===k);if(centre>=0)assert.equal(mirrorDabGroups([[centre,.8]],c,other,mirror)[0].length,1);
// Low-confidence unmatched geometry is never mapped. Exact mutual pairs
// remain available, while an unrelated asymmetrical cloud is refused.
const asymmetric=buildWeightMirror(new Float32Array([-.5,0,0,-.4,.3,.1,.5,1,0,.2,1,.2]));assert(asymmetric.coverage<MIN_MIRROR_COVERAGE);
const unmatched=mirrorDabGroups([[0,1]],c,other,asymmetric);assert.equal(unmatched[0].length,1);
console.log('P9.3 mirror PASS: reciprocal bind-space pairs, overlap dedupe, actual two-bone normalized edits, posed output, exact history and project, asymmetry refusal.');
