import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync,inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {makeGuide,collectCards,mirrorGuide} from '../HairLab/cards.js';
import {defaultAppearance,renderAtlas} from '../HairLab/appearance.js';
import {encodeHairPNG} from '../HairLab/png.js';
import {hairCutoutPixels,texturedHairNOM,appendTexturedHairNOM} from '../Studio/hair-nom.js';
import {ownNOM} from '../Studio/own-export.js';
import {assemblyNOM} from '../Studio/assembly-nom.js';
import {nomBytes} from '../Studio/export.js';
import {decode,MODEL_SHA,extendModel} from '../Studio/model.js';
import {newState,applyPreset} from '../Studio/pose.js';
import {splitCanonical,subsetBody,originalHeadVertices} from '../Studio/head-assembly.js';
import {headMap} from '../Studio/head-transfer.js';

const a={...defaultAppearance(),cutoff:.47,roughness:.55,seed:19};
const pixels=renderAtlas(a),mask=hairCutoutPixels(pixels,a.cutoff),png=await encodeHairPNG(pixels),opacityPNG=await encodeHairPNG(mask);
let yes=0,no=0;for(let i=0;i<pixels.length;i+=4){const x=pixels[i+3]/255>=a.cutoff?255:0;for(let k=0;k<4;k++)assert.equal(mask[i+k],x);if(x)yes++;else no++;}
assert(yes>10000&&no>10000);
function unpackPNG(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let chunks=[],o=8;
 while(o<bytes.length){let len=d.getUint32(o);if(String.fromCharCode(...bytes.subarray(o+4,o+8))==='IDAT')chunks.push(bytes.subarray(o+8,o+8+len));o+=len+12;}
 const z=inflateSync(Buffer.concat(chunks)),out=new Uint8ClampedArray(1024*512*4);
 for(let y=0;y<512;y++){const at=y*4097,dst=y*4096;assert.equal(z[at],1);for(let x=0;x<4096;x++)out[dst+x]=(z[at+x+1]+(x>=4?out[dst+x-4]:0))&255;}return out;
}
assert.deepEqual(unpackPNG(png),pixels);assert.deepEqual(unpackPNG(opacityPNG),mask);
const g=makeGuide(1,'Crown',[[.01,1.70,0],[.03,1.75,.05],[.04,1.67,.09]],[0,1,0],{width:.04,taper:.55,twist:0,segments:12,arch:.2,tile:3}),mesh=collectCards([g,{...mirrorGuide(g,2),group:'Sides',tile:1}, {...g,id:3,group:'Fringe',tile:0}],[],{atlas:true});
const posed=Float32Array.from(mesh.positions,(x,i)=>x+(i%3===0?.052:i%3===2?-.024:0));
function read(bytes){const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ja=Number(d.getBigUint64(24,true)),jl=Number(d.getBigUint64(32,true)),ba=Number(d.getBigUint64(40,true));assert.equal(Number(d.getBigUint64(16,true)),bytes.length);assert.equal(Number(d.getBigUint64(48,true)),bytes.length-ba);return {p:JSON.parse(new TextDecoder().decode(bytes.subarray(ja,ja+jl))),bin:bytes.subarray(ba),d:new DataView(bytes.buffer,bytes.byteOffset+ba,bytes.length-ba)}}
function checkHair(bytes,idx,neutral=null,v=posed){
 const {p,bin,d}=read(bytes),m=p.meshes[idx],mat=p.materials[m.material];assert.equal(m.count_vertex,v.length/3);assert.equal(m.count_face,mesh.faceOffsets.length-1);assert.equal(m.count_uv,mesh.uvs.length/2);
 assert.deepEqual([mat.material_type,mat.use_color_opacity,mat.two_sided,mat.factorOpacity,mat.roughness,mat.metalness],['blending',0,1,1,a.roughness,0]);
 assert.deepEqual(mat.color,[1,1,1]);assert.deepEqual(mat.factorColor,[1,1,1]);assert.deepEqual(Object.keys(mat.textures),['color','opacity']);
 for(const [k,expected] of [['color',png],['opacity',opacityPNG]]){const tex=mat.textures[k],image=p.images[tex.index];assert.equal(image.type,'image/png');assert.equal(tex.projection,'uv');assert.equal(tex.offset[0],0);assert.deepEqual(tex.scale,[1,1]);assert.deepEqual(bin.subarray(image.offset,image.offset+image.length),expected);}
 assert.notEqual(mat.textures.color.index,mat.textures.opacity.index);
 for(let i=0;i<v.length;i++)assert.equal(d.getFloat32(m.vertices.offset+i*4,true),v[i]);
 for(let i=0;i<mesh.faceIndices.length;i++){assert.equal(d.getInt32(m.faces.offset+i*4,true),mesh.faceIndices[i]);assert.equal(d.getInt32(m.faces_uv.offset+i*4,true),mesh.uvIndices[i]);}
 for(let i=0;i<mesh.uvs.length;i++)assert.equal(d.getFloat32(m.uvs.offset+i*4,true),Math.fround(i%2?1-mesh.uvs[i]:mesh.uvs[i]));
 for(let i=0;i<mesh.faceGroups.length;i++)assert.equal(d.getUint16(m.faces_group.offset+i*2,true),mesh.faceGroups[i]);
 assert.deepEqual(m.layers.map(l=>l.name),neutral?['HAIR POSE']:[]);
 if(neutral)for(let i=0;i<v.length;i++)assert(Math.abs(d.getFloat32(m.vertices.offset+i*4,true)-d.getFloat32(m.layers[0].offsets.offset+i*4,true)-neutral[i])<2e-7);
 return {p,bin};
}
const single=texturedHairNOM(mesh,mesh.positions,png,a,{opacityPNG}),singleData=checkHair(single,0,null,mesh.positions);assert.equal(singleData.p.materials.length,1);assert.equal(singleData.p.images.length,2);assert.equal(singleData.p.scene[0].selected_main,true);
const same=texturedHairNOM(mesh,mesh.positions,png,a,{opacityPNG,basePositions:mesh.positions});assert.deepEqual(checkHair(same,0,null,mesh.positions).p.meshes[0].layers,[]);
const imageAppend=appendTexturedHairNOM(single,mesh,posed,png,a,{opacityPNG,basePositions:mesh.positions}),imagesOut=checkHair(imageAppend,1,mesh.positions);
assert.equal(imagesOut.p.images.length,4);assert.equal(imagesOut.p.materials.length,2);assert.deepEqual(imagesOut.p.materials[0],singleData.p.materials[0]);assert.deepEqual(imagesOut.p.images.slice(0,2),singleData.p.images);
assert.notEqual(imagesOut.p.materials[1].textures.color.name,imagesOut.p.materials[0].textures.color.name);
assert.deepEqual(imagesOut.bin.subarray(0,singleData.bin.length),singleData.bin);
assert.throws(()=>texturedHairNOM(mesh,posed,png,a),/opacity.*PNG/i);
const bad=png.slice();bad[60]^=1;assert.throws(()=>texturedHairNOM(mesh,posed,bad,a,{opacityPNG}),/PNG/);
assert.throws(()=>texturedHairNOM({...mesh,completeUV:false},posed,png,a,{opacityPNG}),/UV/);
assert.throws(()=>texturedHairNOM(mesh,posed,png,a,{opacityPNG,basePositions:[]}),/neutral hair/);
assert.throws(()=>appendTexturedHairNOM(new Uint8Array(),mesh,posed,png,a,{opacityPNG}),/NOM/);

globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const modelBytes=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));assert.equal(createHash('sha256').update(modelBytes).digest('hex'),MODEL_SHA);
const raw=JSON.parse(modelBytes.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),state=newState(s);
const topRaw=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(topRaw.quads,Uint16Array),uvs:decode(topRaw.uvs,Float32Array),uvFaces:decode(topRaw.uvFaces,Uint32Array)};
const evaluate=()=>s.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
const neutral=evaluate();applyPreset(s,state.rotations,'wave');const wave=evaluate();state.expression[0]=.45;const expressed=evaluate();assert(expressed.some((x,i)=>x!==wave[i]));
const canonical=nomBytes(wave,top,{baseVertices:neutral});
const combined=appendTexturedHairNOM(canonical,mesh,posed,png,a,{opacityPNG,basePositions:mesh.positions});
function preserve(base,output){
 const old=read(base),out=checkHair(output,old.p.meshes.length,mesh.positions);
 assert.deepEqual(out.p.meshes.slice(0,old.p.meshes.length),old.p.meshes);
 assert.deepEqual(out.p.scene.slice(0,old.p.scene.length),old.p.scene);
 assert.deepEqual(out.p.materials.slice(0,old.p.materials.length),old.p.materials);
 assert.deepEqual(out.p.settings,old.p.settings);
 assert.deepEqual(out.bin.subarray(0,old.bin.length),old.bin);
 assert.equal(out.p.scene.at(-1).selected_main,false);
}
preserve(canonical,combined);
// Actual canonical mesh split; retain original head UV corners through head-map
// correspondence (no nearest-point or invented head topology).
const split=splitCanonical(top),inverse=new Map(Array.from(headMap,(x,i)=>[x,i])),headFaces=[],headUV=[];
for(let i=0;i<top.quads.length;i+=4){const ids=Array.from(top.quads.subarray(i,i+4));if(ids.every(x=>inverse.has(x))){headFaces.push(...ids.map(x=>inverse.get(x)));headUV.push(...top.uvFaces.subarray(i,i+4));}}
assert.equal(headFaces.length,17662*4);
const hb=originalHeadVertices(neutral),hp=originalHeadVertices(wave),he=originalHeadVertices(expressed),bb=subsetBody(neutral,split),bp=subsetBody(wave,split);
const headMesh={name:'GNM Head',positions:hb,uvs:top.uvs,completeUV:true,partialUV:false,faceIndices:Uint32Array.from(headFaces),uvIndices:Int32Array.from(headUV),faceOffsets:Uint32Array.from({length:headFaces.length/4+1},(_,i)=>i*4),faceGroups:new Uint16Array(headFaces.length/4),groups:['Head']};
const separate=assemblyNOM([{mesh:{...split,positions:bb},vertices:bp,layers:[{name:'BODY POSE',from:bb,to:bp}]},{mesh:headMesh,vertices:he,layers:[{name:'BODY POSE',from:hb,to:hp},{name:'EXPRESSION',from:hp,to:he}]}]);
const combinedSeparate=appendTexturedHairNOM(separate,mesh,posed,png,a,{opacityPNG,basePositions:mesh.positions});preserve(separate,combinedSeparate);
assert.deepEqual(read(combinedSeparate).p.meshes.map(m=>m.layers.map(l=>l.name)),[['BODY POSE'],['BODY POSE','EXPRESSION'],['HAIR POSE']]);
if(process.env.POSEL_HAIR_NOM_FIXTURE){const f=process.env.POSEL_HAIR_NOM_FIXTURE;for(const [suffix,bytes] of [['',single],['.canonical',combined],['.separate',combinedSeparate],['.colour.png',png],['.opacity.png',opacityPNG],['.hair-neutral.f32',Buffer.from(mesh.positions.buffer)],['.hair-pose.f32',Buffer.from(posed.buffer)],['.base-canonical',canonical],['.base-separate',separate]])fs.writeFileSync(f+suffix,bytes);}
console.log('PASS Hair NOM: exact colour and binary opacity PNG',png.length,opacityPNG.length,'bytes; cutoff pixels',yes,no,'actual 37,105-vertex canonical body and 19,394+17,821 separate body/head assembly unchanged; independent HAIR POSE.');
