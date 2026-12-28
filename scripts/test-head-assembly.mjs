import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {parseHeadPack,headMap,headSeam} from '../Studio/head-transfer.js';
import {splitCanonical,subsetBody,posedAttachment,defaultHeadSettings,mappedBinding,seamError,unifiedVertices,originalHeadVertices} from '../Studio/head-assembly.js';
import {ownNOM} from '../Studio/own-export.js';
import {canonicalMesh} from '../Studio/posed-glb.js';
import {assemblyNOM} from '../Studio/assembly-nom.js';
import {decode,extendModel} from '../Studio/model.js';
import {newState,applyPreset} from '../Studio/pose.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),state=newState(s);
const d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)};
const pack=await parseHeadPack(fs.readFileSync(process.env.POSEL_HEAD_PACK_FIXTURE||'/tmp/head-pack.poseheadmesh','utf8')),split=splitCanonical(top),binding=mappedBinding(s);
assert.equal(split.kept.length,19394);assert.equal(split.faceOffsets.length-1,19338);assert.equal(headSeam.length,110);
const mkKey=f=>[0,1,2,3].map(k=>[0,1,2,3].map(j=>f[(j+k)%4]).join(',')).sort()[0];
const headKeys=new Set();for(let i=0;i<pack.quads.length;i+=4)headKeys.add(mkKey(Array.from(pack.quads.subarray(i,i+4),j=>headMap[j])));
let hit=0;for(let i=0;i<top.quads.length;i+=4)if(headKeys.has(mkKey([...top.quads.subarray(i,i+4)])))hit++;assert.equal(hit,17662);
const settings={...defaultHeadSettings(),scale:1.1,offset:[.012,0,-.005]},evalPose=()=>s.evaluate(state.identity,state.expression,state.rotations,state.translation);
state.identity[10]=.8;evalPose();let neutral=posedAttachment(pack,s,settings,binding),bodyNeutral=subsetBody(s.vOut,split),fullNeutral=s.vOut.slice();assert(seamError(neutral.posedNeutral,s.vOut)<2e-7);
applyPreset(s,state.rotations,'wave');state.translation.set([.1,.02,-.08]);evalPose();const current=posedAttachment(pack,s,settings,binding),bodyPosed=subsetBody(s.vOut,split),fullPosed=s.vOut.slice();assert(seamError(current.posedExpression,s.vOut)<2e-7);assert(current.posedExpression.some((v,i)=>v!==current.posedNeutral[i]));
const bytes=assemblyNOM([{mesh:{...split,positions:bodyNeutral},vertices:bodyPosed,layers:[{name:'BODY POSE',from:bodyNeutral,to:bodyPosed}]},{mesh:{...current.mesh,positions:neutral.posedNeutral},vertices:current.posedExpression,layers:[{name:'BODY POSE',from:neutral.posedNeutral,to:current.posedNeutral},{name:'EXPRESSION',from:current.posedNeutral,to:current.posedExpression}]}]);
const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ja=Number(v.getBigUint64(24,true)),jl=Number(v.getBigUint64(32,true)),ba=Number(v.getBigUint64(40,true));
const p=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl)));assert.equal(p.meshes.length,2);assert.deepEqual(p.scene.map(x=>x.mesh),[0,1]);assert.deepEqual(p.meshes.map(m=>m.count_vertex),[19394,17821]);assert.deepEqual(p.meshes.map(m=>m.count_face),[19338,17662]);assert.deepEqual(p.meshes[1].layers.map(x=>x.name),['BODY POSE','EXPRESSION']);
const f=(desc,i)=>v.getFloat32(ba+desc.offset+i*4,true);
let err=0;for(const [j,base,target] of [[0,bodyNeutral,bodyPosed],[1,neutral.posedNeutral,current.posedExpression]]){const m=p.meshes[j];for(let i=0;i<target.length;i++){const x=f(m.vertices,i);assert.equal(x,target[i]);let z=x;for(const l of m.layers)z-=f(l.offsets,i);err=Math.max(err,Math.abs(z-base[i]));}}
assert(err<4e-7);console.log('Actual verified head/body face mapping:',hit,'quad faces, seam at neutral and posed, independent BODY POSE + EXPRESSION offsets; recovery max error',err);
if(process.env.POSEL_ASSEMBLY_FIXTURE){let f=process.env.POSEL_ASSEMBLY_FIXTURE;fs.writeFileSync(f,bytes);for(const [n,a] of [['body.base',bodyNeutral],['body.posed',bodyPosed],['head.base',neutral.posedNeutral],['head.pose',current.posedNeutral],['head.expression',current.posedExpression]])fs.writeFileSync(f+'.'+n,Buffer.from(a.buffer));}

