import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {decode,extendModel} from '../Studio/model.js';
import {newState,applyPreset} from '../Studio/pose.js';
import {canonicalMesh,buildPosedGLB} from '../Studio/posed-glb.js';
import {parseOwnOBJ,parseOwnGLB} from '../Studio/own-mesh.js';
import {buildGNMAtlas} from '../Studio/uv-atlas.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),st=newState(s);st.identity[0]=.8;st.expression[0]=.2;applyPreset(s,st.rotations,'stride');const posed=s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice();
const topRaw=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(topRaw.quads,Uint16Array),uvs:decode(topRaw.uvs,Float32Array),uvFaces:decode(topRaw.uvFaces,Uint32Array)};
const header=bytes=>JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+new DataView(bytes.buffer).getUint32(12,true))));
function verify(m,v,out){
 const r=parseOwnGLB(out.bytes,m.name+'.glb'),j=header(out.bytes);
 assert.equal(r.triangleIndices.length/3,out.triangleCount);assert.equal(r.positions.length/3,out.vertexCount);assert.equal(r.completeUV,m.completeUV);
 assert.equal(j.meshes[0].primitives.length,new Set(m.faceGroups).size);
 // The parser returns primitives in original group order. Compare every
 // emitted triangle corner against source position and original indexed UV.
 let index=0;
 function compare(c){
  const q=r.faceIndices[index],p=m.faceIndices[c];
  for(let k=0;k<3;k++)assert.equal(r.positions[q*3+k],v[p*3+k]);
  if(m.completeUV){const u=r.uvIndices[index],src=m.uvIndices[c];assert.equal(r.uvs[2*u],m.uvs[2*src]);assert(Math.abs(r.uvs[2*u+1]-m.uvs[2*src+1])<1e-6)}
  index++;
 }
 for(let g=0;g<m.groups.length;g++)for(let f=0;f<m.faceOffsets.length-1;f++)if(m.faceGroups[f]===g){const a=m.faceOffsets[f],b=m.faceOffsets[f+1];[a,a+1,a+2].forEach(compare);if(b-a===4)[a,a+2,a+3].forEach(compare)}
 assert.equal(index,r.faceIndices.length);
 const dv=new DataView(out.bytes.buffer),binAt=28+dv.getUint32(12,true);
 for(const pr of j.meshes[0].primitives){
  const a=j.accessors[pr.attributes.NORMAL],view=j.bufferViews[a.bufferView];for(let k=0;k<a.count;k++){const p=binAt+view.byteOffset+k*12;assert(Math.abs(Math.hypot(dv.getFloat32(p,true),dv.getFloat32(p+4,true),dv.getFloat32(p+8,true))-1)<2e-6)}
 }
 return r;
}
for(const [label,data] of [['original',top],['atlas',buildGNMAtlas(top,s.templateVertices)]]){
 const mesh=canonicalMesh(data),out=buildPosedGLB(mesh,posed);verify(mesh,posed,out);assert.equal(out.triangleCount,74000);if(process.env.POSEL_GLB_FOLDER)fs.writeFileSync(process.env.POSEL_GLB_FOLDER+'/gnm-'+label+'.glb',out.bytes);
 console.log(label,out.vertexCount,out.triangleCount,out.bytes.length);
}
const m=parseOwnOBJ(gunzipSync(fs.readFileSync('Studio/assets/own-example.obj.gz')).toString(),'MakeHuman.obj');
const out=buildPosedGLB(m,m.positions);verify(m,m.positions,out);
if(process.env.POSEL_GLB_FOLDER)fs.writeFileSync(process.env.POSEL_GLB_FOLDER+'/own.glb',out.bytes);
const mixed=parseOwnOBJ('v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 1 1\nvt 0 1\ng a\nf 1/1 2/2 3/3\ng b\nf 1/2 3/4 4/1','groups.obj');
verify(mixed,mixed.positions,buildPosedGLB(mixed,mixed.positions));
const partial=parseOwnOBJ('v 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nf 1/1 2 3');assert.throws(()=>buildPosedGLB(partial,partial.positions),/partial UV/);
const bare=parseOwnOBJ('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3');verify(bare,bare.positions,buildPosedGLB(bare,bare.positions));
if(fs.existsSync('/tmp/poselab-dense.glb')){const dense=parseOwnGLB(fs.readFileSync('/tmp/poselab-dense.glb'));console.time('dense GLB export');const result=buildPosedGLB(dense,dense.positions);console.timeEnd('dense GLB export');verify(dense,dense.positions,result);console.log(result.vertexCount,result.triangleCount,result.bytes.length)}
console.log('P10.1: actual GNM original and atlas, MakeHuman, group/seam split, no UV and partial refusal, every triangle corner and finite unit normals verified.');
