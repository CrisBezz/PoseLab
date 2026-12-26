import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {extendModel,decode} from '../Studio/model.js';import {newState} from '../Studio/pose.js';import {parseOwnNOM,validateOwnMesh} from '../Studio/own-mesh.js';import {ownNOM} from '../Studio/own-export.js';import {indexedCompatibility,indexedArtistSampleNOM} from '../Studio/indexed-artist.js';import {restoreIndexedOrder,indexedOrderCandidate} from '../Studio/indexed-order.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e)),state=newState(s),d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)};
const original=parseOwnNOM(indexedArtistSampleNOM(s,state,top),'Original-Sculpt.nom');assert(indexedCompatibility(original,top));
function shuffle(n,seed){const a=Int32Array.from({length:n},(_,i)=>i);for(let j=n-1;j>0;j--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let k=seed%(j+1);[a[j],a[k]]=[a[k],a[j]]}return a}
function reordered(mesh){
 const vp=shuffle(mesh.positions.length/3,1234),up=shuffle(mesh.uvs.length/2,98765),fp=shuffle(mesh.faceOffsets.length-1,6543),p=new Float32Array(mesh.positions.length),uv=new Float32Array(mesh.uvs.length),f=new Uint32Array(mesh.faceIndices.length),fu=new Int32Array(mesh.uvIndices.length),fg=new Uint16Array(fp.length);
 for(let i=0;i<vp.length;i++)p.set(mesh.positions.subarray(i*3,i*3+3),vp[i]*3);
 for(let i=0;i<up.length;i++)uv.set(mesh.uvs.subarray(i*2,i*2+2),up[i]*2);
 for(let i=0;i<fp.length;i++){const k=fp[i]*4,o=i%4;for(let j=0;j<4;j++){const q=i*4+(j+o)%4;f[k+j]=vp[mesh.faceIndices[q]];fu[k+j]=up[mesh.uvIndices[q]]}fg[fp[i]]=i%3}
 return validateOwnMesh({...mesh,name:'Reordered-Artist-Sculpt',positions:p,uvs:uv,faceIndices:f,uvIndices:fu,faceGroups:fg,groups:['Region A','Region B','Region C']});
}
const perm=reordered(original),bytes=ownNOM(perm,perm.positions),source=parseOwnNOM(bytes,'Reordered-Artist-Sculpt.nom');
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