const base=unifiedVertices(fullNeutral,neutral.posedNeutral),pose=unifiedVertices(fullPosed,current.posedNeutral),final=unifiedVertices(fullPosed,current.posedExpression);
const unified=ownNOM({...canonicalMesh(top),positions:base},final,{sculptLayers:[{name:'BODY POSE',from:base,to:pose},{name:'EXPRESSION',from:pose,to:final}]});
const uv=new DataView(unified.buffer),uj=Number(uv.getBigUint64(24,true)),ul=Number(uv.getBigUint64(32,true)),ub=Number(uv.getBigUint64(40,true)),um=JSON.parse(new TextDecoder().decode(unified.subarray(uj,uj+ul))).meshes[0];
assert.equal(um.count_vertex,37105);assert.equal(um.count_face,37000);assert.equal(um.count_uv,38655);assert.deepEqual(um.layers.map(l=>l.name),['BODY POSE','EXPRESSION']);
for(let i=0;i<top.quads.length;i++){assert.equal(uv.getInt32(ub+um.faces.offset+i*4,true),top.quads[i]);assert.equal(uv.getInt32(ub+um.faces_uv.offset+i*4,true),top.uvFaces[i])}
for(let i=0;i<top.uvs.length;i++)assert.equal(uv.getFloat32(ub+um.uvs.offset+i*4,true),Math.fround(i%2?1-top.uvs[i]:top.uvs[i]));
for(let i=0;i<final.length;i++){const x=uv.getFloat32(ub+um.vertices.offset+i*4,true),e=uv.getFloat32(ub+um.layers[1].offsets.offset+i*4,true),p=uv.getFloat32(ub+um.layers[0].offsets.offset+i*4,true);assert.equal(x,final[i]);assert(Math.abs(x-e-p-base[i])<2e-7);assert(Math.abs(x-e-pose[i])<2e-7)}
if(process.env.POSEL_ASSEMBLY_FIXTURE){const f=process.env.POSEL_ASSEMBLY_FIXTURE+'.unified';fs.writeFileSync(f,unified);for(const [n,a] of [['base',base],['pose',pose],['expression',final]])fs.writeFileSync(f+'.'+n,Buffer.from(a.buffer));}
console.log('Unified GNM: 37,105 original vertices / 37,000 original quads / 38,655 exact original UVs and both native layer endpoints.');

const original=s.evaluate(new Float32Array(96),state.expression,new Float32Array(192),new Float32Array(3)).slice();
assert.deepEqual(unifiedVertices(original,originalHeadVertices(original)),original);
const three=ownNOM({...canonicalMesh(top),positions:original},final,{sculptLayers:[{name:'PHYSIQUE',from:original,to:base},{name:'BODY POSE',from:base,to:pose},{name:'EXPRESSION',from:pose,to:final}]});
if(process.env.POSEL_ASSEMBLY_FIXTURE){const f=process.env.POSEL_ASSEMBLY_FIXTURE+'.three';fs.writeFileSync(f,three);for(const [n,a] of [['base',original],['shape',base],['pose',pose],['expression',final]])fs.writeFileSync(f+'.'+n,Buffer.from(a.buffer))}
console.log('Unified canonical GNM three independent native layers, directly verified original head map.');

