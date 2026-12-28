import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';import {extendModel,decode} from '../Studio/model.js';import {newState,applyPreset,serialize} from '../Studio/pose.js';import {parseOwnNOM} from '../Studio/own-mesh.js';import {makeAlignment,alignmentMatrix,transformVertices,exportPoseVertices,OWN_K} from '../Studio/own-rig.js';import {configureFit,validFit} from '../Studio/own-fit.js';import {serializeOwnProject,deserializeOwnProject} from '../Studio/own-project.js';import {indexedCompatibility,estimateIndexedFit,indexedBinding,neutralArtistNOM,indexedArtistSampleNOM,artistLayerNOM,artistSampleTransform,indexedArtistAssemblyNOM} from '../Studio/indexed-artist.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e)),state=newState(s),d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)};
const neutral=s.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
applyPreset(s,state.rotations,'wave');const current=s.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
const neutralMesh=parseOwnNOM(neutralArtistNOM(s,state,top));assert.deepEqual(neutralMesh.positions,neutral);assert.deepEqual(s.vOut,current);assert(indexedCompatibility(neutralMesh,top));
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

import {parseHeadPack} from '../Studio/head-transfer.js';import {defaultHeadSettings,posedIndexedAttachment,mappedIndexedHeadBinding,seamError,unifiedVertices,validateHeadSettings} from '../Studio/head-assembly.js';import {skinOwn} from '../Studio/own-rig.js';

const pack=await parseHeadPack(fs.readFileSync(process.env.POSEL_HEAD_PACK_FIXTURE||'/tmp/artist-head-pack.poseheadmesh','utf8')),settings=validateHeadSettings({...defaultHeadSettings(),custom:true,indexed:true,scale:1.08,offset:[.012,0,-.004]});
let h=posedIndexedAttachment(pack,s,settings,own),body=skinOwn(own.rest,own.binding,s);
assert(seamError(h.posedNeutral,body)<2e-7);assert(seamError(h.posedExpression,body)<2e-7);
applyPreset(s,state.rotations,'wave');state.rotations[s.jointMap.head*3+1]=.35;state.translation.set([.03,.04,.02]);s.evaluate(state.identity,state.expression,state.rotations,state.translation);
h=posedIndexedAttachment(pack,s,settings,own);body=skinOwn(own.rest,own.binding,s);assert(seamError(h.posedNeutral,body)<2e-7&&seamError(h.posedExpression,body)<2e-7);assert(h.posedExpression.some((v,i)=>Math.abs(v-h.posedNeutral[i])>.0001));
const matrix=alignmentMatrix(own.alignment).invert(),base=transformVertices(unifiedVertices(own.rest,h.neutral),matrix),pose=transformVertices(unifiedVertices(body,h.posedNeutral),matrix),expression=transformVertices(unifiedVertices(body,h.posedExpression),matrix),original=transformVertices(neutral,matrix);
const bytes=indexedArtistAssemblyNOM(own,s,state,top,pack,settings,true,true),dv=new DataView(bytes.buffer),ja=Number(dv.getBigUint64(24,true)),jl=Number(dv.getBigUint64(32,true)),ba=Number(dv.getBigUint64(40,true)),m=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl))).meshes[0];assert.deepEqual([m.count_vertex,m.count_face,m.count_uv],[37105,37000,38655]);assert.deepEqual(m.layers.map(x=>x.name),['PHYSIQUE','BODY POSE','EXPRESSION']);
for(let i=0;i<top.quads.length;i++){assert.equal(dv.getInt32(ba+m.faces.offset+i*4,true),top.quads[i]);assert.equal(dv.getInt32(ba+m.faces_uv.offset+i*4,true),top.uvFaces[i])}
let max=0;for(let i=0;i<expression.length;i++){let p=dv.getFloat32(ba+m.vertices.offset+i*4,true);assert.equal(p,expression[i]);p-=dv.getFloat32(ba+m.layers[2].offsets.offset+i*4,true);assert(Math.abs(p-pose[i])<2e-7);p-=dv.getFloat32(ba+m.layers[1].offsets.offset+i*4,true);assert(Math.abs(p-base[i])<2e-7);p-=dv.getFloat32(ba+m.layers[0].offsets.offset+i*4,true);max=Math.max(max,Math.abs(p-original[i]))}assert(max<2e-7);
if(process.env.POSEL_INDEXED_HEAD_NATIVE){const f=process.env.POSEL_INDEXED_HEAD_NATIVE;fs.writeFileSync(f,bytes);for(const [k,a] of [['base',original],['shape',base],['pose',pose],['expression',expression]])fs.writeFileSync(f+'.'+k,Buffer.from(a.buffer))}
console.log('Indexed artist assembly: exact seam at bind/pose, actual expression, unified source UV/topology, all native layer endpoints max error',max);

