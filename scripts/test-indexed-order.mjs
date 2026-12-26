import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {extendModel,decode} from '../Studio/model.js';import {newState} from '../Studio/pose.js';import {parseOwnNOM,validateOwnMesh} from '../Studio/own-mesh.js';import {buildGNMAtlas} from '../Studio/uv-atlas.js';import {ARTIST_INDEX_TAG,artistIndexOffsets} from '../Studio/artist-index-tag.js';import {ownNOM} from '../Studio/own-export.js';import {indexedCompatibility,indexedArtistSampleNOM,neutralArtistNOM} from '../Studio/indexed-artist.js';import {restoreIndexedOrder,indexedOrderCandidate,artistIndexCandidate} from '../Studio/indexed-order.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e)),state=newState(s),d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)};
const original=parseOwnNOM(indexedArtistSampleNOM(s,state,top),'Original-Sculpt.nom');assert(indexedCompatibility(original,top));
function shuffle(n,seed){const a=Int32Array.from({length:n},(_,i)=>i);for(let j=n-1;j>0;j--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let k=seed%(j+1);[a[j],a[k]]=[a[k],a[j]]}return a}
function reordered(mesh){
 const vp=shuffle(mesh.positions.length/3,1234),up=shuffle(mesh.uvs.length/2,98765),fp=shuffle(mesh.faceOffsets.length-1,6543),p=new Float32Array(mesh.positions.length),uv=new Float32Array(mesh.uvs.length),f=new Uint32Array(mesh.faceIndices.length),fu=new Int32Array(mesh.uvIndices.length),fg=new Uint16Array(fp.length);
 for(let i=0;i<vp.length;i++)p.set(mesh.positions.subarray(i*3,i*3+3),vp[i]*3);
 for(let i=0;i<up.length;i++)uv.set(mesh.uvs.subarray(i*2,i*2+2),up[i]*2);
 for(let i=0;i<fp.length;i++){const k=fp[i]*4,o=i%4;for(let j=0;j<4;j++){const q=i*4+(j+o)%4;f[k+j]=vp[mesh.faceIndices[q]];fu[k+j]=up[mesh.uvIndices[q]]}fg[fp[i]]=i%3}
 return {vp,mesh:validateOwnMesh({...mesh,name:'Reordered-Artist-Sculpt',positions:p,uvs:uv,faceIndices:f,uvIndices:fu,faceGroups:fg,groups:['Region A','Region B','Region C']})};
}
const perm=reordered(original).mesh,bytes=ownNOM(perm,perm.positions),source=parseOwnNOM(bytes,'Reordered-Artist-Sculpt.nom');
assert(indexedOrderCandidate(source,top)&&!indexedCompatibility(source,top));
const before=source.positions.slice(),start=performance.now(),out=restoreIndexedOrder(source,top);
console.log('Restored actual permuted GNM NOM arrays',out.report,'ms',Math.round(performance.now()-start));
assert(indexedCompatibility(out.mesh,top));assert.deepEqual(out.mesh.positions,original.positions);assert.deepEqual(source.positions,before);assert(out.report.verticesMoved>37000&&out.report.facesMoved>36900&&out.report.uvsMoved>38500);
for(let i=0;i<out.mesh.faceGroups.length;i++)assert(out.mesh.groups[out.mesh.faceGroups[i]].endsWith(['Region A','Region B','Region C'][i%3]));
const badUV={...source,uvs:source.uvs.slice()};badUV.uvs[0]+=0.1;assert.throws(()=>restoreIndexedOrder(badUV,top),/UV/);
const reversed={...source,faceIndices:source.faceIndices.slice(),uvIndices:source.uvIndices.slice()};for(const k of ['faceIndices','uvIndices'])[reversed[k][1],reversed[k][3]]=[reversed[k][3],reversed[k][1]];assert.throws(()=>restoreIndexedOrder(reversed,top),/connectivity|winding|polygon|mapping/i);
const badCount={...source,positions:source.positions.slice(0,-3)};assert.throws(()=>restoreIndexedOrder(badCount,top),/counts/);
assert(indexedCompatibility(restoreIndexedOrder(original,top).mesh,top));
if(process.env.POSEL_REORDER_NATIVE){fs.writeFileSync(process.env.POSEL_REORDER_NATIVE,bytes);fs.writeFileSync(process.env.POSEL_REORDER_NATIVE+'.bad.nom',ownNOM(badUV,badUV.positions));}
console.log('Exact artist reindex: arbitrary vertex/face/UV permutation and cyclic winding rotation restored, source coordinates/groups retained, changed UV/reversed faces/count refused.');

