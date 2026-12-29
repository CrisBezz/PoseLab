import assert from 'node:assert/strict';
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,mirrorGuide,reRoot,validateGuide} from '../Studio/hair-cards.js';
import {createScalpBrush,createScalpMasks,guideArcLength,trimGrowGuide} from '../HairLab/scalp-masks.js';
import {createScalpRegions,fillScalpRegion} from '../HairLab/scalp-regions.js';
import {pairSymmetricGuides,symmetryDrivers,reflectPoint,reflectDelta,resampleControlValues,reflectedFreeEdit} from '../HairLab/guide-symmetry.js';
const g=(id,x,z=0,group='Crown')=>makeGuide(id,group,[[x,0,z],[x,.04,z],[x,.08,z+.02]],[Math.sign(x)||1,0,0]);
let a=g(1,.06),b=g(2,-.0605),far=g(3,-.06,.04),centre=g(4,0),other=g(5,-.06,0,'Back'),other2=g(6,.06,0,'Back'),wrong=g(7,.01,.09);
const pairs=pairSymmetricGuides([a,b,far,centre,other,other2,wrong],0,{hidden:['Back']});
assert.deepEqual([...pairs.entries()],[[1,2],[2,1]]);
assert.equal(pairSymmetricGuides([a,b,g(8,-.06)],0).size,0,'nearly identical roots are ambiguous');
const w=new Map([[1,[0,.5,1]],[2,[0,.8,.8]],[3,[0,1,.6]]]);
assert.deepEqual(symmetryDrivers(w,pairs,2).map(x=>[x.source,x.partner]),[[2,1],[3,undefined]]);
assert.deepEqual(symmetryDrivers(w,pairs).map(x=>[x.source,x.partner]),[[1,2],[3,undefined]]);
assert.deepEqual(symmetryDrivers(new Map([[2,.5],[1,.5]]),pairs),[{source:1,partner:2,weight:.5}]);
const next=validateGuide({...a,points:a.points.map((p,i)=>i?[p[0]+i*.01,p[1]+i*.02,p[2]-i*.01]:p)});
const moved=reflectedFreeEdit(a,next,b);assert.deepEqual(moved[0],b.points[0]);
for(let i=1;i<a.points.length;i++)assert(Math.hypot(...moved[i].map((v,k)=>v-b.points[i][k]-reflectDelta(next.points[i].map((v,j)=>v-a.points[i][j]))[k]))<1e-12);
assert.deepEqual(resampleControlValues([0,1],3),[0,.5,1]);
// Actual GNM surface projection and mirrored regional fill.
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),v=new Float32Array(raw.buffer,raw.byteOffset,17821*3),q=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
const map=createScalpRegions(v,v),brush=createScalpBrush(v,q),geo=new T.BufferGeometry(),c=new T.Vector3(...map.center);geo.setAttribute('position',new T.BufferAttribute(v,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();geo.computeVertexNormals();
const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),centerX=(geo.boundingBox.min.x+geo.boundingBox.max.x)/2;
const scalpRay=(direction,offset)=>{const d=new T.Vector3(...direction).normalize();ray.set(c.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(mesh,false)[0];if(!hit)return null;const n=hit.face.normal.clone().normalize();if(n.dot(hit.point.clone().sub(c))<0)n.negate();return {point:hit.point.clone().addScaledVector(n,offset).toArray(),normal:n.toArray(),faceIndex:hit.faceIndex}};
let hit=scalpRay([.7,.8,.3],.002);a=makeGuide(1,'Crown',[hit.point,hit.point.map((x,j)=>x+hit.normal[j]*.045),hit.point.map((x,j)=>x+hit.normal[j]*.09)],hit.normal);
const m=mirrorGuide(a,2,centerX);hit=scalpRay(new T.Vector3(...m.points[0]).sub(c).toArray(),.002);b=reRoot(m,2,hit.point,hit.normal);
assert.equal(pairSymmetricGuides([a,b],centerX).get(1),2);
const filled=fillScalpRegion([a,b],map,brush,{scalpRay,regions:'left',spacing:.008,count:100,nextId:3,symmetry:true,centerX});
const many=filled.guides,matched=pairSymmetricGuides(many,centerX);
assert(matched.size>=many.length*.8,{matched:matched.size,all:many.length});
for(const [source,partner] of matched){assert.equal(matched.get(partner),source);const x=many.find(g=>g.id===source),y=many.find(g=>g.id===partner);assert.equal(x.group,y.group);assert(Math.hypot(...reflectPoint(x.points[0],centerX).map((v,k)=>v-y.points[0][k]))<=.012)}
for(const g of [a,b]){const shrunk=trimGrowGuide(g,.5);assert.deepEqual(shrunk.points[0],g.points[0]);assert(Math.abs(guideArcLength(shrunk)/guideArcLength(g)-.5)<1e-8)}
console.log('PASS H35 exact mirrored deltas, protected roots, ambiguity/hidden/incompatible roots, single overlap driver and real GNM mirrored root pairing',matched.size,'/',many.length);
