import assert from 'node:assert/strict';
import {Vector3} from '../Studio/vendor/three.module.js';
import {makeGuide} from '../HairLab/cards.js';
import {generateRenderStrands} from '../HairLab/strands.js';
import {bakeFibres,fibreBakePlan,FIBRE_FACE_BUDGET} from '../HairLab/fibre-bake.js';
import {ownNOM} from '../Studio/own-export.js';
import {buildPosedGLB} from '../Studio/posed-glb.js';
const a=makeGuide(1,'Crown',[[.02,1.7,.02],[.03,1.75,.06],[.02,1.70,.12]],[0,1,0]),b=makeGuide(2,'Sides',[[.07,1.7,.02],[.08,1.74,.06],[.08,1.70,.12]],[1,0,0]);
const source=[a,b],opts={density:2,samples:20,curl:.4},config={quality:'draft',segments:20,diameter:.42,coverage:.7};
const frozen=JSON.stringify(source),m=bakeFibres(source,opts,config);
assert.equal(m.plan.count,12);assert.equal(m.plan.faces,984);assert.equal(m.plan.vertices,1008);
assert.deepEqual(m,bakeFibres(source,opts,config));assert.equal(JSON.stringify(source),frozen);
assert.equal(fibreBakePlan(720,{density:32},{quality:'fine',segments:32}).limited,true);
assert(fibreBakePlan(720,{density:32},{quality:'fine',segments:32}).faces<=FIBRE_FACE_BUDGET);
const strands=generateRenderStrands(source,opts,'draft',.7),map=new Map(strands.filter(s=>s.index===0).map(s=>[s.guideId,s]));
const p=i=>new Vector3().fromArray(m.positions,i*3);
for(let k=0;k<2;k++){const s=map.get(source[k].id);for(let i=0;i<=20;i++){const c=new Vector3();for(let j=0;j<4;j++)c.add(p(k*84+i*4+j));c.multiplyScalar(.25);assert(c.distanceTo(new Vector3(...s.points[i]))<2e-7,'actual generated centreline');}}
const edges=new Map();
for(let f=0;f<m.faceGroups.length;f++){const face=m.faceIndices.subarray(f*4,f*4+4);for(let j=0;j<4;j++){const a=face[j],b=face[(j+1)%4],key=[Math.min(a,b),Math.max(a,b)].join(':'),edge=edges.get(key)||[0,0];edge[0]++;edge[1]+=a<b?1:-1;edges.set(key,edge)}for(const [a,b,c] of [[face[0],face[1],face[2]],[face[0],face[2],face[3]]])assert(p(b).sub(p(a)).cross(p(c).sub(p(a))).lengthSq()>1e-23);}
for(const v of edges.values())assert.deepEqual(v,[2,0]);
const wide=bakeFibres(source,opts,{...config,diameter:.84}),q=i=>new Vector3().fromArray(wide.positions,i*3);assert(Math.abs(q(0).distanceTo(q(2))/p(0).distanceTo(p(2))-2)<.002);
assert.deepEqual(bakeFibres(source,opts,{...config,hidden:['Sides']}).groups,['Crown']);
const mixed=bakeFibres(source,{...opts,layerOverrides:{Crown:{density:4}}},config);assert.equal(mixed.plan.count,18);assert.equal(mixed.faceGroups.filter(i=>i===mixed.groups.indexOf('Crown')).length,12*82);
const nom=ownNOM(m,m.positions),dv=new DataView(nom.buffer),header=JSON.parse(new TextDecoder().decode(nom.slice(72,72+Number(dv.getBigUint64(32,true))))).meshes[0];assert.equal(header.count_face,m.plan.faces);assert.equal(header.count_vertex,m.plan.vertices);assert.equal(header.count_uv,0);
const glb=buildPosedGLB(m,m.positions);assert.equal(glb.triangleCount,m.plan.faces*2);assert.equal(glb.vertexCount,m.plan.vertices);
console.log('PASS actual seeded centreline solid tubes, deterministic closed topology, exact diameter, hidden groups, bounded budget, native NOM quad and GLB triangle counts');
// Real GNM head and original HairLab artist starter, no synthetic scalp.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {STARTER_STYLES,buildStarterStyle} from '../HairLab/starter-styles.js';
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),positions=new Float32Array(raw.buffer,raw.byteOffset,17821*3),quads=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster();
function scalpRay(d,offset){const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray()}}
const starter=STARTER_STYLES.find(s=>s.id==='coils'),groom=buildStarterStyle(starter.id,{scalpRay,scale:size.y/.345});
const dense=bakeFibres(groom,starter.strandSettings,{quality:'fine',segments:8,diameter:.24,coverage:.7,headGeometry:geo});
assert(dense.plan.limited&&dense.plan.count>10000&&dense.plan.faces<=FIBRE_FACE_BUDGET);assert(dense.plan.anchored>dense.plan.count*.95);
assert(dense.positions.every(Number.isFinite)&&dense.faceIndices.every(i=>i<dense.plan.vertices));
const native=ownNOM(dense,dense.positions),binary=buildPosedGLB(dense,dense.positions);
assert.equal(binary.vertexCount,dense.plan.vertices);assert.equal(binary.triangleCount,dense.plan.faces*2);
console.log('PASS actual GNM coils dense bake',groom.length,'guides',dense.plan.count,'fibres',dense.plan.faces,'quads, NOM',native.length,'bytes, GLB',binary.bytes.length,'bytes');