// P35: the committed artist palette remains independently editable even with
// the fitted head. The same native source coordinates/UVs are retained, and
// HEAD FIT adds the exact existing neck-faded replacement on top of the mix.
const mixBase=neutral.slice(),mixMid=Float32Array.from(neutral,(x,i)=>x+(sample.positions[i]-x)*.4);
own.artistMix={base:mixBase,mid:mixMid,a:40,b:60};
const beforeComponents=s.vOut.slice(),componentBytes=indexedArtistAssemblyNOM(own,s,state,top,pack,settings,true,false,true);
assert.deepEqual(s.vOut,beforeComponents);
const cview=new DataView(componentBytes.buffer),cja=Number(cview.getBigUint64(24,true)),cjl=Number(cview.getBigUint64(32,true)),cba=Number(cview.getBigUint64(40,true)),cm=JSON.parse(new TextDecoder().decode(componentBytes.subarray(cja,cja+cjl))).meshes[0];
assert.deepEqual([cm.count_vertex,cm.count_face,cm.count_uv],[37105,37000,38655]);
assert.deepEqual(cm.layers.map(x=>x.name),['ARTIST A 40%','ARTIST B 60%','HEAD FIT','BODY POSE','EXPRESSION']);
const endpoints=[mixBase,mixMid,sample.positions,base,pose,expression];
let componentError=0;for(let i=0;i<expression.length;i++){let p=cview.getFloat32(cba+cm.vertices.offset+i*4,true);assert.equal(p,expression[i]);for(let l=cm.layers.length-1;l>=0;l--){const off=cview.getFloat32(cba+cm.layers[l].offsets.offset+i*4,true);assert.equal(off,Math.fround(endpoints[l+1][i]-endpoints[l][i]));p-=off;componentError=Math.max(componentError,Math.abs(p-endpoints[l][i]));}}
assert(componentError<3e-7);
assert.throws(()=>indexedArtistAssemblyNOM(own,s,state,top,pack,settings,true,true,true),/not both/);
assert.throws(()=>indexedArtistAssemblyNOM(own,s,state,top,pack,settings,false,false,true),/Enable BODY POSE/);
for(let i=0;i<top.quads.length;i++){assert.equal(cview.getInt32(cba+cm.faces.offset+i*4,true),top.quads[i]);assert.equal(cview.getInt32(cba+cm.faces_uv.offset+i*4,true),top.uvFaces[i])}
if(process.env.POSEL_ARTIST_HEAD_NATIVE){const f=process.env.POSEL_ARTIST_HEAD_NATIVE;fs.writeFileSync(f,componentBytes);for(const [k,a] of [['base',mixBase],['mid',mixMid],['sculpt',sample.positions],['shape',base],['pose',pose],['expression',expression]])fs.writeFileSync(f+'.'+k,Buffer.from(a.buffer))}
console.log('P35 artist components + HEAD FIT / BODY POSE / EXPRESSION: exact five native layers, shared UVs, telescoped endpoint max error',componentError);

// P59 explicit independent HEAD FIT and manual Face Detail, on exact
// indexed artist source positions and on the existing two-palette endpoint.
import {attachedFaceZones} from '../Studio/attached-face.js';
import {expressionPresets} from '../Studio/expression-presets.js';
const face=expressionPresets(attachedFaceZones(s,pack),s.numExpression).find(p=>p.key==='happy').values;
const detailSettings=validateHeadSettings({...settings,splitFit:true,face:Array.from(face)});
const userHead=posedIndexedAttachment(pack,s,detailSettings,own),detail=transformVertices(unifiedVertices(body,userHead.posedExpression),matrix);
assert(seamError(userHead.posedExpression,body)<2e-7);assert.deepEqual(userHead.posedPhoto,h.posedExpression);
let splitError=0;
for(const components of [false,true]){
 const bytes=indexedArtistAssemblyNOM(own,s,state,top,pack,detailSettings,true,!components,components),dv=new DataView(bytes.buffer),j=Number(dv.getBigUint64(24,true)),l=Number(dv.getBigUint64(32,true)),b=Number(dv.getBigUint64(40,true)),m=JSON.parse(new TextDecoder().decode(bytes.subarray(j,j+l))).meshes[0];
 const names=components?['ARTIST A 40%','ARTIST B 60%','HEAD FIT','BODY POSE','EXPRESSION','FACE DETAIL']:['PHYSIQUE','HEAD FIT','BODY POSE','EXPRESSION','FACE DETAIL'];
 assert.deepEqual(m.layers.map(x=>x.name),names);assert.deepEqual([m.count_vertex,m.count_face,m.count_uv],[37105,37000,38655]);
 const ends=components?[mixBase,mixMid,sample.positions,base,pose,expression,detail]:[original,sample.positions,base,pose,expression,detail];
 for(let i=0;i<detail.length;i++){let x=dv.getFloat32(b+m.vertices.offset+i*4,true);assert.equal(x,detail[i]);for(let k=m.layers.length-1;k>=0;k--){const d=dv.getFloat32(b+m.layers[k].offsets.offset+i*4,true);assert.equal(d,Math.fround(ends[k+1][i]-ends[k][i]));x-=d;splitError=Math.max(splitError,Math.abs(x-ends[k][i]))}}
}
assert(splitError<3e-7);
console.log('P59 indexed artist PHYSIQUE or A/B + independent HEAD FIT / BODY POSE / EXPRESSION / FACE DETAIL: exact endpoints error',splitError);
