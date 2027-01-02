import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeGuide} from '../HairLab/cards.js';
import {bakeFibres} from '../HairLab/fibre-bake.js';
import {buildBlenderFibreMesh,buildBlenderCurveData,encodeBlenderCurveData,blenderFibrePlan} from '../HairLab/blender-fibres.js';
import {buildFibreNOM} from '../HairLab/fibre-export.js';
const guides=[makeGuide(1,'Crown',[[.02,1.7,.02],[.03,1.75,.06],[.02,1.70,.12]],[0,1,0]),makeGuide(2,'Sides',[[.07,1.7,.02],[.08,1.74,.06],[.08,1.70,.12]],[1,0,0])];
const opts={quality:'draft',segments:20,budget:360000,diameter:.42,coverage:.7,appearance:{base:'#423020',highlight:'#987654',highlightStrength:.5,roughness:.5},rootBlend:.7};
const strand={density:2,samples:20,curl:.4};
const mesh=buildBlenderFibreMesh(guides,strand,opts),plain=bakeFibres(guides,strand,{...opts,compact:true});
assert.deepEqual(mesh.positions,plain.positions);assert.deepEqual(mesh.colors,plain.colors);assert.deepEqual(mesh.faceIndices,plain.faceIndices);
assert.equal(mesh.uvIndices.length,mesh.faceIndices.length);assert(mesh.uvIndices.every(i=>i>=0&&i<mesh.uvs.length/2));
assert.equal(mesh.uvs[1],0);assert.equal(mesh.uvs[20*5*2+1],1);
const m=buildBlenderCurveData(mesh);assert.equal(m.curves.length,12);assert.equal(m.curves[0].path.length,105);assert.equal(m.curves[0].rgba.length,84);
for(let i=0;i<m.curves.length;i++){let p=m.curves[i].path;for(let r=0;r<21;r++){const center=[0,0,0];for(let j=0;j<4;j++)for(let k=0;k<3;k++)center[k]+=mesh.positions[(i*84+r*4+j)*3+k]*.25;assert(center.every((v,k)=>Math.abs(v-p[r*5+k])<2e-7));assert(p[r*5+3]>0);}}
assert(blenderFibrePlan(Array.from({length:720},()=>guides[0]),{density:32},{quality:'fine',segments:32,budget:2200000}).faces<=360000);
const nom=buildFibreNOM(mesh),dv=new DataView(nom.buffer),n=JSON.parse(new TextDecoder().decode(nom.subarray(72,72+Number(dv.getBigUint64(32,true))))).meshes[0];
assert.equal(n.count_uv,mesh.uvs.length/2);assert.equal(n.faces_uv.count,mesh.plan.faces);assert(n.colors);assert.equal(n.count_face,mesh.plan.faces);
const old=buildFibreNOM(plain),odv=new DataView(old.buffer),o=JSON.parse(new TextDecoder().decode(old.subarray(72,72+Number(odv.getBigUint64(32,true))))).meshes[0];assert.equal(o.count_uv,0);assert.equal(o.uvs,undefined);
if(process.argv[2]){fs.writeFileSync(process.argv[2]+'.nom',nom);fs.writeFileSync(process.argv[2]+'.json',encodeBlenderCurveData(mesh));}
console.log('BL2 exact baked geometry/color, complete seam-split root-to-tip UVs, matching radii/curve data, capped export and old NOM unchanged.');
