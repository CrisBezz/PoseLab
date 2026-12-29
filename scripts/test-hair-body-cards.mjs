import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {decode,extendModel} from '../Studio/model.js';
import {newState} from '../Studio/pose.js';
import {canonicalHairHead,headVertices,parseHairProject,applyHairGeometry,hairLocalMaterials,setHairMaterialGroups,hairTriangles,attachedHairNOM,attachedHairGLB} from '../Studio/hair-attachment.js';
import {makeGuide} from '../Studio/hair-cards.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
import {nomBytes} from '../Studio/export.js';
import {texturedHairNOM,appendTexturedHairNOM} from '../Studio/hair-nom.js';
import {buildTexturedHairGLB} from '../Studio/hair-textured-glb.js';
import {collectStyledCards,buildStyledCardNOM,cardMaterialFor} from '../Studio/hair-card-materials.js';
import {encodeHairPNG} from '../Studio/hair-png.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));
const model=JSON.parse(raw.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(model,extra)),state=newState(s);
const evaluate=()=>s.evaluate(state.identity,state.expression,state.rotations,state.translation);evaluate();
const t=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(t.quads,Uint16Array),uvs:decode(t.uvs,Float32Array),uvFaces:decode(t.uvFaces,Uint32Array)};
const scalp=canonicalHairHead(s.templateVertices,top);let highest=0;
for(let i=0;i<scalp.positions.length;i+=3)if(scalp.positions[i+1]>scalp.positions[highest+1])highest=i;
const guides=['Back','Crown','Back','Fringe','Crown','Sides'].map((group,j)=>{
 const p=[...scalp.positions.subarray(highest,highest+3)];p[1]+=.002+j*.0006;
 return makeGuide(j+1,group,[p,[p[0]+.01+j*.002,p[1]+.018,p[2]+.035],[p[0]+.06+j*.002,p[1]-.03,p[2]+.06]],[0,1,0],{width:.04,taper:.5,twist:20,segments:6+j,arch:.2,tile:j%4})
});
const base={format:'PoseLab HairLab',version:2,head:null,guides,hidden:[],appearance:defaultAppearance()},obj={...base,cardMaterials:{Crown:{tint:'#ff0808',cutoff:.47,roughness:.2},Back:{tint:'#0808ff',cutoff:.63,roughness:.9}},cardUVRegions:{2:[301,52,423,401],5:[301,52,423,401]}};
const hair=await parseHairProject(JSON.stringify(obj),s.templateVertices,top),legacy=await parseHairProject(JSON.stringify(base),s.templateVertices,top);
assert.deepEqual(hair.mesh,collectStyledCards(guides,[],{atlas:true,regions:obj.cardUVRegions}));
assert.deepEqual(hair.mesh.positions,legacy.mesh.positions);assert.deepEqual(hair.mesh.faceIndices,legacy.mesh.faceIndices);assert.deepEqual(hair.anchors,legacy.anchors);
assert.notDeepEqual(hair.mesh.uvs,legacy.mesh.uvs);
const n=applyHairGeometry(hair,headVertices(s.vBind),headVertices(s.vOut));assert(n.every((x,i)=>Math.abs(x-hair.mesh.positions[i])<2e-7));
const mesh=hair.mesh,g=new T.BufferGeometry(),materials=hairLocalMaterials(hair,null);setHairMaterialGroups(g,mesh);
assert.equal(materials.length,4);assert.equal(g.groups.length,4);
assert.deepEqual(materials.map(m=>m.color.getHexString()),['ffffff','ffffff','ff0808','0808ff']);
for(const [i,name] of mesh.groups.entries()){
 const a=cardMaterialFor(hair.appearance,obj.cardMaterials,name),group=g.groups[i];
 assert.equal(materials[i].alphaTest,a.cutoff);assert.equal(materials[i].roughness,a.roughness);assert.equal(group.materialIndex,i);assert.equal(group.count,6*mesh.faceGroups.filter(x=>x===i).length);
}
assert.equal(g.groups.reduce((r,k)=>r+k.count,0),hairTriangles(mesh).length);
assert.deepEqual(attachedHairNOM(legacy,n),texturedHairNOM(legacy.mesh,n,legacy.png,legacy.appearance,{opacityPNG:legacy.opacityPNG}));
assert.deepEqual(attachedHairGLB(legacy,n),buildTexturedHairGLB(legacy.mesh,n,legacy.png,legacy.appearance));
assert.deepEqual(attachedHairNOM(hair,hair.mesh.positions),await buildStyledCardNOM(guides,[],obj.cardUVRegions,hair.appearance,obj.cardMaterials,hair.pixels,encodeHairPNG));
for(const l of hair.nativeLayers){const reference=collectStyledCards(guides.filter(g=>g.group===l.name),[],{atlas:true,regions:obj.cardUVRegions});reference.name='HairLab '+l.name;assert.deepEqual(l.mesh,reference)}
for(const invalid of [{...obj,cardMaterials:{Crown:{roughness:.01}}},{...obj,cardUVRegions:{10000:[0,0,16,16]}},{...obj,cardUVRegions:{2:[1,1,2,2]}},{...obj,version:3,ownHead:{}},{...obj,cardMaterials:null},{...obj,cardUVRegions:null}]){
 await assert.rejects(parseHairProject(JSON.stringify(invalid),s.templateVertices,top));
}
state.rotations[s.jointMap.head*3+1]=.6;state.rotations[s.jointMap.head*3]=-.25;evaluate();
const posed=applyHairGeometry(hair,headVertices(s.vBind),headVertices(s.vOut));assert(posed.some((x,i)=>Math.abs(x-n[i])>.01));
const bodyNOM=nomBytes(s.vOut,top),combined=attachedHairNOM(hair,posed,{basePositions:n,baseNom:bodyNOM});
const legacyCombined=attachedHairNOM(legacy,posed,{basePositions:n,baseNom:bodyNOM});
assert.deepEqual(legacyCombined,appendTexturedHairNOM(bodyNOM,legacy.mesh,posed,legacy.png,legacy.appearance,{basePositions:n,opacityPNG:legacy.opacityPNG}));
let cursor=0;for(const l of hair.nativeLayers){assert.equal(l.start,cursor);assert.deepEqual(l.mesh.positions,hair.mesh.positions.subarray(l.start,l.end));cursor=l.end}
const d=new DataView(combined.buffer),scene=JSON.parse(new TextDecoder().decode(combined.subarray(72,72+Number(d.getBigUint64(32,true)))));assert.equal(scene.meshes.length,5);assert.equal(scene.images.length,8);
for(const m of scene.meshes.slice(1))assert(m.layers.some(l=>l.name==='HAIR POSE'));
const glb=attachedHairGLB(hair,posed).bytes,gv=new DataView(glb.buffer),nJSON=gv.getUint32(12,true),gj=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+nJSON)));
for(const m of gj.materials){const a=cardMaterialFor(hair.appearance,obj.cardMaterials,m.name);assert.equal(m.alphaCutoff,a.cutoff);assert.equal(m.pbrMetallicRoughness.roughnessFactor,a.roughness)}
const noLocal=await parseHairProject(JSON.stringify({...obj,hidden:['Crown','Back']}),s.templateVertices,top);assert.equal(noLocal.nativeLayers.length,1);assert(!Array.isArray(hairLocalMaterials(noLocal,null)));
if(process.env.POSEL_H43_NUMERIC_NOM)fs.writeFileSync(process.env.POSEL_H43_NUMERIC_NOM,combined);
console.log('PASS H43 authentic GNM local card exact UV/topology/pose, grouped actual materials, independent native layers and populated GLB material factors, legacy bytes exact; malformed metadata refused');
