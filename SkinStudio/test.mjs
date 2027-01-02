import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {parseGeometry,SPECS,hex,mapFiles,validatePNG,submesh,meshFor,renderArrays,validatePositions} from './skin-core.js';
import {exportSkinGLB,exportSkinNOM,skinZIP} from './skin-export.js';
import {MAP_SHA,MAP_CHUNKS} from './asset-checks.js';
import {BRIDGE_DATA} from '../Studio/head-map.js';
const read=(name)=>readFile(new URL(name,import.meta.url)),decode=a=>Buffer.from(a,'base64'),arr=(data,T)=>new T(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
const readMap=async(name)=>MAP_CHUNKS[name]?Buffer.concat(await Promise.all(MAP_CHUNKS[name].parts.map(p=>read('./assets/'+p)))):read('./assets/'+name);
const bodySource=JSON.parse(gunzipSync(Buffer.concat(await Promise.all(Array.from({length:9},(_,i)=>read('../Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))))).toString().match(/window\.GNM_BODY_DATA = (.*);/s)[1]);
const topo=JSON.parse(gunzipSync(await read('../Studio/assets/topology.json.gz')).toString());
const map=arr(decode(BRIDGE_DATA.map),Uint16Array);const options={normal:.35,roughness:1};
const gs={};for(const variant of ['body','head']){
 const bytes=gunzipSync(await read('./assets/'+variant+'.bin.gz'));assert.equal(await hex(bytes),SPECS[variant].sha);const g=gs[variant]=parseGeometry(bytes,variant);
 assert.equal(g.quads.length/4,SPECS[variant].faces);assert.equal(g.positions.length/3,SPECS[variant].vertices);
 const geom=renderArrays(g,g.positions);assert.equal(geom.indices.length,g.quads.length/4*6);assert(geom.drawGroups.every(x=>x.count>0));
 assert.throws(()=>validatePositions(g,g.positions.slice(3)));let nan=g.positions.slice();nan[0]=NaN;assert.throws(()=>validatePositions(g,nan));
}
const eq=(a,b)=>assert.equal(Buffer.compare(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.from(b.buffer,b.byteOffset,b.byteLength)),0);
eq(gs.body.positions,arr(decode(bodySource.templateVertices),Float32Array));eq(gs.body.quads,arr(decode(topo.quads),Uint16Array));eq(gs.body.uvs,arr(decode(topo.uvs),Float32Array));eq(gs.body.uvFaces,arr(decode(topo.uvFaces),Uint32Array));
function key(q){const k=q.indexOf(Math.min(...q));return [0,1,2,3].map(i=>q[(i+k)%4]).join(',')}
const bq=new Set();for(let i=0;i<gs.body.quads.length;i+=4)bq.add(key([...gs.body.quads.subarray(i,i+4)]));
for(let i=0;i<gs.head.quads.length;i+=4)assert(bq.has(key([...gs.head.quads.subarray(i,i+4)].map(x=>map[x]))));
for(const [name,sha] of Object.entries(MAP_SHA)){const b=await readMap(name);assert.equal(await hex(b),sha);validatePNG(b,name.startsWith('eye-')||name.startsWith('oral-')?512:name.startsWith('vitruvian')?4096:2048,name.includes('-height.'))}
function native(bytes,g,positions,maps){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ja=Number(d.getBigUint64(24,true)),jl=Number(d.getBigUint64(32,true)),ba=Number(d.getBigUint64(40,true)),bl=Number(d.getBigUint64(48,true)),p=JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl)));assert.equal(new TextDecoder().decode(bytes.subarray(0,12)),'Nomad Sculpt');assert.equal(d.getUint32(12,true),7);assert.equal(ba+bl,bytes.length);
 assert.equal(p.meshes.length,5);assert.equal(p.images.length,5);assert.equal(p.materials.length,5);assert.equal(p.scene.length,5);
 assert.equal(p.meshes.reduce((sum,m)=>sum+m.count_vertex,0),g.positions.length/3);assert.equal(p.meshes.reduce((sum,m)=>sum+m.count_face,0),g.quads.length/4);
 for(const [i,m] of p.meshes.entries()){
  assert.equal(m.material,i);const sm=submesh(g,positions,i);const position=bytes.subarray(ba+m.vertices.offset,ba+m.vertices.offset+m.vertices.length),uv=bytes.subarray(ba+m.uvs.offset,ba+m.uvs.offset+m.uvs.length),faces=bytes.subarray(ba+m.faces.offset,ba+m.faces.offset+m.faces.length);
  eq(arr(position,Float32Array),sm.positions);eq(arr(uv,Float32Array),Float32Array.from(sm.uvs,(v,k)=>k%2?1-v:v));eq(arr(faces,Int32Array),Int32Array.from(sm.faceIndices));
  eq(arr(bytes.subarray(ba+m.faces_uv.offset,ba+m.faces_uv.offset+m.faces_uv.length),Int32Array),Int32Array.from(sm.uvIndices));
 }
 for(const [i,k] of ['color','normal','roughness','eye','oral'].entries()){const f=p.images[i];assert.equal(f.type,'image/png');eq(bytes.subarray(ba+f.offset,ba+f.offset+f.length),maps[k]);}
 assert.equal(p.materials[0].textures.color.index,0);assert.equal(p.materials[0].textures.normal.index,1);assert.equal(p.materials[0].textures.roughness.index,2);assert.equal(p.materials[1].textures.color.index,3);assert.equal(p.materials[3].textures.color.index,4);assert.equal(p.materials[2].material_type,'blending');
 return p;
}
function glb(bytes,g,maps){
 const d=new DataView(bytes.buffer),jl=d.getUint32(12,true),p=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jl))),ba=28+jl;
 assert.equal(d.getUint32(0,true),0x46546c67);assert.equal(d.getUint32(8,true),bytes.length);assert.equal(p.images.length,5);
 assert.equal(p.meshes[0].primitives.reduce((s,m)=>s+p.accessors[m.indices].count/3,0),g.quads.length/2);
 for(const im of p.images){const view=p.bufferViews[im.bufferView],k=im.name;eq(bytes.subarray(ba+view.byteOffset,ba+view.byteOffset+view.byteLength),maps[k]);}
 assert.equal(p.materials[2].alphaMode,'BLEND');assert.equal(p.materials[0].normalTexture.scale,options.normal);assert(p.materials[0].pbrMetallicRoughness.metallicRoughnessTexture);
}
for(const variant of ['body','head'])for(const skin of ['light','deep','vitruvian']){
 const g=gs[variant],p=Float32Array.from(g.positions,(x,i)=>i%3===0?x+.015:x),maps={};for(const [k,f] of Object.entries(mapFiles(variant,skin,'green')))maps[k]=await readMap(f);
 const n=exportSkinNOM(g,p,maps,options),gl=exportSkinGLB(g,p,maps,options),zip=new Uint8Array(await skinZIP(variant,skin,'green',maps,options).arrayBuffer());native(n,g,p,maps);glb(gl,g,maps);
 assert.equal(new DataView(zip.buffer).getUint32(0,true),0x04034b50);assert.equal(new DataView(zip.buffer).getUint32(zip.length-22,true),0x06054b50);assert.equal(new DataView(zip.buffer).getUint16(zip.length-12,true),skin==='vitruvian'?7:6);
 if(process.env.SKIN_TEST_OUTPUT){await mkdir(process.env.SKIN_TEST_OUTPUT,{recursive:true});for(const [ext,bytes] of Object.entries({nom:n,glb:gl,zip}))await writeFile(process.env.SKIN_TEST_OUTPUT+'/'+variant+'-'+skin+'.'+ext,bytes);}
 console.log(variant,skin,'exact native corner positions/UVs, all region maps, GLB triangle count, ZIP',n.length,gl.length,zip.length);
}
console.log('Canonical body/head correspondence, asset hashes, validation guards and 6 complete skin material exports passed.');
