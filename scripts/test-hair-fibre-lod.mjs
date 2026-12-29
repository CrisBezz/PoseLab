import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide} from '../HairLab/cards.js';
import {generateRenderStrands} from '../HairLab/strands.js';
import {defaultAppearance} from '../HairLab/appearance.js';
import {makeFibreRender,DEFAULT_RENDER_SETTINGS} from '../HairLab/fibre-render.js';
import {createFibreLOD,fibreLODOrder,applyFibreLOD} from '../HairLab/fibre-lod.js';

const lod=createFibreLOD();
assert.equal(lod.level,2);lod.project(339);assert.equal(lod.level,1);lod.project(411);assert.equal(lod.level,1);lod.project(421);assert.equal(lod.level,2);
lod.project(159);assert.equal(lod.level,0);lod.project(199);assert.equal(lod.level,0);lod.project(211);assert.equal(lod.level,1);
lod.project(600);
let t=100;
for(let i=0;i<12;i++)lod.frame(t+=40);
assert.equal(lod.level,2);
lod.frame(t+=40);assert.equal(lod.level,1);
for(let i=0;i<24+12;i++)lod.frame(t+=50);
assert.equal(lod.level,0);
for(let i=0;i<100;i++){lod.frame(t+=16);lod.idle()}
assert.equal(lod.level,0); // no idle frame counting
for(let i=0;i<100;i++)lod.frame(t+=16);
assert.equal(lod.level,1);
for(let i=0;i<105;i++)lod.frame(t+=16);
assert.equal(lod.level,2);
lod.reset();lod.frame(10);for(let i=0;i<10;i++)lod.frame(11+i*40);lod.frame(9999);assert.equal(lod.level,2);

const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),v=new Float32Array(raw.buffer,raw.byteOffset,17821*3),q=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(v,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();geo.computeVertexNormals();
const b=geo.boundingBox,center=b.getCenter(new T.Vector3());center.y=b.max.y-(b.max.y-b.min.y)*.28;
const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),guides=[];
for(let i=0;i<48;i++){
 const a=i*2.399963,u=.05+1.1*(i%37)/36,d=new T.Vector3(Math.sin(u)*Math.cos(a),Math.cos(u),Math.sin(u)*Math.sin(a));
 ray.set(center.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(mesh,false)[0];assert(hit);
 const n=hit.face.normal.clone();if(n.dot(d)<0)n.negate();const p=hit.point.clone().addScaledVector(n,.003),t=new T.Vector3(.013,-.045,.025);
 guides.push(makeGuide(i+1,i%2?'Crown':'Back',[p.toArray(),p.clone().addScaledVector(n,.015).addScaledVector(t,.5).toArray(),p.clone().addScaledVector(n,.021).add(t).toArray()],n.toArray(),{width:.035,taper:.4,twist:0,segments:40,arch:.16}))
}
const options={density:24,samples:20,layerOverrides:{Back:{density:6}}},render={...DEFAULT_RENDER_SETTINGS,quality:'studio'};
const before=JSON.stringify(guides),strands=generateRenderStrands(guides,options,render.quality,render.coverage),strandsBefore=JSON.stringify(strands),order=fibreLODOrder(strands);
assert.equal(JSON.stringify(strands),strandsBefore);
for(const l of order.levels){const prefix=order.ordered.slice(0,l.count);assert.equal(new Set(prefix.map(s=>s.guideId)).size,guides.length);assert.equal(l.triangles,prefix.reduce((n,s)=>n+(s.points.length-1)*2,0))}
for(const g of guides){ const total=strands.filter(s=>s.guideId===g.id).length;const quarter=order.ordered.slice(0,order.levels[0].count).filter(s=>s.guideId===g.id).length;assert(Math.abs(quarter-total*.25)<=1)}
const a=defaultAppearance(),lights={angle:0,elevation:52,key:100,fill:100,rim:100},fibre=makeFibreRender(guides,options,a,lights,render,760,geo,{},true),manual=makeFibreRender(guides,options,a,lights,render,760,geo);
const data=fibre.geometry,index=data.index.array,positions=data.attributes.position.array,shadow=fibre.customDepthMaterial;
const frozenIndex=index.slice(),frozenPositions=positions.slice();
for(const level of [0,1,2,1,0,2]){
 applyFibreLOD(fibre,level);assert.equal(data.drawRange.count,fibre.userData.fibreLOD.levels[level].triangles*3);
 assert.equal(fibre.geometry,data);assert.equal(fibre.customDepthMaterial,shadow);
 assert.deepEqual(index,frozenIndex);assert.deepEqual(positions,frozenPositions);
}
assert.equal(fibre.userData.fibreStats.count,manual.userData.fibreStats.count);
assert.equal(fibre.userData.fibreStats.bytes,manual.userData.fibreStats.bytes);
assert.equal(fibre.userData.fibreStats.anchored,manual.userData.fibreStats.anchored);
assert.deepEqual(fibre.userData.fibreLOD.levels.map(l=>l.count),order.levels.map(l=>l.count));assert.equal(JSON.stringify(guides),before);
assert(!manual.userData.fibreLOD);
console.log('PASS H40 consecutive timing hysteresis, projected-size bands, same real GNM geometry/index/attributes and shadow owner; actual nested drawing budgets',fibre.userData.fibreLOD.levels.map(l=>[l.count,l.triangles]),'all 48 guide roots represented, author data exact');
