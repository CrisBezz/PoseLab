import assert from 'node:assert/strict';
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {TriangleNearest} from '../Studio/own-rig.js';
import {makeGuide,collectCards} from '../Studio/hair-cards.js';
import {generateStrands,generateRenderStrands,MAX_RENDER_STRANDS} from '../HairLab/strands.js';
import {buildFibreGeometry,anchorRenderRoots,validateRenderSettings,DEFAULT_RENDER_SETTINGS,makeFibreRender,updateFibreRender} from '../HairLab/fibre-render.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),v=new Float32Array(raw.buffer,raw.byteOffset,17821*3),q=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(v,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();geo.computeVertexNormals();
const b=geo.boundingBox,center=b.getCenter(new T.Vector3());center.y=b.max.y-(b.max.y-b.min.y)*.28;
const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),guides=[];
for(let i=0;i<240;i++){
 const a=i*2.399963,u=.05+1.1*(i%37)/36,d=new T.Vector3(Math.sin(u)*Math.cos(a),Math.cos(u),Math.sin(u)*Math.sin(a));
 ray.set(center.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(mesh,false)[0];assert(hit);
 const n=hit.face.normal.clone();if(n.dot(d)<0)n.negate();const p=hit.point.clone().addScaledVector(n,.003),t=new T.Vector3(.013,-.045,.025);
 guides.push(makeGuide(i+1,'Crown',[p.toArray(),p.clone().addScaledVector(n,.015).addScaledVector(t,.5).toArray(),p.clone().addScaledVector(n,.021).add(t).toArray()],n.toArray(),{width:.035,taper:.4,twist:0,segments:12,arch:.16}))
}
const committed=JSON.stringify(guides),cards=collectCards(guides,[],{atlas:true});
const opts={density:32,samples:32,curl:.45,flyaways:.1};
const lighter=generateStrands(guides,opts),draft=generateRenderStrands(guides,opts,'draft',0);assert.deepEqual(lighter,draft);
const start=performance.now(),dense=generateRenderStrands(guides,opts,'fine',.7);
assert.equal(dense.length,MAX_RENDER_STRANDS);
const oldTip=dense.map(s=>s.points.at(-1).slice());const n=anchorRenderRoots(dense,guides,geo);assert(n>dense.length*.90);
assert(dense.every((s,i)=>s.points.at(-1).every((x,j)=>x===oldTip[i][j])));
const tree=new TriangleNearest(v,tri);for(let i=0;i<dense.length;i+=137){const h=tree.query(...dense[i].points[0]);assert(h.distance<.012)}
const data=buildFibreGeometry(dense);assert.equal(data.count,16384);assert.equal(data.triangles,16384*32*2);assert(data.bytes<40*1048576);
assert.equal(data.geo.attributes.position.count,16384*33*2);assert(data.geo.attributes.position.array.every(Number.isFinite));
assert(data.geo.index.array.every(i=>i<data.geo.attributes.position.count));
assert(data.geo.attributes.fiber.normalized&&data.geo.attributes.strandTangent.normalized);
assert.equal(JSON.stringify(guides),committed);assert.deepEqual(collectCards(guides,[],{atlas:true}).positions,cards.positions);
assert.deepEqual(validateRenderSettings({}),DEFAULT_RENDER_SETTINGS);
assert.throws(()=>validateRenderSettings({diameter:10}));assert.throws(()=>validateRenderSettings({quality:'max'}));
const fixture=makeFibreRender(guides.slice(0,3),{density:16},defaultAppearance(),{angle:0,elevation:52,key:100,fill:100,rim:100},{...DEFAULT_RENDER_SETTINGS,quality:'draft'},762,geo);
assert(fixture.castShadow&&fixture.receiveShadow&&fixture.customDepthMaterial);
const old=fixture.geometry;updateFibreRender(fixture,defaultAppearance(),{angle:90,elevation:52,key:100,fill:100,rim:100},{...DEFAULT_RENDER_SETTINGS,diameter:.5,shadow:false},762,true);assert(!fixture.castShadow&&!fixture.receiveShadow&&fixture.geometry===old&&fixture.material.uniforms.fiberDiameter.value===.0005);
console.log('PASS H8 unchanged original groom, dense rooted field, packed tapered strip indices, shadow depth material and independent render controls:',data.count,'fibres',n,'anchored,',data.triangles,'triangles,',(data.bytes/1048576).toFixed(2),'MiB,',Math.round(performance.now()-start),'ms cloud including numeric proof');
