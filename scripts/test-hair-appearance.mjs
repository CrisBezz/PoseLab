import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {defaultAppearance,validateAppearance,HAIR_COLOURS,renderAtlas,encodeAtlas,decodeAtlas,validateImportedPixels,atlasUVs,tileFor,ATLAS_WIDTH as w,ATLAS_HEIGHT as h} from '../HairLab/appearance.js';
import {encodeHairPNG} from '../HairLab/png.js';
import {makeGuide,collectCards,validateProject,mirrorGuide,reRoot} from '../HairLab/cards.js';
import {buildTexturedHairGLB} from '../HairLab/textured-glb.js';
import {buildPosedGLB} from '../Studio/posed-glb.js';
const a=defaultAppearance(),pixels=renderAtlas(a);assert.equal(pixels.length,w*h*4);assert.deepEqual(pixels,renderAtlas(a));
const counts=Array.from({length:4},(_,t)=>{let visible=0,transparent=0;for(let y=0;y<h;y++)for(let x=t*256;x<(t+1)*256;x++){const v=pixels[(y*w+x)*4+3];if(v>=a.cutoff*255)visible++;if(v===0)transparent++}return {visible,transparent}});
assert(counts.every(c=>c.visible>10000&&c.transparent>10000));assert(counts[0].visible>counts[2].visible);
const recolour=renderAtlas({...a,base:HAIR_COLOURS.Copper[0],highlight:HAIR_COLOURS.Copper[1]});assert(recolour.some((x,i)=>i%4!==3&&x!==pixels[i]));for(let i=3;i<pixels.length;i+=4)assert.equal(recolour[i],pixels[i]);
const less=renderAtlas({...a,density:.25});assert(less.filter((x,i)=>i%4===3&&x>=a.cutoff*255).length<pixels.filter((x,i)=>i%4===3&&x>=a.cutoff*255).length);
assert.notDeepEqual(renderAtlas({...a,seed:a.seed+1}),pixels);
const imported=encodeAtlas(pixels);assert.deepEqual(decodeAtlas(imported),pixels);assert.deepEqual(renderAtlas({...a,imported}),pixels);assert.throws(()=>validateImportedPixels(new Uint8ClampedArray(w*h*4)));
const g=makeGuide(1,'Crown',[[0,1.7,0],[.03,1.75,.05],[.04,1.67,.09]],[0,1,0],{width:.04,taper:.55,twist:0,segments:12,arch:.2,tile:3});
assert.equal(tileFor(g),3);assert.equal(mirrorGuide(g,2).tile,3);assert.equal(reRoot(g,3,[.03,1.7,.01],[0,1,0]).tile,3);
const raw=collectCards([g],[]),mapped=collectCards([g],[],{atlas:true});
assert.deepEqual(mapped.positions,raw.positions);assert.deepEqual(mapped.faceIndices,raw.faceIndices);assert.deepEqual(mapped.uvs,atlasUVs(raw.uvs,3));assert(mapped.uvs.filter((x,i)=>i%2===0).every(x=>x>.75&&x<1));assert(mapped.uvs[1]>.98&&mapped.uvs.at(-1)<.02);
assert.throws(()=>makeGuide(2,g.group,g.points,g.normal,{...g,id:2,tile:4}));
const project={format:'PoseLab HairLab',version:2,head:null,guides:[g],hidden:[],appearance:{...a,imported}};assert.deepEqual(validateProject(JSON.parse(JSON.stringify(project))),project);const v1={format:'PoseLab HairLab',version:1,head:null,guides:[g],hidden:[]};assert.deepEqual(validateProject(v1),v1);assert.throws(()=>validateAppearance({...a,cutoff:2}));assert.throws(()=>validateAppearance({...a,imported:'fake'}));
const png=await encodeHairPNG(pixels);function readPNG(p){const parts=[];let o=8,d=new DataView(p.buffer,p.byteOffset,p.byteLength);while(o<p.length){let n=d.getUint32(o),tag=String.fromCharCode(...p.subarray(o+4,o+8));if(tag==='IDAT')parts.push(p.subarray(o+8,o+8+n));o+=n+12}const rows=inflateSync(Buffer.concat(parts)),data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++){let b=y*(w*4+1),s=y*w*4;assert.equal(rows[b],1);for(let x=0;x<w*4;x++)data[s+x]=(rows[b+1+x]+(x>=4?data[s+x-4]:0))&255}return data}
assert.deepEqual(readPNG(png),pixels);
const glb=buildTexturedHairGLB(mapped,mapped.positions,png,a),plain=buildPosedGLB(mapped,mapped.positions);
function parse(b){const v=new DataView(b.buffer,b.byteOffset,b.length),n=v.getUint32(12,true);assert.equal(v.getUint32(8,true),b.length);return {j:JSON.parse(new TextDecoder().decode(b.subarray(20,20+n))),bin:b.subarray(28+n)}}
const tex=parse(glb.bytes),old=parse(plain.bytes),image=tex.j.images[0],view=tex.j.bufferViews[image.bufferView];assert.equal(image.mimeType,'image/png');assert.deepEqual(tex.bin.subarray(view.byteOffset,view.byteOffset+view.byteLength),png);assert.deepEqual(tex.bin.subarray(0,old.bin.length),old.bin);assert.deepEqual(tex.j.accessors,old.j.accessors);assert.equal(tex.j.materials[0].alphaMode,'MASK');assert.equal(tex.j.materials[0].alphaCutoff,a.cutoff);assert.equal(tex.j.materials[0].doubleSided,true);assert.equal(tex.j.materials[0].pbrMetallicRoughness.baseColorTexture.index,0);
if(process.env.HAIR_ATLAS_FIXTURE)fs.writeFileSync(process.env.HAIR_ATLAS_FIXTURE,png);if(process.env.HAIR_GLB_FIXTURE)fs.writeFileSync(process.env.HAIR_GLB_FIXTURE,glb.bytes);
console.log('PASS hair atlas: alpha coverage per tile',counts,'PNG bytes',png.length,'GLB bytes',glb.bytes.length,'SHA',createHash('sha256').update(png).digest('hex').slice(0,12),'exact geometry and image bytes; portable v1/v2, custom atlas, material MASK.');
