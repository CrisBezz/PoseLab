import assert from 'node:assert/strict';
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {TriangleNearest} from '../Studio/own-rig.js';
import {MAX_GUIDES,makeGuide,collectCards} from '../Studio/hair-cards.js';
import {createScalpBrush,createScalpMasks,guideArcLength} from '../HairLab/scalp-masks.js';
import {createScalpRegions,fillScalpRegion} from '../HairLab/scalp-regions.js';
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),v=new Float32Array(raw.buffer,raw.byteOffset,17821*3),q=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
function source(p){
 const map=createScalpRegions(v,p),brush=createScalpBrush(p,q),geo=new T.BufferGeometry(),c=new T.Vector3(...map.center);geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();geo.computeVertexNormals();const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),tree=new TriangleNearest(p,tri);
 const scalpRay=(direction,offset)=>{const d=new T.Vector3(...direction).normalize();ray.set(c.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(mesh,false)[0];if(!hit)return null;const n=hit.face.normal.clone().normalize();if(n.dot(hit.point.clone().sub(c))<0)n.negate();return {point:hit.point.clone().addScaledVector(n,offset).toArray(),normal:n.toArray(),faceIndex:hit.faceIndex}};
 return {map,brush,scalpRay,tree};
}
const {map,brush,scalpRay,tree}=source(v),masks=createScalpMasks(map.vertexCount);
const counts={};for(const k of ['fringe','crown','left','right','back']){const ids=map.ids(k,masks);assert(ids.length>100);assert(ids.every(i=>map.regionAt(i)===k));counts[k]=ids.length;assert(map.colors(k,masks).length===v.length)}
assert.equal(map.ids('all',masks).length,Object.values(counts).reduce((a,b)=>a+b,0));
assert.equal(map.ids('custom',masks).length,0);
const hit=scalpRay([0,1,0],.002),g=makeGuide(1,'Crown',[hit.point,[hit.point[0]+.007,hit.point[1]+.012,hit.point[2]],[hit.point[0]+.015,hit.point[1]+.015,hit.point[2]-.035]],hit.normal);
const original=[g];
const options={scalpRay,regions:'crown',spacing:.008,count:32,nextId:2};
const first=fillScalpRegion(original,map,brush,options);assert.equal(first.added.length,32);assert.deepEqual(first.guides[0],g);assert.deepEqual(first,fillScalpRegion(original,map,brush,options));
for(const x of first.guides.slice(1)){assert.equal(x.group,'Crown');assert(tree.query(...x.points[0]).distance<.003);assert(Math.abs(guideArcLength(x)-guideArcLength(g))<.015);}
const explicit=fillScalpRegion(first.guides,map,brush,{...options,regions:'back',count:8,sourceIds:[g.id]});assert.equal(explicit.added.length,8);for(const x of explicit.guides.slice(first.guides.length))assert(Math.abs(guideArcLength(x)-guideArcLength(g))<1e-9);assert.throws(()=>fillScalpRegion(first.guides,map,brush,{...options,sourceIds:[]}),/visible source/);
const sides=fillScalpRegion(first.guides,map,brush,{scalpRay,regions:'left',count:28,spacing:.008,symmetry:true});
assert(sides.added.length>=20&&sides.added.length%2===0);const partner=sides.guides.slice(first.guides.length);
for(let i=0;i<partner.length;i+=2){assert.equal(partner[i].group,'Sides');assert(partner[i].points[0][0]>map.center[0]);assert(partner[i+1].points[0][0]<map.center[0]);assert(Math.abs(partner[i].points[0][0]+partner[i+1].points[0][0]-2*map.center[0])<.008)}
const customHit=scalpRay([0,.3,-1],0);brush.paint(masks,'density',{...customHit,radius:.045,target:1,strength:1});assert(map.ids('custom',masks).length>0);
const custom=fillScalpRegion(sides.guides,map,brush,{scalpRay,regions:'custom',masks,count:16,group:'Back'});
assert(custom.added.length>4);assert(custom.guides.slice(sides.guides.length).every(g=>g.group==='Back'&&brush.sample(masks,g.points[0],'density')>.5));
assert.deepEqual(custom.guides.slice(0,sides.guides.length),sides.guides);
const nearly=Array.from({length:MAX_GUIDES-1},(_,i)=>({...g,id:i+1}));
const capped=fillScalpRegion(nearly,map,brush,{scalpRay,regions:'back',count:40});assert.equal(capped.added.length,1);assert.equal(capped.remaining,0);
assert.equal(fillScalpRegion(capped.guides,map,brush,{scalpRay,regions:'all',count:100}).added.length,0);
assert.equal(fillScalpRegion([],map,brush,{scalpRay,regions:'crown',hidden:['Crown'],count:12}).added.length,0);
const mesh=collectCards(custom.guides,[],{atlas:true});assert(mesh.completeUV&&mesh.positions.every(Number.isFinite));
console.log('PASS scalp indexed region selection',counts,'crown',first.added.length,'mirrored sides',sides.added.length,'painted custom back',custom.added.length,'exact original guides, cap and valid quads',mesh.faceGroups.length);
// Actual evaluated GNM identity from the body solver, same indexed head.
import {decode,extendModel} from '../Studio/model.js';import {newState} from '../Studio/pose.js';import {headVertices} from '../Studio/hair-attachment.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const modelBytes=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));
const bodyRaw=JSON.parse(modelBytes.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),solver=new GNMBodyDemo.GNMBodySolver(extendModel(bodyRaw,extra)),state=newState(solver);
state.identity[0]=.55;state.identity[2]=-.45;state.identity[4]=.3;const current=headVertices(solver.evaluate(state.identity,state.expression,state.rotations,state.translation));
const fit=source(current);assert.deepEqual(fit.map.ids('all'),map.ids('all'));
const filled=fillScalpRegion([],fit.map,fit.brush,{scalpRay:fit.scalpRay,regions:'fringe',count:35,spacing:.008});assert(filled.added.length>=25);
assert(filled.guides.every(g=>g.group==='Fringe'&&fit.tree.query(...g.points[0]).distance<.003));
console.log('PASS fitted evaluated GNM indexed region mapping and '+filled.added.length+' actual fringe roots');
