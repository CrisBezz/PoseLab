import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {crc32,readBoxLabMaterialSet} from '../material-set.js';
import {textureArchive} from '../../HairLab/texture-archive.js';
import {materialExport} from '../materials.js';
import {garmentExports} from '../geometry.js';
const concat=parts=>Buffer.concat(parts),u32=x=>{const b=Buffer.alloc(4);b.writeUInt32BE(x);return b};
const chunk=(name,data)=>{const t=concat([Buffer.from(name),data]);return concat([u32(data.length),t,u32(crc32(t))])};
function png(rgb){
 const n=32,h=concat([u32(n),u32(n),Buffer.from([8,2,0,0,0])]),row=concat([Buffer.from([0]),Buffer.from(Array.from({length:n},()=>rgb).flat())]),raw=concat(Array.from({length:n},()=>row));
 return new Uint8Array(concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
const maps={color:png([172,83,58]),normal:png([128,128,255]),roughness:png([180,180,180]),metalness:png([0,0,0]),opacity:png([255,255,255])};
const names={color:'Base-colour.png',normal:'Normal-OpenGL.png',roughness:'Roughness.png',metalness:'Metalness.png',opacity:'Opacity.png'};
const factors={roughness:.65,normal:.7,metalness:0,emissive:0,opacity:.8,displacement:0,displacementMid:.5};
const description='BoxLab baked UV material. RGB colour/emissive are sRGB; other maps are linear. Normal is OpenGL +Y. Height is displacement data, not baked geometry.';
const manifest={version:1,description,factors,maps:names};
async function pack(m=manifest,images=maps){
 const list=Object.entries(images).map(([k,bytes])=>({name:names[k],bytes}));list.push({name:'Material.json',bytes:new TextEncoder().encode(JSON.stringify(m))});
 return new Uint8Array(await textureArchive(list).arrayBuffer());
}
const bytes=await pack(),set=readBoxLabMaterialSet(bytes);assert.deepEqual(Object.keys(set.maps),['color','normal','roughness']);assert.deepEqual(set.ignored,['metalness','opacity']);assert.deepEqual(set.factors,{normal:.7,roughness:.65});
for(const k of Object.keys(set.maps))assert.deepEqual(set.maps[k],maps[k]);
const corrupt=bytes.slice();corrupt[50]^=1;assert.throws(()=>readBoxLabMaterialSet(corrupt),/Damaged/);
assert.throws(()=>readBoxLabMaterialSet(new Uint8Array([1,2,3])),/Damaged/);
assert.throws(()=>readBoxLabMaterialSet(bytes.subarray(0,-1)),/Damaged/);
const wrong=await pack({...manifest,maps:{...names,color:'wrong.png'}});assert.throws(()=>readBoxLabMaterialSet(wrong),/Damaged/);

const wrongFactor=await pack({...manifest,factors:{...factors,normal:10}});assert.throws(()=>readBoxLabMaterialSet(wrongFactor),/Damaged/);
const none=await pack({...manifest,maps:{metalness:names.metalness}},{metalness:maps.metalness});assert.throws(()=>readBoxLabMaterialSet(none),/no colour/);
const mesh={name:'Unit cloth export',positions:new Float32Array([0,0,0,1,0,0,0,1,0]),faceOffsets:new Uint32Array([0,3]),faceIndices:new Uint32Array([0,1,2]),uvIndices:new Uint32Array([0,1,2]),uvs:new Float32Array([0,0,1,0,0,1]),completeUV:true,partialUV:false,faceGroups:new Uint16Array([0]),groups:['unit panel']};
const raw=garmentExports(mesh),nom=materialExport(raw.nom,'nom',set.maps,.8,[1,1,1],set.factors),glb=materialExport(raw.glb,'glb',set.maps,.8,[1,1,1],set.factors);
const nd=new DataView(nom.buffer),ja=Number(nd.getBigUint64(24,true)),jl=Number(nd.getBigUint64(32,true)),ba=Number(nd.getBigUint64(40,true)),n=JSON.parse(new TextDecoder().decode(nom.subarray(ja,ja+jl))),g=n.materials[0];
assert.equal(g.factorNormal,.7);assert.equal(g.factorRoughness,.65);for(const k of Object.keys(set.maps)){const im=n.images[g.textures[k].index];assert.deepEqual(nom.subarray(ba+im.offset,ba+im.offset+im.length),set.maps[k])}
const gd=new DataView(glb.buffer),length=gd.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+length))),m=j.materials[0];assert.equal(m.normalTexture.scale,.7);assert.equal(m.pbrMetallicRoughness.roughnessFactor,.65);
console.log('Exact BoxLab ZIP schema, CRC and manifest guards, supported slots, unchanged PNGs and NOM/GLB factors PASS');
