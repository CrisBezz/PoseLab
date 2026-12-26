import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';import {extendModel,decode} from '../Studio/model.js';import {newState,applyPreset,serialize} from '../Studio/pose.js';import {parseOwnNOM} from '../Studio/own-mesh.js';import {makeAlignment,alignmentMatrix,transformVertices,exportPoseVertices,OWN_K} from '../Studio/own-rig.js';import {configureFit,validFit} from '../Studio/own-fit.js';import {serializeOwnProject,deserializeOwnProject} from '../Studio/own-project.js';import {indexedCompatibility,estimateIndexedFit,indexedBinding,neutralArtistNOM,indexedArtistSampleNOM,artistLayerNOM,artistSampleTransform} from '../Studio/indexed-artist.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e)),state=newState(s),d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)};
const neutral=s.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
applyPreset(s,state.rotations,'wave');const current=s.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
const base=parseOwnNOM(neutralArtistNOM(s,state,top));assert.deepEqual(base.positions,neutral);assert.deepEqual(s.vOut,current);assert(indexedCompatibility(base,top));
const sample=parseOwnNOM(indexedArtistSampleNOM(s,state,top),'artist.nom');assert.deepEqual(sample.positions,artistSampleTransform(neutral));assert(indexedCompatibility(sample,top));
const wrong={...sample,faceIndices:sample.faceIndices.slice()};[wrong.faceIndices[0],wrong.faceIndices[1]]=[wrong.faceIndices[1],wrong.faceIndices[0]];assert(!indexedCompatibility(wrong,top));
const wrongUV={...sample,uvs:sample.uvs.slice()};wrongUV.uvs[0]+=.01;assert(!indexedCompatibility(wrongUV,top));
state.rotations.fill(0);s.evaluate(state.identity,state.expression,state.rotations,state.translation);
const alignment=makeAlignment(sample.positions,s.vOut),rest=transformVertices(sample.positions,alignmentMatrix(alignment)),originalJoints=Float32Array.from(s.jBind);
const trueJoints=transformVertices(artistSampleTransform(originalJoints),alignmentMatrix(alignment)),dist=(a,b)=>Math.sqrt(a.reduce((sum,x,i)=>sum+(x-b[i])**2,0)/a.length*3);
const j0=dist(originalJoints,trueJoints),result=estimateIndexedFit(s,state,rest);assert.deepEqual(s.vOut,neutral);
configureFit(s,result.offsets);s.evaluate(state.identity,state.expression,state.rotations,state.translation);assert(validFit(s));const j1=dist(s.jBind,trueJoints);
console.log('Artist sample guide RMS mm',result.before*1000,result.after*1000,'joint RMS',j0*1000,j1*1000);
assert(result.after<result.before*.9&&j1<j0*.6);
const binding=indexedBinding(s,rest);for(let i=0;i<s.numVertices;i++){let sum=0;for(let k=0;k<5;k++){assert.equal(binding.joints[i*OWN_K+k],s.sparseJ[i*5+k]);assert(Math.abs(binding.weights[i*OWN_K+k]-s.sparseW[i*5+k])<2e-6);sum+=binding.weights[i*OWN_K+k]}assert(Math.abs(sum-1)<1e-6)}
const own={mesh:sample,alignment,rest,binding,bindPose:serialize(state),fitOffsets:result.offsets};assert.deepEqual(exportPoseVertices(own,s),sample.positions);
applyPreset(s,state.rotations,'wave');s.evaluate(state.identity,state.expression,state.rotations,state.translation);const posed=exportPoseVertices(own,s);assert(posed.some((x,i)=>Math.abs(x-sample.positions[i])>.02));
const bytes=artistLayerNOM(own,s,state,top,posed,true);
const alignedBase=transformVertices(neutral,alignmentMatrix(alignment).invert());
function verify(bytes,expectedPose,hasPose){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ja=Number(v.getBigUint64(24,true)),jl=Number(v.getBigUint64(32,true)),ba=Number(v.getBigUint64(40,true)),m=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl))).meshes[0];
 assert.deepEqual([m.count_vertex,m.count_face,m.count_uv],[37105,37000,38655]);assert.deepEqual(m.layers.map(x=>x.name),hasPose?['PHYSIQUE','BODY POSE']:['PHYSIQUE']);
 for(let i=0;i<top.quads.length;i++){assert.equal(v.getInt32(ba+m.faces.offset+i*4,true),top.quads[i]);assert.equal(v.getInt32(ba+m.faces_uv.offset+i*4,true),top.uvFaces[i])}
 let max=0;for(let i=0;i<expectedPose.length;i++){let p=v.getFloat32(ba+m.vertices.offset+i*4,true);assert.equal(p,expectedPose[i]);if(hasPose)p-=v.getFloat32(ba+m.layers[1].offsets.offset+i*4,true);assert(Math.abs(p-sample.positions[i])<2e-7);p-=v.getFloat32(ba+m.layers[0].offsets.offset+i*4,true);max=Math.max(max,Math.abs(p-alignedBase[i]))}assert(max<2e-7);return max
}
console.log('Artist NOM layer endpoints max error',verify(bytes,posed,true));verify(artistLayerNOM(own,s,state,top,posed,false),sample.positions,false);
const project=serializeOwnProject(own,state),loaded=deserializeOwnProject(project,s);assert.equal(serializeOwnProject(loaded.own,loaded.state),project);
configureFit(s,loaded.own.fitOffsets);s.evaluate(loaded.state.identity,loaded.state.expression,loaded.state.rotations,loaded.state.translation);assert.deepEqual(exportPoseVertices(loaded.own,s),posed);
assert.throws(()=>artistLayerNOM({...own,mesh:wrong},s,state,top,posed,true),/exact original/);
if(process.env.POSEL_ARTIST_NATIVE){const path=process.env.POSEL_ARTIST_NATIVE;fs.writeFileSync(path,bytes);for(const[n,a]of [['base',alignedBase],['shape',sample.positions],['pose',posed]])fs.writeFileSync(path+'.'+n,Buffer.from(a.buffer))}
console.log('Indexed artist sculpt: exact GNM topology/UVs and weights, fitted joints, posed and independent native layer export, project round trip.');
