import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide} from '../HairLab/cards.js';
import {createHairSurface} from '../HairLab/card-shape.js';
import {detailedScalpContacts,scalpSegmentContact,nearestSegments,liveBundleContacts,sweptScalpContacts} from '../HairLab/live-guide-contact.js';
import {measureSettleCollision,createGuideSimulation} from '../HairLab/guide-settle.js';
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),positions=new Float32Array(bytes,0,17821*3),quads=new Uint16Array(bytes,17821*12,17662*4);
const tri=new Uint32Array(quads.length/4*6);for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),box=geo.boundingBox,center=box.getCenter(new T.Vector3()),headSize=box.getSize(new T.Vector3());
const scalpCenter=center.clone();scalpCenter.y=box.max.y-headSize.y*.28;scalpCenter.z-=headSize.z*.10;
const surface=createHairSurface(geo),ray=new T.Raycaster();
const scalpRay=(theta,phi=0)=>{
 const d=new T.Vector3(Math.sin(theta)*Math.sin(phi),Math.cos(theta),Math.sin(theta)*Math.cos(phi));
 ray.set(scalpCenter.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(head,false)[0];assert(hit);
 const n=hit.face.normal.clone().normalize();if(n.dot(hit.point.clone().sub(scalpCenter))<0)n.negate();
 const p=hit.point.clone().addScaledVector(n,.0035);
 return {p,n,hit:hit.point};
};

const rootA=scalpRay(.21,1.3),rootB=scalpRay(.24,1.3);
const axis=rootA.n.clone().add(rootB.n).normalize(),mid=rootA.p.clone().add(rootB.p).multiplyScalar(.5),crossAxis=rootA.p.clone().sub(rootB.p).normalize();
const ga=makeGuide(101,'Crown',Array.from({length:7},(_,i)=>i?mid.clone().addScaledVector(axis,.02*i).addScaledVector(crossAxis,i%2?.01:-.01).toArray():rootA.p.toArray()),rootA.n.toArray());
const gb=makeGuide(102,'Crown',Array.from({length:7},(_,i)=>i?mid.clone().addScaledVector(axis,.02*i).addScaledVector(crossAxis,i%2?-.01:.01).toArray():rootB.p.toArray()),rootB.n.toArray());
const guides=[ga,gb],pts=guides.map(g=>g.points),base=liveBundleContacts(pts,{gap:.006});
console.log('base',base);
assert(base.maxPenetration>.0059&&base.pairs>2);
// No interior intersection can be diagnosed from endpoint pairs alone.
const h=nearestSegments([-1,0,0],[1,0,0],[0,-1,0],[0,1,0]);
assert.equal(h.distance,0);assert.equal(h.s,.5);assert.equal(h.t,.5);
assert.equal(nearestSegments([0,0,0],[1,0,0],[2,0,0],[3,0,0]).distance,1);
const off=createGuideSimulation(guides,{gravity:0,stiffness:0},surface);
const on=createGuideSimulation(guides,{gravity:0,stiffness:0,detailedContact:true,bundleContact:true,guideGap:.006},surface);
let r;const t0=performance.now();
for(let i=0;i<20;i++){off.step();r=on.step();if(i%5===0)console.log('tick',i,r.report)}
console.log('on',r.report,'off',liveBundleContacts(off.guides().map(g=>g.points)),Math.round(performance.now()-t0)+'ms');
assert(r.report.bundle.sum<base.sum*.5);assert.deepEqual(off.guides(),guides);assert(r.report.detail.maxPenetration<.001);
const arc=g=>g.points.slice(1).reduce((a,q,k)=>a+dist(q,g.points[k]),0);
for(let i=0;i<guides.length;i++){
 const g=on.guides()[i];assert.deepEqual(g.points[0],guides[i].points[0]);assert(Math.abs(arc(g)/arc(guides[i])-1)<.008);assert(measureSettleCollision(g,surface).maxPenetration<.001);
}
const locked=createGuideSimulation(guides,{gravity:0,stiffness:0,detailedContact:true,bundleContact:true,tipLock:true},surface);for(let i=0;i<6;i++)locked.step();for(let i=0;i<2;i++)assert.deepEqual(locked.guides()[i].points.at(-1),guides[i].points.at(-1));
const bad=scalpRay(.3,1.3),tan=new T.Vector3(1,0,0).addScaledVector(bad.n,-bad.n.x).normalize();
// A long shallow chord passing below actual scalp at an arbitrary offset.
const a=bad.hit.clone().addScaledVector(tan,-.025).addScaledVector(bad.n,.001).toArray(),b=bad.hit.clone().addScaledVector(tan,.095).addScaledVector(bad.n,.001).toArray();
const detail=scalpSegmentContact(a,b,surface,.002);
console.log('scalp chord',detail,'endpoints',surface.closest(a).signedDistance,surface.closest(b).signedDistance);
const swept=sweptScalpContacts([[0,0,0],a],[[0,0,0],b],surface);
assert(swept.newlyPenetrating>.0008);
assert(detail.deficit>.0008);assert(detail.samples>3);
assert(detail.samples<=127);
const buried=makeGuide(201,'Crown',[bad.p.toArray(),a,b,bad.hit.clone().addScaledVector(tan,.12).addScaledVector(bad.n,.035).toArray(),bad.hit.clone().addScaledVector(tan,.15).addScaledVector(bad.n,.05).toArray()],bad.n.toArray());
const startMetric=detailedScalpContacts(buried.points,surface),repair=createGuideSimulation([buried],{gravity:0,stiffness:0,detailedContact:true},surface);
let repaired;for(let i=0;i<16;i++)repaired=repair.step();
console.log('actual detailed head repair',startMetric,repaired.report.detail);
assert(repaired.report.detail.maxPenetration<startMetric.maxPenetration*.5);
assert.deepEqual(repair.guides()[0].points[0],buried.points[0]);
assert(Math.abs(arc(repair.guides()[0])/arc(buried)-1)<.008);

// Force a near-contact query-heavy frame to prove bounded abort is atomic.
let crowded=false;const crowdedSurface={closest(p){return crowded?{point:p,normal:[0,1,0],distance:0,signedDistance:0}:surface.closest(p)}};
const tall=Array.from({length:12},(_,i)=>makeGuide(300+i,'Crown',Array.from({length:7},(_,j)=>rootA.p.clone().addScaledVector(axis,.08*j).addScaledVector(crossAxis,.0002*i).toArray()),rootA.n.toArray()));
const budgetSim=createGuideSimulation(tall,{gravity:0,stiffness:0,detailedContact:true},crowdedSurface),checkpoint=JSON.stringify(budgetSim.guides());
crowded=true;assert.throws(()=>budgetSim.step(),/sample budget/);assert.equal(JSON.stringify(budgetSim.guides()),checkpoint);
crowded=false;assert.equal(budgetSim.step().report.ticks,1);
console.log('PASS H38 real GNM segment-pair contact, detailed adaptive scalp, root and tip locks, exact arc, legacy toggle off.');
