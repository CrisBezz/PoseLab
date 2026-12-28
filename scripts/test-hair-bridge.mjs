import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,defaultStyle,validateProject,collectCards,ribbon} from '../HairLab/cards.js';
import {tileFor} from '../HairLab/appearance.js';
import {bridgeGuides,mirrorBridgeGuides} from '../HairLab/card-bridge.js';
import {createHairSurface} from '../HairLab/card-shape.js';
import {ownNOM,ownOBJ} from '../Studio/own-export.js';
import {buildPosedGLB} from '../Studio/posed-glb.js';
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),positions=new Float32Array(bytes,0,17821*3),quads=new Uint16Array(bytes,17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const surface=createHairSurface(geo),ray=new T.Raycaster();
function scalpRoot(theta,phi){
 const d=new T.Vector3(Math.sin(theta)*Math.sin(phi),Math.cos(theta),Math.sin(theta)*Math.cos(phi));ray.set(center.clone().addScaledVector(d,1),d.clone().negate());
 const hit=ray.intersectObject(head,false)[0];assert(hit);
 const n=hit.face.normal.clone().normalize();if(n.dot(hit.point.clone().sub(center))<0)n.negate();
 return {p:hit.point.clone().addScaledVector(n,.003),n};
}
function guide(id,theta,phi,length,width,taper,twist,arch,segments,tile){
 const {p,n}=scalpRoot(theta,phi),tangent=new T.Vector3(.15,-1,-.2).addScaledVector(n,-new T.Vector3(.15,-1,-.2).dot(n)).normalize();
 let pts=[p.toArray()];
 for(let j=1;j<=5;j++){const u=j/5;pts.push(p.clone().addScaledVector(tangent,length*u).addScaledVector(n,.008*Math.sin(u*Math.PI)+.022*u*u).toArray())}
 return makeGuide(id,'Sides',pts,n.toArray(),{...defaultStyle(),width,taper,twist,arch,segments,...(tile!==undefined?{tile}:{})});
}
const a=guide(1,.61,.95,.072,.022,.4,-15,.12,18,0),b=guide(2,.92,1.28,.105,.034,.75,40,.55,24,3),snapshot=JSON.stringify([a,b]);
assert(dist(a.points[0],b.points[0])>.01);
const options={count:3,nextId:3,existingGuides:[a,b],group:'Crown',segments:16};
const bridge=bridgeGuides(a,b,options,surface);
assert.deepEqual(bridgeGuides(a,b,options,surface),bridge);
assert.equal(JSON.stringify([a,b]),snapshot);
assert.deepEqual(bridge.map(g=>g.id),[3,4,5]);assert(bridge.every(g=>g.group==='Crown'&&g.segments===16));
assert.deepEqual(bridge.map(g=>g.tile),[0,0,3]);
for(let i=0;i<bridge.length;i++){
 const g=bridge[i],u=(i+1)/4,h=surface.closest(g.points[0]);
 assert(h.distance<.003&&h.signedDistance>.0016);
 assert(Math.abs(g.width-(a.width+(b.width-a.width)*u))<1e-12);
 assert(Math.abs(g.taper-(a.taper+(b.taper-a.taper)*u))<1e-12);
 assert(Math.abs(g.twist-(a.twist+(b.twist-a.twist)*u))<1e-12);
 assert(Math.abs(g.arch-(a.arch+(b.arch-a.arch)*u))<1e-12);
 assert(ribbon(g).triangles.length===16*4*3);
 assert(g.points.every(p=>p.every(Number.isFinite)));
}
assert(bridge.every((g,i)=>dist(g.points[0],i?bridge[i-1].points[0]:a.points[0])>.00065));
const mirror=mirrorBridgeGuides(bridge,{nextId:6,center:box.getCenter(new T.Vector3()).x,existingGuides:[a,b,...bridge]},surface);
assert.deepEqual(mirror.map(g=>g.id),[6,7,8]);
for(let i=0;i<mirror.length;i++){
 const g=mirror[i],original=bridge[i],h=surface.closest(g.points[0]);
 assert(h.distance<.003&&h.signedDistance>.0016);assert.equal(g.tile,tileFor(original));assert.equal(g.twist,-original.twist);
 assert(g.points[0][0]<box.getCenter(new T.Vector3()).x);
}
const callback=bridgeGuides(a,b,{count:1,nextId:10,projectRoot:(p)=>{const hit=surface.closest(p);return {point:hit.point.map((v,i)=>v+hit.normal[i]*.002),normal:hit.normal}}},surface);
assert.equal(callback.length,1);assert(surface.closest(callback[0].points[0]).signedDistance>.001);
assert.throws(()=>bridgeGuides(a,b,{count:1,nextId:1},surface),/IDs/);
assert.throws(()=>bridgeGuides(a,a,{count:1,nextId:4},surface),/different/);
assert.throws(()=>bridgeGuides(a,b,{count:25,nextId:4},surface),/count/);
assert.throws(()=>bridgeGuides(a,b,{count:1,nextId:4},null),/reference scalp/);
assert.throws(()=>bridgeGuides(a,b,{count:1,nextId:4,projectRoot:()=>null},surface),/scalp root/);
assert.throws(()=>bridgeGuides(a,b,{count:1,nextId:11,existingGuides:[a,b,...bridge]},surface),/overlap/);
assert.throws(()=>mirrorBridgeGuides(bridge,{nextId:3,existingGuides:[a,b,...bridge]},surface),/IDs/);
const far=guide(99,1.55,-1.7,.09,.02,.5,0,.1,18);
assert.throws(()=>bridgeGuides(a,far,{count:1,nextId:100},surface),/nearby|region/);
const all=[a,b,...bridge,...mirror],pj={format:'PoseLab HairLab',version:1,head:null,guides:all,hidden:[]};
assert.deepEqual(validateProject(JSON.parse(JSON.stringify(pj))),pj);
const m=collectCards(all,[],{atlas:true}),quadCount=all.reduce((s,g)=>s+g.segments*2,0);
assert.equal(m.faceOffsets.length-1,quadCount);assert(m.completeUV);assert(m.uvs.every(Number.isFinite));
assert.equal((new TextDecoder().decode(ownOBJ(m,m.positions)).match(/^f /gm)||[]).length,quadCount);
const nom=ownNOM(m,m.positions),dv=new DataView(nom.buffer,nom.byteOffset,nom.byteLength),json=JSON.parse(new TextDecoder().decode(nom.slice(72,72+Number(dv.getBigUint64(32,true)))));
assert.equal(json.meshes[0].count_face,quadCount);
assert.equal(json.meshes[0].count_uv,m.uvs.length/2);
assert.equal(buildPosedGLB(m,m.positions).triangleCount,quadCount*2);
console.log('PASS H16 authentic GNM two-card bridge: source roots',Math.round(dist(a.points[0],b.points[0])*1000),'mm apart, 3 intermediate and 3 mirrored scalp-rooted guides, preserved source paths/IDs, interpolated width/taper/twist/arch, deterministic tile, overlap refusal, portable project,',quadCount,'editable quads with OBJ/NOM/GLB and UVs.');
