import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import fs from 'node:fs';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,validateGuide,collectCards,defaultStyle} from '../Studio/hair-cards.js';
import {TriangleNearest} from '../Studio/own-rig.js';
import {buildStarterStyle} from '../HairLab/starter-styles.js';
import {createScalpMasks,validateScalpMasks,serializeScalpMasks,maskColors,createScalpBrush,trimGrowGuide,guideArcLength,applyScalpMasks} from '../HairLab/scalp-masks.js';
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const near=(a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps,`${a} != ${b}`);
// Two disconnected sheets 0.5mm apart: a real picked surface cannot
// contaminate the other sheet, even though all vertices are within radius.
const p=[0,0,0,.01,0,0,.01,.01,0,0,.01,0,0,0,.0005,.01,0,.0005,.01,.01,.0005,0,.01,.0005];
const b=createScalpBrush(p,[0,1,2,3,4,5,6,7]),m=createScalpMasks(8);
assert.equal(serializeScalpMasks(m),null);
assert.equal(b.paint(m,'density',{point:[.005,.005,0],faceIndex:0,radius:.025,target:0,strength:1}),4);
assert(m.density.slice(0,4).every(x=>x<.5)&&m.density.slice(4).every(x=>x===.5));
assert(m.length.every(x=>x===.5));
assert(b.sample(m,[.005,.005,0],'density')<.5);
assert.equal(b.sample(m,[.005,.005,.0005],'density'),.5);
const packed=serializeScalpMasks(m);assert(packed.density&&!packed.length);assert.deepEqual(validateScalpMasks(packed,8),m);assert.throws(()=>validateScalpMasks(packed,9));assert.throws(()=>validateScalpMasks({...packed,density:'//////////8='},8));assert(maskColors(m,'density').length===24);
const style={...defaultStyle(),width:.035};
const g=makeGuide(17,'Crown',[[0,0,0],[.03,0,0],[.03,.04,0]],[0,1,0],style);
const short=trimGrowGuide(g,.5),long=trimGrowGuide(g,1.5);near(guideArcLength(short),.035);near(guideArcLength(long),.105);assert.deepEqual(short.points.slice(0,2),g.points.slice(0,2));assert.deepEqual(long.points.slice(0,3),g.points);assert.equal(long.id,g.id);
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz'));
const positions=new Float32Array(raw.buffer,raw.byteOffset,17821*3),quads=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();
const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),tree=new TriangleNearest(positions,tri);
function scalpRay(d,offset){
 const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;
 const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray(),faceIndex:hit.faceIndex}
}
const started=performance.now(),brush=createScalpBrush(positions,quads),masks=createScalpMasks(brush.vertexCount);
const all=buildStarterStyle('sidepart',{scalpRay,scale:size.y/.345}),guides=all.slice(0,100),copy=structuredClone(guides);
const crown=scalpRay([.1,1,.1],0),back=scalpRay([0,.25,-1],0);
const strokes=brush.paint(masks,'length',{...crown,target:0,radius:.055,strength:1});
assert(strokes>20&&brush.sample(masks,crown.point,'length')<.1&&brush.sample(masks,back.point,'length')===.5);
assert.equal(brush.sample(masks,crown.point,'density'),.5);
brush.paint(masks,'length',{...back,target:1,radius:.04,strength:.8});
const edited=applyScalpMasks(guides,masks,brush,{applyDensity:false,nextId:500});
assert(edited.changed.length>0&&edited.changed.length<guides.length);
assert(edited.guides.some((g,i)=>guideArcLength(g)<guideArcLength(guides[i])-.001));
for(const [i,g] of edited.guides.entries()){
 assert.deepEqual(g.points[0],guides[i].points[0]);assert.equal(g.id,guides[i].id);validateGuide(g);
 if(!edited.changed.includes(g.id))assert.deepEqual(g,guides[i]);
}
assert.deepEqual(guides,copy);
const data=collectCards(edited.guides,[],{atlas:true});
assert(data.completeUV&&data.positions.every(Number.isFinite));
const compact=serializeScalpMasks(masks);assert.deepEqual(validateScalpMasks(JSON.parse(JSON.stringify(compact)),brush.vertexCount),masks);
assert(compact.length.length<24000);
assert(brush.paint(masks,'density',{...crown,radius:.065,target:0,strength:1})>0);
const keep=applyScalpMasks(guides,masks,brush,{applyLength:false,remove:false,nextId:500});
assert.deepEqual(keep.guides,guides);
const removed=applyScalpMasks(guides,masks,brush,{applyLength:false,remove:true,nextId:500,protectedIds:[guides[0].id],hidden:['Fringe']});
assert(removed.removed.length>0);assert(removed.guides.some(g=>g.id===guides[0].id));assert(removed.removed.every(id=>guides.find(g=>g.id===id).group!=='Fringe'));
const plus=createScalpMasks(brush.vertexCount);
brush.paint(plus,'density',{...crown,radius:.064,target:1,strength:1});
const grown=applyScalpMasks(guides,plus,brush,{applyLength:false,nextId:500,maxGuides:120});
assert(grown.added.length>0&&grown.guides.length<=120);assert.deepEqual(grown.guides.slice(0,guides.length),guides);
assert.deepEqual(grown,applyScalpMasks(guides,plus,brush,{applyLength:false,nextId:500,maxGuides:120}));
for(const h of grown.guides.slice(guides.length)){assert(h.id>=500);assert(tree.query(...h.points[0]).distance<.0031);validateGuide(h);}
const empty=applyScalpMasks([],plus,brush,{applyLength:false,group:'Back',maxGuides:10});
assert(empty.added.length>0&&empty.added.length<=10);assert(empty.guides.every(g=>g.group==='Back'&&tree.query(...g.points[0]).distance<.003));
assert.deepEqual(applyScalpMasks(guides,createScalpMasks(brush.vertexCount),brush,{nextId:500}).guides,guides);
const ms=Math.round(performance.now()-started);
console.log('PASS H10 two disconnected surfaces, actual 17,821-vertex GNM scalp geodesic brush, independent masks, exact compact roundtrip, anchored trim/grow and non-destructive default; explicit removed',removed.removed.length,'trim/grow',edited.changed.length,'added',grown.added.length,'seeded',empty.added.length,'actual scalp roots; local ms',ms);
