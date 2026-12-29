import assert from 'node:assert/strict';
import {Vector3} from '../Studio/vendor/three.module.js';
import {makeGuide} from '../HairLab/cards.js';
import {generateRenderStrands} from '../HairLab/strands.js';
import {bakeFibres,fibreBakePlan,FIBRE_FACE_BUDGET} from '../HairLab/fibre-bake.js';
import {buildFibreNOM,buildFibreGLB,fibreExportBudget} from '../HairLab/fibre-export.js';
import {defaultAppearance} from '../HairLab/appearance.js';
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

// H30 maximum cap with actual GNM scalp, all 16k paths at 32 sections.
const appearance=defaultAppearance();
const fullPlan=fibreBakePlan(groom,starter.strandSettings,{quality:'fine',segments:32,budget:2200000});
assert.equal(fullPlan.count,16384);assert.equal(fullPlan.faces,2129920);assert(!fullPlan.limited);
for(const budget of [360000,1000000,1800000,2200000]){
 const p=fibreBakePlan(groom,starter.strandSettings,{quality:'fine',segments:32,budget});assert(p.faces<=budget);
 const estimated=fibreExportBudget(p,true);assert(estimated.glb<128*1024*1024&&estimated.nom<128*1024*1024);
}
assert.throws(()=>fibreBakePlan(groom,starter.strandSettings,{budget:999999999}),/Invalid/);
const colored=bakeFibres(source,opts,{...config,appearance,rootBlend:0,compact:true});
const compactPlain=bakeFibres(source,opts,{...config,compact:true});assert.deepEqual(colored.positions,compactPlain.positions);assert.deepEqual(colored.faceIndices,compactPlain.faceIndices);assert.equal(colored.colors.length,m.plan.vertices*4);
const expected=new T.Color(appearance.base).lerp(new T.Color(appearance.highlight),(.07+.55*Math.round(strands.find(s=>s.group===colored.groups[0]).colorFactor*255)/255)*appearance.highlightStrength);
for(let i=0;i<3;i++){const k=['r','g','b'][i];assert.equal(colored.colors[i],Math.round(expected[k]*.48*255));assert.equal(colored.colors[(84-4)*4+i],Math.round(expected[k]*255));}
const colourNom=buildFibreNOM(colored,{roughness:appearance.roughness}),colourGLB=buildFibreGLB(colored,{roughness:appearance.roughness});
function parseNOM(raw){const dv=new DataView(raw.buffer);return {j:JSON.parse(new TextDecoder().decode(raw.subarray(72,72+Number(dv.getBigUint64(32,true))))),at:Number(dv.getBigUint64(40,true))};}
function parseGLB(raw){const dv=new DataView(raw.buffer),n=dv.getUint32(12,true);return {j:JSON.parse(new TextDecoder().decode(raw.subarray(20,20+n))),at:28+n};}
const np=parseNOM(colourNom),gp=parseGLB(colourGLB.bytes),rgbm=np.j.meshes[0].colors;
assert.equal(rgbm.type,'u8rgbm');assert.equal(rgbm.count,colored.plan.vertices);assert.deepEqual(colourNom.subarray(np.at+rgbm.offset,np.at+rgbm.offset+rgbm.length),colored.colors);
assert.deepEqual(np.j.materials[0].color,[1,1,1]);assert.equal(np.j.materials[0].roughness,appearance.roughness);
for(let i=0;i<gp.j.meshes[0].primitives.length;i++){const f=gp.j.meshes[0].primitives[i],ca=gp.j.accessors[f.attributes.COLOR_0],cv=gp.j.bufferViews[ca.bufferView],count=colored.groupStarts[i+1]-colored.groupStarts[i];
 assert(ca.normalized&&ca.componentType===5121&&ca.type==='VEC4');assert.equal(ca.count,count);
 assert.deepEqual(colourGLB.bytes.subarray(gp.at+cv.byteOffset,gp.at+cv.byteOffset+cv.byteLength),colored.colors.subarray(colored.groupStarts[i]*4,colored.groupStarts[i+1]*4));
 const ia=gp.j.accessors[f.indices],iv=gp.j.bufferViews[ia.bufferView],ix=new Uint32Array(colourGLB.bytes.buffer,gp.at+iv.byteOffset,ia.count);assert(ix.every(index=>index<count));
}
assert.deepEqual(gp.j.materials[0].pbrMetallicRoughness.baseColorFactor,[1,1,1,1]);
const plainMesh=bakeFibres(source,opts,{...config,compact:true});assert.equal(parseNOM(buildFibreNOM(plainMesh)).j.meshes[0].colors,undefined);assert.equal(parseGLB(buildFibreGLB(plainMesh).bytes).j.meshes[0].primitives[0].attributes.COLOR_0,undefined);
const full=bakeFibres(groom,starter.strandSettings,{quality:'fine',segments:32,budget:2200000,diameter:.24,coverage:.7,headGeometry:geo,appearance,compact:true});
assert.equal(full.plan.count,16384);assert.equal(full.plan.faces,2129920);assert(full.plan.anchored>full.plan.count*.95);assert(full.positions.every(Number.isFinite));assert(full.colors.every((x,i)=>i%4!==3||x===255));
const fullNOM=buildFibreNOM(full),fullGLB=buildFibreGLB(full);assert.equal(fullGLB.vertexCount,2162688);assert.equal(fullGLB.triangleCount,4259840);
assert(fullGLB.bytes.length<128*1024*1024&&fullNOM.length<128*1024*1024);
if(process.env.POSEL_FIBRE_FULL_NOM_FIXTURE)fs.writeFileSync(process.env.POSEL_FIBRE_FULL_NOM_FIXTURE,fullNOM);
console.log('PASS full actual GNM maximum coloured bake',full.plan.count,'fibres',full.plan.faces,'quads',fullGLB.vertexCount,'verts; NOM',fullNOM.length,'bytes; GLB',fullGLB.bytes.length,'bytes');
