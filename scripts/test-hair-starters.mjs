import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {validateGuide,collectCards,validateProject} from '../Studio/hair-cards.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
import {generateStrands,validateStrandOptions} from '../HairLab/strands.js';
import {STARTER_STYLES,buildStarterStyle} from '../HairLab/starter-styles.js';
import {TriangleNearest} from '../Studio/own-rig.js';

const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz'));
const positions=new Float32Array(raw.buffer,raw.byteOffset,17821*3),quads=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),near=new TriangleNearest(positions,tri);
const scale=size.y/.345;
function scalpRay(d,offset){
 const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;
 const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray()}
}
const length=g=>g.points.reduce((s,p,i)=>s+(i?Math.hypot(...p.map((x,k)=>x-g.points[i-1][k])):0),0);
const seen=new Set(),stats={};
assert.throws(()=>buildStarterStyle('bad',{scalpRay}));
assert.throws(()=>buildStarterStyle('sidepart',{scalpRay:null}));
for(const meta of STARTER_STYLES.filter(s=>!process.env.POSEL_STARTERS_ONLY||process.env.POSEL_STARTERS_ONLY.split(',').includes(s.id))){
 const guides=buildStarterStyle(meta.id,{scalpRay,scale}),p={format:'PoseLab HairLab',version:2,head:null,guides,hidden:[],appearance:defaultAppearance(),strandSettings:validateStrandOptions(meta.strandSettings),groomView:'render'};
 assert(meta.dense?(guides.length>=300&&guides.length<=720):(guides.length>=120&&guides.length<=240),meta.id);
 assert.equal(new Set(guides.map(x=>x.id)).size,guides.length);
 assert(guides.every(g=>g.points.length>=2&&g.points.every(p=>p.every(Number.isFinite))));
 assert.equal(new Set(guides.map(g=>g.id)).size,guides.length);
 for(const g of guides){
  validateGuide(g);
  assert(near.query(...g.points[0]).distance<.0035,meta.id+' off-scalp root');
  assert(length(g)>.0025&&length(g)<(meta.dense?.75:.55),meta.id+' degenerate/excessive guide');
 }
 const data=collectCards(guides,[],{atlas:true});assert(data.positions.every(Number.isFinite));assert(data.faceIndices.every(i=>i<data.positions.length/3));assert(data.completeUV);
 const q=validateProject(p);assert.deepEqual(q.guides,guides);
 const strands=generateStrands(guides,meta.strandSettings);assert(strands.length>1000&&strands.length<=4096&&strands.every(s=>s.points.every(p=>p.every(Number.isFinite))));
 const code=JSON.stringify(guides.map(g=>g.points));assert(!seen.has(code));seen.add(code);
 const rootY=guides.map(g=>g.points[0][1]),tipY=guides.map(g=>g.points.at(-1)[1]),len=guides.map(length);
 stats[meta.id]={guides:guides.length,quads:data.faceOffsets.length-1,rootY:[Math.min(...rootY),Math.max(...rootY)],tipY:[Math.min(...tipY),Math.max(...tipY)],length:[Math.min(...len),Math.max(...len)]};
 if(process.env.H9_FIXTURE_DIR){fs.mkdirSync(process.env.H9_FIXTURE_DIR,{recursive:true});fs.writeFileSync(process.env.H9_FIXTURE_DIR+'/'+meta.id+'.posehair',JSON.stringify(p))}
 console.log(meta.label,stats[meta.id]);
}
if(!process.env.POSEL_STARTERS_ONLY){
assert(stats.layers.tipY[0]<stats.centrepart.tipY[0]-.035);
assert(stats.ponytail.tipY[0]<stats.slickback.tipY[0]-.13);
assert(stats.curlycrop.tipY[1]>box.max.y+.015);
const one=buildStarterStyle('sidepart',{scalpRay,scale}),two=buildStarterStyle('sidepart',{scalpRay,scale});assert.deepEqual(one,two);
assert(stats.silk.tipY[0]<stats.frenchbob.tipY[0]-.12);
assert(stats.coils.guides>stats.pixie.guides&&stats.coils.tipY[1]>stats.pixie.tipY[1]+.025);
assert(stats.pompadour.tipY[1]>stats.pixie.tipY[1]+.012);
assert(stats.twintails.guides>stats.pixie.guides&&stats.lowbun.guides>stats.pixie.guides);
}
console.log('PASS H20 distinct portable editable presets on authentic 17,821-vertex GNM head, exact on-scalp roots, quad/UV export, real H6 strands, deterministic geometry and cut silhouettes.');