// P59: verified attached face detail uses the existing 43 Body expression
// modes, projected exactly by canonical correspondence and faded at the seam.
import {attachedFaceZones,attachedFaceDelta} from '../Studio/attached-face.js';
import {expressionPresets} from '../Studio/expression-presets.js';
import {zonePoint,zoneValue,applyZone} from '../Studio/face-zones.js';
import {seamFade} from '../Studio/head-transfer.js';
import {validateHeadSettings} from '../Studio/head-assembly.js';
const zones=attachedFaceZones(s,pack),presets=expressionPresets(zones,s.numExpression);
assert.equal(zones.length,11);assert(presets.length>=20);
for(const p of presets)attachedFaceDelta(s,p.values);
const brow=zones.find(z=>z.key==='right-brow'),face=applyZone(brow,new Float32Array(43),.65),rawDetail=attachedFaceDelta(s,face);
assert(Math.abs(zoneValue(brow,face)-.65)<.001);
assert(rawDetail.some(v=>Math.abs(v)>.001));assert(headSeam.every(i=>[0,1,2].every(k=>rawDetail[i*3+k]===0)));
s.evaluate(state.identity,new Float32Array(43),new Float32Array(state.rotations.length),new Float32Array(3));const zeroBind=s.vBind.slice();
s.evaluate(state.identity,face,new Float32Array(state.rotations.length),new Float32Array(3));const expressionBind=s.vBind.slice();
let mappedError=0;for(let i=0;i<headMap.length;i++)for(let k=0;k<3;k++){const j=headMap[i]*3+k;mappedError=Math.max(mappedError,Math.abs(rawDetail[i*3+k]-(expressionBind[j]-zeroBind[j])*seamFade[i]/255))}
assert(mappedError<1e-6);
s.evaluate(state.identity,state.expression,state.rotations,state.translation);
const detailSettings=validateHeadSettings({...settings,face:Array.from(face),splitFit:true}),detailed=posedAttachment(pack,s,detailSettings,binding),bodyUnchanged=s.vOut.slice();
assert.deepEqual(detailed.posedPhoto,current.posedExpression);
assert.deepEqual(detailed.posedNeutral,current.posedNeutral);assert(seamError(detailed.posedExpression,bodyUnchanged)<2e-7);
assert(detailed.posedExpression.some((v,i)=>Math.abs(v-detailed.posedPhoto[i])>.001));
const noPhoto=posedAttachment(pack,s,{...detailSettings,expression:0},binding);
assert.deepEqual(noPhoto.posedPhoto,noPhoto.posedNeutral);
let additiveError=0;for(let i=0;i<detailed.posedExpression.length;i++)additiveError=Math.max(additiveError,Math.abs((detailed.posedExpression[i]-detailed.posedPhoto[i])-(noPhoto.posedExpression[i]-noPhoto.posedPhoto[i])));
assert(additiveError<1e-6);
assert.throws(()=>validateHeadSettings({...settings,face:[0]}));
assert.throws(()=>validateHeadSettings({...settings,face:new Array(43).fill(3.01)}));
assert.throws(()=>validateHeadSettings({...settings,custom:true,splitFit:true}));
assert.deepEqual(validateHeadSettings(JSON.parse(JSON.stringify(detailSettings))),detailSettings);
const fullDetail=unifiedVertices(fullPosed,detailed.posedExpression);
const five=ownNOM({...canonicalMesh(top),positions:original},fullDetail,{sculptLayers:[{name:'PHYSIQUE',from:original,to:fullNeutral},{name:'HEAD FIT',from:fullNeutral,to:base},{name:'BODY POSE',from:base,to:pose},{name:'EXPRESSION',from:pose,to:final},{name:'FACE DETAIL',from:final,to:fullDetail}]});
const fview=new DataView(five.buffer),fj=Number(fview.getBigUint64(24,true)),fl=Number(fview.getBigUint64(32,true)),fb=Number(fview.getBigUint64(40,true)),fm=JSON.parse(new TextDecoder().decode(five.subarray(fj,fj+fl))).meshes[0];
assert.deepEqual(fm.layers.map(l=>l.name),['PHYSIQUE','HEAD FIT','BODY POSE','EXPRESSION','FACE DETAIL']);
const fends=[original,fullNeutral,base,pose,final,fullDetail];let fiveError=0;
for(let i=0;i<fullDetail.length;i++){let x=fview.getFloat32(fb+fm.vertices.offset+i*4,true);assert.equal(x,fullDetail[i]);for(let j=4;j>=0;j--){const v=fview.getFloat32(fb+fm.layers[j].offsets.offset+i*4,true);assert.equal(v,Math.fround(fends[j+1][i]-fends[j][i]));x-=v;fiveError=Math.max(fiveError,Math.abs(x-fends[j][i]))}}
assert(fiveError<2e-7);
console.log('P59 genuine attached face detail:',zones.length,'zones',presets.length,'presets; exact mapped GNM delta error',mappedError,'photo/detail additive error',additiveError,'five native endpoints error',fiveError);
if(process.env.POSEL_ATTACHED_FACE_FIXTURE){
 const previewState=newState(s);applyPreset(s,previewState.rotations,'wave');s.evaluate(previewState.identity,previewState.expression,previewState.rotations,previewState.translation);
 const ph=posedAttachment(pack,s,defaultHeadSettings()),v=ph.posedExpression,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i++){const k=i%3;lo[k]=Math.min(lo[k],v[i]);hi[k]=Math.max(hi[k],v[i])}
 fs.writeFileSync(process.env.POSEL_ATTACHED_FACE_FIXTURE,JSON.stringify({center:lo.map((x,i)=>(x+hi[i])/2),size:lo.map((x,i)=>hi[i]-x),anchors:Object.fromEntries(zones.map(z=>[z.key,zonePoint(z,v)]))}));
}
