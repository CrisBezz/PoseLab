import assert from 'node:assert/strict';
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {parseOwnOBJ,parseOwnGLB,parseOwnNOM} from '../Studio/own-mesh.js';
import {ownOBJ,ownNOM} from '../Studio/own-export.js';
import {buildPosedGLB} from '../Studio/posed-glb.js';
import {alignOwnHead,readOwnHead,serializeOwnHead} from '../HairLab/own-head.js';
import {createScalpBrush,createScalpMasks} from '../HairLab/scalp-masks.js';
import {createScalpRegions,fillScalpRegion} from '../HairLab/scalp-regions.js';
import {createHairSurface} from '../HairLab/card-shape.js';
import {scalpSampleAreas,measureScalpCoverage,repairScalpCoverage} from '../HairLab/scalp-coverage.js';
import {makeGuide,defaultStyle,collectCards,validateProject} from '../HairLab/cards.js';
const b=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),v=new Float32Array(b.buffer,b.byteOffset,17821*3),q=new Uint16Array(b.buffer,b.byteOffset+17821*12,17662*4);
// Deliberate stylised shape, non-GNM triangle/quad topology, reverse vertex
// identity, source centimetres and X-axis quarter-turn. The actual triangle
// points, not the original GNM indices, are the only reference surface.
const n=v.length/3,lines=['o Sculpted reference'];
for(let i=n-1;i>=0;i--){const x=v[i*3],y=v[i*3+1],z=v[i*3+2];lines.push('v '+[100*x*1.18+4,-100*z*.91,100*(y-1.6)].join(' '))}
for(let i=0;i<q.length;i+=4){const f=Array.from(q.slice(i,i+4),x=>n-x);if(i%8===0)lines.push('f '+[f[0],f[1],f[2]].join(' '),'f '+[f[0],f[2],f[3]].join(' '));else lines.push('f '+f.join(' '))}
const obj=lines.join('\n')+'\n';if(process.env.POSEL_OWN_HEAD_FIXTURE)fs.writeFileSync(process.env.POSEL_OWN_HEAD_FIXTURE,obj);
const original=parseOwnOBJ(obj,'sculpted-head.obj'),data=alignOwnHead(original,{height:.345,rx:-90});
assert.equal(data.positions.length,original.positions.length);assert.deepEqual(data.mesh.faceIndices,original.faceIndices);assert.deepEqual(data.mesh.faceOffsets,original.faceOffsets);
const serialized=serializeOwnHead(data),reopened=readOwnHead(serialized);assert.deepEqual(reopened.positions,data.positions);assert.deepEqual(reopened.triangles,data.triangles);assert.deepEqual(serializeOwnHead(reopened),serialized);
assert.throws(()=>readOwnHead({...serialized,positions:serialized.positions.slice(0,-8)}));
assert.throws(()=>readOwnHead({...serialized,faceIndices:'AAAAAA=='}));
assert.throws(()=>validateProject({format:'PoseLab HairLab',version:3,head:null,guides:[],hidden:[]}));
const native=parseOwnNOM(ownNOM(data.mesh,data.positions),'aligned.nom');assert.deepEqual(native.positions,data.positions);assert.deepEqual(native.faceIndices,data.mesh.faceIndices);
const obj2=parseOwnOBJ(new TextDecoder().decode(ownOBJ(data.mesh,data.positions)));assert.deepEqual(obj2.positions,data.positions);
const glb=parseOwnGLB(buildPosedGLB(data.mesh,data.positions).bytes);const native2=alignOwnHead(native,{height:.345}),glb2=alignOwnHead(glb,{height:.345});assert(native2.triangles.length===glb2.triangles.length);
const map=createScalpRegions(data.positions,data.positions,{arbitrary:true}),brush=createScalpBrush(data.positions,data.quads,data.triangles),surface=createHairSurface(data.positions,data.triangles),masks=createScalpMasks(map.vertexCount);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(data.positions,3));geo.setIndex(new T.BufferAttribute(data.triangles,1));geo.computeVertexNormals();const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),c=new T.Vector3(...map.center);
const scalpRay=(direction,offset)=>{const d=new T.Vector3(...direction).normalize();ray.set(c.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(mesh,false)[0];if(!hit)return null;const normal=new T.Vector3(...surface.closest(hit.point.toArray()).normal);return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray(),faceIndex:hit.faceIndex}};
const root=scalpRay([.15,1,.2],.002),top=scalpRay([.15,1,.2],0);
assert(surface.closest(root.point).distance<.00201);
const changed=brush.paint(masks,'density',{point:top.point,faceIndex:top.faceIndex,radius:.03,target:1,strength:1});assert(changed>10);assert(map.ids('custom',masks).length>10);
const g=makeGuide(1,'Crown',[root.point,root.point.map((x,i)=>x+root.normal[i]*.04)],root.normal,defaultStyle());
const filled=fillScalpRegion([g],map,brush,{regions:'custom',masks,spacing:.007,count:20,nextId:2,hidden:[],group:'Crown',scalpRay});assert(filled.added.length>0);
for(const h of filled.guides)assert(surface.closest(h.points[0]).distance<.003);
const area=scalpSampleAreas(data.positions,data.quads),repair=repairScalpCoverage(filled.guides,map,brush,{region:'crown',masks,reach:.007,count:10,area,scalpRay});
assert(repair.after.percent>=measureScalpCoverage(filled.guides,map,brush,{region:'crown',masks,reach:.007,area}).percent);
assert(collectCards(filled.guides).completeUV);
console.log('PASS own head OBJ/GLB/NOM source, mixed triangle/quad geometry',n,'vertices;', changed,'painted',filled.added.length,'new rooted guides; exact project, native and OBJ coordinates; custom fill and gap repair.');