// Actual native recoverable base, zero-factor metadata and unchanged saved
// evaluated vertices. Exercise the exact native importer again with a genuine
// GNM single-atlas repack (38,984 UVs) and all vertex/face/UV arrays permuted.
function native(raw){
 const b=Buffer.from(raw),jo=Number(b.readBigUInt64LE(24)),jl=Number(b.readBigUInt64LE(32)),bo=Number(b.readBigUInt64LE(40)),bl=Number(b.readBigUInt64LE(48));
 return {b,meta:JSON.parse(b.subarray(jo,jo+jl).toString()),bin:b.subarray(bo,bo+bl)};
}
function tagged(raw,offsets,{factor=0,compressed=true}={}){
 const {meta,bin}=native(raw),data=Buffer.from(offsets.buffer,offsets.byteOffset,offsets.byteLength);
 // Valid raw-symbol LZ4 block, same native field header as Nomad compressed
 // offsets. No dependency on an external compressor for this regression.
 function literalLZ4(input){let n=input.length-15,ext=[];while(n>=255){ext.push(255);n-=255}ext.push(n);const payload=Buffer.concat([Buffer.from([0xf0,...ext]),input]),head=Buffer.alloc(8);head.writeUInt32LE(input.length,0);head.writeUInt32LE(payload.length,4);return Buffer.concat([head,payload])}
 const layerData=compressed?literalLZ4(data):data,offset=(bin.length+3)&~3,nextBin=Buffer.alloc(offset+layerData.length);bin.copy(nextBin);layerData.copy(nextBin,offset);
 meta.meshes[0].layers=[{name:ARTIST_INDEX_TAG,factor,visible:false,factor_offset:1,visible_offset:true,offsets:{count:37105,type:'f32vec3',offset,length:layerData.length,lz4:compressed}}];
 const j=Buffer.from(JSON.stringify(meta)),ba=(72+j.length+3)&~3,out=Buffer.alloc(ba+nextBin.length,32);out.write('Nomad Sculpt');out.writeUInt32LE(7,12);[out.length,72,j.length,ba,nextBin.length,0,0].forEach((n,i)=>out.writeBigUInt64LE(BigInt(n),16+i*8));j.copy(out,72);nextBin.copy(out,ba);return out;
}
const baseBytes=neutralArtistNOM(s,state,top),mb=native(baseBytes).meta.meshes[0],baseMesh=parseOwnNOM(baseBytes);
assert.equal(mb.layers.length,1);assert.equal(mb.layers[0].name,ARTIST_INDEX_TAG);assert.equal(mb.layers[0].factor,0);assert.equal(mb.layers[0].visible,false);
assert(indexedCompatibility(baseMesh,top));assert.deepEqual(baseMesh.artistIndexTag,Uint32Array.from({length:37105},(_,i)=>i));
const offsets=artistIndexOffsets();assert(offsets.every(x=>Math.abs(x)<.001));
const atlas=buildGNMAtlas(top,s.templateVertices);assert.equal(atlas.uvs.length/2,38984);
const {vp,mesh:packed}=reordered({...original,uvs:atlas.uvs,uvIndices:Int32Array.from(atlas.uvFaces)});
const mappedOffsets=new Float32Array(offsets.length);for(let i=0;i<vp.length;i++)mappedOffsets.set(offsets.subarray(i*3,i*3+3),vp[i]*3);
const repackedBytes=ownNOM(packed,packed.positions),taggedBytes=tagged(repackedBytes,mappedOffsets),taggedMesh=parseOwnNOM(taggedBytes),untagged=parseOwnNOM(repackedBytes);
assert.equal(taggedMesh.uvs.length/2,38984);assert(!indexedCompatibility(taggedMesh,top)&&artistIndexCandidate(taggedMesh,top));assert(!indexedOrderCandidate(untagged,top));assert.throws(()=>restoreIndexedOrder(untagged,top),/counts/);
const taggedBefore=taggedMesh.positions.slice(),restored=restoreIndexedOrder(taggedMesh,top);
assert.equal(restored.report.uvMode,'index-tag');assert(indexedCompatibility(restored.mesh,top));assert.deepEqual(restored.mesh.positions,original.positions);assert.deepEqual(taggedBefore,taggedMesh.positions);assert.deepEqual(restored.mesh.uvs,top.uvs);assert.deepEqual(restored.mesh.faceIndices,Uint32Array.from(top.quads));assert.deepEqual(restored.mesh.uvIndices,Int32Array.from(top.uvFaces));
for(let i=0;i<restored.mesh.faceGroups.length;i++)assert(restored.mesh.groups[restored.mesh.faceGroups[i]].endsWith(['Region A','Region B','Region C'][i%3]));
const edited=mappedOffsets.slice();edited[0]=edited[3];
const corrupted=parseOwnNOM(tagged(repackedBytes,edited));assert(corrupted.artistIndexIssue&&!corrupted.artistIndexTag);assert.throws(()=>restoreIndexedOrder(corrupted,top),/tag|INDEX/);
const active=parseOwnNOM(tagged(baseBytes,offsets,{factor:.5}));assert(active.artistIndexIssue&&!indexedCompatibility(active,top));
const flipped=validateOwnMesh({...packed,faceIndices:packed.faceIndices.slice(),uvIndices:packed.uvIndices.slice()});
for(const k of ['faceIndices','uvIndices'])[flipped[k][1],flipped[k][3]]=[flipped[k][3],flipped[k][1]];
const badFace=tagged(ownNOM(flipped,flipped.positions),mappedOffsets),badTagged=parseOwnNOM(badFace);assert.throws(()=>restoreIndexedOrder(badTagged,top),/winding|polygon/);
if(process.env.POSEL_REORDER_NATIVE){
 fs.writeFileSync(process.env.POSEL_REORDER_NATIVE+'.tagged.nom',taggedBytes);
 fs.writeFileSync(process.env.POSEL_REORDER_NATIVE+'.tagged-bad.nom',badFace);
 fs.writeFileSync(process.env.POSEL_REORDER_NATIVE+'.repacked.nom',repackedBytes);
 fs.writeFileSync(process.env.POSEL_REORDER_NATIVE+'.tagged-expected.nom',ownNOM(restored.mesh,restored.mesh.positions));
}
console.log('Tagged native GNM round-trip: exact 37,105 vertices/37,000 quads, actual 38,984-UV atlas repacked back to 38,655, original sculpt and group values unchanged; compressed tag, corrupted/active tag and modified topology rejection PASS.');
