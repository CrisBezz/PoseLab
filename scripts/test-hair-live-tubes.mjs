import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide} from '../HairLab/cards.js';
import {bakeFibres} from '../HairLab/fibre-bake.js';
import {buildLiveFibreNOM,liveTubePlan} from '../HairLab/live-fibre-tubes.js';
import {defaultAppearance} from '../HairLab/appearance.js';
import {STARTER_STYLES,buildStarterStyle} from '../HairLab/starter-styles.js';
const a=makeGuide(1,'Crown',[[.02,1.7,.02],[.03,1.75,.06],[.02,1.70,.12]],[0,1,0]),b=makeGuide(2,'Sides',[[.07,1.7,.02],[.08,1.74,.06],[.08,1.70,.12]],[1,0,0]);
const src=[a,b],opts={density:2,samples:20,curl:.4},config={quality:'draft',diameter:.42,coverage:.7,appearance:defaultAppearance()};
function read(bytes){const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);return {j:JSON.parse(new TextDecoder().decode(bytes.subarray(72,72+Number(d.getBigUint64(32,true))))),at:Number(d.getBigUint64(40,true))}}
function children(j){return j.scene.flatMap(n=>n.children).sort((a,b)=>a.mesh-b.mesh)}
const original=JSON.stringify(src),r=buildLiveFibreNOM(src,opts,config,128),{j,at}=read(r.bytes),baked=bakeFibres(src,opts,{...config,segments:12,strandCap:128});
assert.equal(r.count,12);assert.equal(r.groupCount,2);assert.deepEqual(j.scene.map(n=>n.name),["Sides","Crown"]);assert.deepEqual(j.scene.map(n=>n.children.length),[6,6]);assert.equal(j.scene.filter(n=>n.selected_main).length,1);assert.equal(j.meshes.length,r.count);assert.deepEqual(r.bytes,buildLiveFibreNOM(src,opts,config,128).bytes);assert.equal(JSON.stringify(src),original);
for(let k=0;k<r.count;k++){
 const m=j.meshes[k],n=children(j)[k],c=m.config_tube,root=new T.Vector3(...n.matrix.slice(12,15));assert.equal(n.mesh,k);assert(n.name.startsWith(baked.groups[baked.faceGroups[k*baked.plan.faces/baked.plan.count]]+" fibre "));assert(j.scene.find(g=>g.children.includes(n)).name===baked.groups[baked.faceGroups[k*baked.plan.faces/baked.plan.count]]);assert.equal(m.mesh_type,'tube');assert.equal(c.radiuses.length,13);assert.equal(c.curve.points.length,13);assert(c.cap_start&&c.cap_end);assert(c.radiuses.at(-1)<.10*c.radiuses[0]);
 const buf=new Float32Array(r.bytes.buffer,r.bytes.byteOffset+at+m.vertices.offset,m.vertices.count*3);
 for(let i=0;i<13;i++){
  const points=Array.from({length:4},(_,u)=>new T.Vector3().fromArray(baked.positions,(k*52+i*4+u)*3));
  const center=points.reduce((acc,p)=>acc.add(p),new T.Vector3()).multiplyScalar(.25),rad=points.reduce((n,p)=>n+p.distanceTo(center),0)/4;
  assert(new T.Vector3(...c.curve.points[i]).add(root).distanceTo(center)<1e-8);
  assert(Math.abs(c.radiuses[i]-rad)<1e-9);
  for(let u=0;u<6;u++){const p=new T.Vector3().fromArray(buf,(i*6+u)*3);assert(Math.abs(p.distanceTo(new T.Vector3(...c.curve.points[i]))-rad)<1e-8);}
 }
}
const hidden=buildLiveFibreNOM(src,opts,{...config,hidden:['Sides']},128);assert.equal(hidden.count,6);assert.deepEqual(read(hidden.bytes).j.scene.map(n=>n.name),['Crown']);
assert.throws(()=>liveTubePlan(src,opts,config,999),/Invalid/);
console.log('PASS exact sampled centres and taper, unique live objects, cache rings, deterministic and hidden groups');
// Actual canonical GNM scalp and authored starter.
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),positions=new Float32Array(raw.buffer,raw.byteOffset,17821*3),quads=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,q=0;i<quads.length;i+=4,q+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],q);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster();
function scalpRay(d,offset){const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray()}}
const starter=STARTER_STYLES.find(s=>s.id==='coils'),groom=buildStarterStyle(starter.id,{scalpRay,scale:size.y/.345});
const dense=buildLiveFibreNOM(groom,starter.strandSettings,{...config,quality:'fine',headGeometry:geo},2048);
assert.equal(dense.count,2048);assert(dense.limited);assert.equal(children(read(dense.bytes).j).length,2048);
console.log('PASS actual GNM coils',dense.count,'live tubes',dense.bytes.length,'bytes');
const trial=buildLiveFibreNOM(groom,starter.strandSettings,{...config,quality:'draft',headGeometry:geo},128);
const groups=new Set(read(trial.bytes).j.scene.map(n=>n.name));
assert.deepEqual(groups,new Set(groom.map(g=>g.group)),'trial sample distributed across all visible scalp regions');
assert.equal(children(read(trial.bytes).j).length,128);assert.deepEqual(children(read(trial.bytes).j).map(n=>n.mesh),Array.from({length:128},(_,i)=>i));
console.log('PASS 128-object trial across entire groom', read(trial.bytes).j.scene.map(n=>[n.name,n.children.length]));
if(process.env.LIVE_TUBE_FIXTURE)fs.writeFileSync(process.env.LIVE_TUBE_FIXTURE,trial.bytes);
