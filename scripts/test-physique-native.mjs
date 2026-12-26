import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';import {extendModel,decode} from '../Studio/model.js';import {newState,applyPreset} from '../Studio/pose.js';import {canonicalPhysiqueNOM} from '../Studio/physique-export.js';import {buildGNMAtlas} from '../Studio/uv-atlas.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e)),state=newState(s),d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)};
state.identity.set(e.presets.find(p=>p.key==='athletic').identity);state.expression[2]=.23;applyPreset(s,state.rotations,'wave');state.translation.set([.07,.03,-.02]);
const original=s.evaluate(new Float32Array(96),state.expression,new Float32Array(192),new Float32Array(3)).slice(),shape=s.evaluate(state.identity,state.expression,new Float32Array(192),new Float32Array(3)).slice(),current=s.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
const bytes=canonicalPhysiqueNOM(s,state,top,true);assert.deepEqual(s.vOut,current);
const check=(bytes,base,fitted,hasPose,source=top)=>{
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ja=Number(v.getBigUint64(24,true)),jl=Number(v.getBigUint64(32,true)),ba=Number(v.getBigUint64(40,true)),m=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl))).meshes[0];
 assert.equal(m.count_vertex,37105);assert.equal(m.count_face,37000);assert.equal(m.count_uv,source.uvs.length/2);
 assert.deepEqual(m.layers.map(l=>l.name),hasPose?['PHYSIQUE','BODY POSE']:['PHYSIQUE']);
 for(let i=0;i<source.quads.length;i++){assert.equal(v.getInt32(ba+m.faces.offset+i*4,true),source.quads[i]);assert.equal(v.getInt32(ba+m.faces_uv.offset+i*4,true),source.uvFaces[i])}
 let error=0;
 for(let i=0;i<current.length;i++){
  let value=v.getFloat32(ba+m.vertices.offset+i*4,true);assert.equal(value,current[i]);
  if(hasPose){value-=v.getFloat32(ba+m.layers[1].offsets.offset+i*4,true);assert(Math.abs(value-fitted[i])<2e-7)}
  value-=v.getFloat32(ba+m.layers[0].offsets.offset+i*4,true);error=Math.max(error,Math.abs(value-base[i]));
 }assert(error<2e-7);return error;
};
const err=check(bytes,original,shape,true),atlas=buildGNMAtlas(top,s.templateVertices);check(canonicalPhysiqueNOM(s,state,atlas,true),original,shape,true,atlas);
const samePoseNeutral=s.evaluate(new Float32Array(96),state.expression,state.rotations,state.translation).slice();s.evaluate(state.identity,state.expression,state.rotations,state.translation);check(canonicalPhysiqueNOM(s,state,top,false),samePoseNeutral,current,false);assert.deepEqual(s.vOut,current);
if(process.env.POSEL_PHYSIQUE_NATIVE){const f=process.env.POSEL_PHYSIQUE_NATIVE;fs.writeFileSync(f,bytes);for(const [n,a] of [['base',original],['shape',shape],['pose',current]])fs.writeFileSync(f+'.'+n,Buffer.from(a.buffer))}
console.log('Native PHYSIQUE + BODY POSE: exact original geometry at zero, fitted neutral shape then posed; same-pose physique-only; source/atlas UVs; max error',err);
