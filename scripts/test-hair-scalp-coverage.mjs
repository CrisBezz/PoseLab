import assert from 'node:assert/strict';
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {TriangleNearest} from '../Studio/own-rig.js';
import {MAX_GUIDES,collectCards} from '../Studio/hair-cards.js';
import {createScalpBrush,createScalpMasks,guideArcLength,trimGrowGuide} from '../HairLab/scalp-masks.js';
import {createScalpRegions} from '../HairLab/scalp-regions.js';
import {buildStarterStyle} from '../HairLab/starter-styles.js';
import {measureScalpCoverage,repairScalpCoverage,scalpSampleAreas} from '../HairLab/scalp-coverage.js';
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),v=new Float32Array(raw.buffer,raw.byteOffset,17821*3),q=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
const map=createScalpRegions(v),brush=createScalpBrush(v,q),geo=new T.BufferGeometry(),c=new T.Vector3(...map.center);
geo.setAttribute('position',new T.BufferAttribute(v,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeVertexNormals();geo.computeBoundingBox();
const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),tree=new TriangleNearest(v,tri);
const scalpRay=(direction,offset)=>{const d=new T.Vector3(...direction).normalize();ray.set(c.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(mesh,false)[0];if(!hit)return null;const n=hit.face.normal.clone().normalize();if(n.dot(hit.point.clone().sub(c))<0)n.negate();return {point:hit.point.clone().addScaledVector(n,offset).toArray(),normal:n.toArray(),faceIndex:hit.faceIndex}};
const area=scalpSampleAreas(v,q),masks=createScalpMasks(map.vertexCount);
assert(area.some(x=>x>0)&&Array.from(area).every(x=>Number.isFinite(x)&&x>=0));
const starter=buildStarterStyle('curlycrop',{scalpRay});
assert(starter.length>180);
const short=starter.filter((g,i)=>i%3===0).map(g=>trimGrowGuide(g,.28)),frozen=JSON.stringify(short);
// Authentic reduced-density short groom, protect a narrow crown parting using
// actual geodesic paint, then inspect repair in the crown only.
const protectedHit=scalpRay([0,1,0],0);
brush.paint(masks,'density',{...protectedHit,radius:.027,target:0,strength:1});
const options={region:'crown',reach:.007,count:80,masks,area,scalpRay};
const before=measureScalpCoverage(short,map,brush,options);
assert(before.percent<75&&before.samples>100);
const repair=repairScalpCoverage(short,map,brush,options);
assert(repair.added.length>10);
assert(repair.after.percent>=before.percent+15,[before.percent,repair.after.percent]);
assert.equal(JSON.stringify(short),frozen);
assert.deepEqual(repair.guides.slice(0,short.length),short);
assert(repair.guides.slice(0,short.length).every((g,i)=>g===short[i]));
const eligible=map.ids('crown',masks).filter(i=>masks.density[i]>=.48).map(i=>brush.point(i));
for(const g of repair.guides.slice(short.length)){
 assert(tree.query(...g.points[0]).distance<.003);
 assert(Math.min(...eligible.map(p=>Math.hypot(...p.map((x,i)=>x-g.points[0][i]))))<.0036);
 assert(brush.sample(masks,g.points[0],'density')>=.48);
 const source=short.find(h=>h.id===repair.changed.find(x=>x.id===g.id).source);assert(source);
 assert.equal(g.group,source.group);assert.equal(g.width,source.width);
 assert(Math.abs(guideArcLength(g)-guideArcLength(source))<1e-10);
}
assert.deepEqual(repair,repairScalpCoverage(short,map,brush,options));
assert(measureScalpCoverage(repair.guides,map,brush,options).percent===repair.after.percent);
assert.equal(measureScalpCoverage(short,map,brush,{...options,region:'custom'}).samples,0);
assert.equal(repairScalpCoverage(short,map,brush,{...options,region:'custom'}).added.length,0);
assert.throws(()=>repairScalpCoverage(short,map,brush,{...options,hidden:['Crown'],activeGroup:'Crown'}),/Show/);
assert(repairScalpCoverage(short,map,brush,{...options,activeGroup:'Crown',count:20}).guides.slice(short.length).every(g=>g.group==='Crown'));
const nearly=Array.from({length:MAX_GUIDES-1},(_,i)=>({...short[0],id:i+1}));
const cap=repairScalpCoverage(nearly,map,brush,options);assert(cap.added.length<=1&&cap.guides.length<=MAX_GUIDES);
const symmetric=repairScalpCoverage(short,map,brush,{...options,masks:createScalpMasks(map.vertexCount),region:'left',count:40,symmetry:true});
assert(symmetric.added.length>=2);
const partners=symmetric.guides.slice(short.length);for(let i=0;i<partners.length;){const a=partners[i++];if(Math.abs(a.points[0][0]-map.center[0])<=.007*.55)continue;const b=partners[i++];assert(b);assert(Math.abs(a.points[0][0]+b.points[0][0]-2*map.center[0])<.009);assert.equal(a.group,b.group);}
assert(collectCards(repair.guides,[],{atlas:true}).completeUV);
console.log('PASS authentic GNM short curly crop',short.length,'original guides',repair.added.length,'added; crown area root support',before.percent.toFixed(2),'→',repair.after.percent.toFixed(2),'%;',before.unsupported,'→',repair.after.unsupported,'samples; exact existing guides/local lengths/root bounds, protected masks, deterministic, active layer, symmetry',symmetric.added.length,'and cap');
