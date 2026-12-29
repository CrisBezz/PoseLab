import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,defaultStyle,ribbon,collectCards,validateProject} from '../HairLab/cards.js';
import {DEFAULT_CARD_SHAPE,validateCardShape,createHairSurface,measureGuideCollision,shapeGuide,shapeGuides,surfaceCombGuide,constrainCardEdit} from '../HairLab/card-shape.js';
import {ownNOM} from '../Studio/own-export.js';
import {buildStarterStyle} from '../HairLab/starter-styles.js';
import {settleGuides,measureSettleCollision,validateSettleOptions,DEFAULT_SETTLE,spreadGuideContacts,createGuideSimulation,LIVE_SETTLE_LIMITS} from '../HairLab/guide-settle.js';
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const signed=(p,n,q)=>p.reduce((s,v,i)=>s+(v-q[i])*n[i],0);
assert.deepEqual(validateCardShape(),DEFAULT_CARD_SHAPE);
for(const o of [null,{tipLock:0},{ridge:1.01},{sink:-1},{ridgeRadius:.01},{ridgeCenter:-1},{clearance:.05},{combZ:NaN},{collision:1}])assert.throws(()=>validateCardShape(o));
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
const {p,n,hit}=scalpRay(.25,1.3),h=surface.closest(p.toArray());
assert(h.signedDistance>.003);
assert(h.normal.reduce((s,v,i)=>s+v*n.toArray()[i],0)>.65);
assert(surface.closest(hit.clone().addScaledVector(n,-.003).toArray()).signedDistance<-.002);
const tangent=new T.Vector3(1,-.1,0).addScaledVector(n,-new T.Vector3(1,-.1,0).dot(n)).normalize();
const points=[p.toArray(),p.clone().addScaledVector(tangent,.014).addScaledVector(n,.006).toArray(),p.clone().addScaledVector(tangent,.035).addScaledVector(n,.007).toArray(),p.clone().addScaledVector(tangent,.055).addScaledVector(n,.012).toArray(),p.clone().addScaledVector(tangent,.080).addScaledVector(n,.017).toArray()];
const g=makeGuide(1,'Crown',points,n.toArray(),{...defaultStyle(),width:.018,taper:.7,arch:.1,segments:20});
assert.deepEqual(shapeGuide(g),g);


const ls=g=>g.points.slice(1).map((p,i)=>dist(p,g.points[i]));
const total=g=>ls(g).reduce((a,b)=>a+b,0);
const avgY=g=>g.points.slice(1).reduce((a,p)=>a+p[1],0)/(g.points.length-1);
const sameRootLength=(before,after)=>{
 assert.deepEqual(before.points[0],after.points[0]);assert.deepEqual(before.normal,after.normal);
 assert.equal(before.id,after.id);assert.equal(before.group,after.group);assert.equal(before.width,after.width);
 assert(Math.abs(total(after)/total(before)-1)<.008);
 if(before.points.length===after.points.length)assert(ls(before).every((d,i)=>Math.abs(ls(after)[i]/d-1)<.008));
 assert(ribbon(after).positions.every(Number.isFinite));
};
const solve=(guide,opts={})=>{
 const {guides:[out],report}=settleGuides([guide],opts,surface);
 sameRootLength(guide,out);
 assert(report.maxRelativeLengthError<=.008);
 return {out,report};
};
assert.deepEqual(validateSettleOptions(),DEFAULT_SETTLE);
for(const o of [null,{gravity:1.1},{gravity:NaN},{collision:1},{tipLock:1},{steps:41},{steps:3.5},{clearance:.01},{stiffness:-1}])assert.throws(()=>validateSettleOptions(o));
assert.throws(()=>settleGuides([g],{},null));assert.throws(()=>settleGuides([g,g],{},surface));
const original=JSON.stringify(g);
assert.deepEqual(settleGuides([g],{gravity:0},surface).guides,[g]);
const down=solve(g),up=solve(g,{gravity:-1}),stiff=solve(g,{stiffness:1});
assert.equal(JSON.stringify(g),original);
assert.deepEqual(down,solve(g));
assert(avgY(g)-avgY(down.out)>.018);
assert(avgY(up.out)-avgY(g)>.025);
assert(avgY(g)-avgY(stiff.out)<(avgY(g)-avgY(down.out))*.75);
const upright=makeGuide(5,'Crown',Array.from({length:9},(_,i)=>p.clone().addScaledVector(n,i*.025).toArray()),n.toArray(),{...defaultStyle(),width:.018,segments:30});
const u=solve(upright);assert(avgY(upright)-avgY(u.out)>.06);
assert(u.report.maxPenetration<.00055);
const side=scalpRay(.9,1.3),sideg=makeGuide(6,'Sides',Array.from({length:10},(_,i)=>side.p.clone().addScaledVector(side.n,i*.025).toArray()),side.n.toArray(),{...defaultStyle(),width:.018,segments:30});
const sideDown=solve(sideg);assert(avgY(sideg)-avgY(sideDown.out)>.07);
assert(sideDown.report.maxPenetration<=.00055);
const intruded=makeGuide(7,'Crown',[p.toArray(),p.clone().addScaledVector(tangent,.014).addScaledVector(n,-.014).toArray(),p.clone().addScaledVector(tangent,.027).addScaledVector(n,-.019).toArray(),p.clone().addScaledVector(tangent,.045).addScaledVector(n,-.008).toArray(),p.clone().addScaledVector(tangent,.062).addScaledVector(n,.009).toArray()],n.toArray(),{...defaultStyle(),width:.017,taper:.55,arch:.15,segments:22});
const before=measureSettleCollision(intruded,surface),fixed=solve(intruded),locked=solve(intruded,{tipLock:true});
assert(before.maxPenetration>.01);assert(fixed.report.maxPenetration<.001);
assert.deepEqual(locked.out.points.at(-1),intruded.points.at(-1));assert(locked.report.maxPenetration<.001);
const sparse=makeGuide(8,'Sides',[side.p.toArray(),side.p.clone().addScaledVector(side.n,.15).toArray()],side.n.toArray());
const sparseResult=solve(sparse);assert(sparseResult.out.points.length>2);
assert(Math.abs(total(sparseResult.out)-total(sparse))<1e-8);
const mesh=collectCards([fixed.out,down.out,sideDown.out],[],{atlas:true});assert(mesh.completeUV);
const pj={format:'PoseLab HairLab',version:1,head:null,guides:[fixed.out,down.out,sideDown.out],hidden:[]};
assert.deepEqual(validateProject(JSON.parse(JSON.stringify(pj))),pj);assert(ownNOM(mesh,mesh.positions).length>1000);
// Existing artist starter: settle selected subset of the real scalp-rooted
// guides without mutating any rest guide or changing non-target group identity.
const sample=buildStarterStyle('sidepart',{scalpRay(d,offset){
 const dir=new T.Vector3(...d).normalize();ray.set(scalpCenter.clone().addScaledVector(dir,1),dir.clone().negate());
 const hit=ray.intersectObject(head,false)[0];if(!hit)return null;
 const n=hit.face.normal.clone().normalize();if(n.dot(hit.point.clone().sub(scalpCenter))<0)n.negate();
 return {point:hit.point.clone().addScaledVector(n,offset).toArray(),normal:n.toArray()};
 },scale:headSize.y/.345});
const base=JSON.stringify(sample),targets=sample.filter(g=>g.group==='Crown');
assert(targets.length>20&&sample.length>200);
const t0=performance.now(),settled=settleGuides(targets,{stiffness:.6},surface),ms=Math.round(performance.now()-t0);
const byId=new Map(settled.guides.map(g=>[g.id,g]));
const merged=sample.map(g=>byId.get(g.id)??g);
assert.equal(JSON.stringify(sample),base);
for(let i=0;i<sample.length;i++)if(sample[i].group==='Crown')sameRootLength(sample[i],merged[i]);else assert.equal(sample[i],merged[i]);
assert(settled.report.changed>targets.length*.6);
assert(collectCards(merged,[],{atlas:true}).positions.every(Number.isFinite));
console.log('PASS H21 authentic GNM guide settle: down',((avgY(g)-avgY(down.out))*1000).toFixed(2),'mm; anti-gravity',((avgY(up.out)-avgY(g))*1000).toFixed(2),'mm rise; stiffness 100% drop',((avgY(g)-avgY(stiff.out))*1000).toFixed(2),'mm; actual buried centreline deficit', (before.maxPenetration*1000).toFixed(2),'→',(fixed.report.maxPenetration*1000).toFixed(2),'mm; exact roots, free chain segment lengths, pinned tip, sparse guides, native quads and UVs; '+settled.report.changed+'/'+targets.length+' crown guides changed in '+ms+'ms cloud Node. Discrete centreline contact only, not hair/card collision.');

// Two genuine, separately rooted crown guides deliberately converging in free
// space above the head. Bundle contact is independent of the old gravity path.
const rootA=scalpRay(.21,1.3),rootB=scalpRay(.24,1.3);
const axis=rootA.n.clone().add(rootB.n).normalize(),mid=rootA.p.clone().add(rootB.p).multiplyScalar(.5);
const ga=makeGuide(101,'Crown',Array.from({length:7},(_,i)=>i?mid.clone().addScaledVector(axis,.02*i).toArray():rootA.p.toArray()),rootA.n.toArray());
const gb=makeGuide(102,'Crown',Array.from({length:7},(_,i)=>i?mid.clone().addScaledVector(axis,.02*i).add(new T.Vector3(.0005,0,0)).toArray():rootB.p.toArray()),rootB.n.toArray());
const contact=spreadGuideContacts([ga,gb],{guideGap:.006},surface);
console.log('Bundle contact',contact.report);
assert(contact.report.changed===2);
assert(contact.report.after.sum<contact.report.before.sum*.5);
assert(contact.report.after.pairs<contact.report.before.pairs);
sameRootLength(ga,contact.guides[0]);sameRootLength(gb,contact.guides[1]);
assert.equal(measureSettleCollision(contact.guides[0],surface).maxPenetration,0);
assert.equal(measureSettleCollision(contact.guides[1],surface).maxPenetration,0);
const pinned=spreadGuideContacts([ga,gb],{guideGap:.006,tipLock:true},surface);
assert.deepEqual(pinned.guides[0].points.at(-1),ga.points.at(-1));
assert.deepEqual(pinned.guides[1].points.at(-1),gb.points.at(-1));
assert(pinned.report.after.sum<pinned.report.before.sum);
sameRootLength(ga,pinned.guides[0]);sameRootLength(gb,pinned.guides[1]);
assert.deepEqual(contact,spreadGuideContacts([ga,gb],{guideGap:.006},surface));
assert.deepEqual(spreadGuideContacts([ga],{guideGap:.006},surface).guides,[ga]);
const contactT=performance.now(),multi=spreadGuideContacts(settled.guides,{guideGap:.006},surface);
for(let i=0;i<multi.guides.length;i++)sameRootLength(settled.guides[i],multi.guides[i]);
console.log('PASS sampled bundle spacing: real GNM roots, exact free lengths, pinned tips, deterministic; crown group',Math.round(performance.now()-contactT),'ms',multi.report);


// H33 actual incremental guide preview: independent state, signed live gravity,
// damping/friction, a direct grab/release, and exact committed root/arc.
const sim=createGuideSimulation([g],{stiffness:.35,collision:true},surface);
const untouched=JSON.stringify(g),liveSteps=[];
for(let i=0;i<24;i++)liveSteps.push(sim.step({gravity:1,damping:.35,friction:.6}));
const downLive=sim.guides()[0];sameRootLength(g,downLive);
assert(avgY(g)-avgY(downLive)>.005);
assert(liveSteps.some(r=>r.report.changed>0));assert.equal(liveSteps.at(-1).report.ticks,24);
assert.equal(JSON.stringify(g),untouched);
assert(measureSettleCollision(downLive,surface).maxPenetration<=.00055);
for(let i=0;i<48;i++)sim.step({gravity:-1,damping:.25,friction:.6});
const upLive=sim.guides()[0];sameRootLength(g,upLive);
assert(avgY(upLive)-avgY(downLive)>.01);
const tip=upLive.points.at(-1),target=tip.map((v,i)=>i===2?v+.035:v);
assert(!sim.grab(g.id,0,upLive.points[0]));
assert(sim.grab(g.id,upLive.points.length-1,tip));sim.drag(target);
for(let i=0;i<18;i++)sim.step({gravity:0,stiffness:.15,damping:.4,friction:.6});
const grabbed=sim.guides()[0];sameRootLength(g,grabbed);
assert(dist(grabbed.points.at(-1),target)<dist(tip,target));
sim.release();for(let i=0;i<15;i++)sim.step({gravity:1,damping:.4,friction:.6});
sameRootLength(g,sim.guides()[0]);assert.equal(JSON.stringify(g),untouched);
const lockedSim=createGuideSimulation([g],{tipLock:true,stiffness:.35,collision:true},surface);
for(let i=0;i<12;i++)lockedSim.step();
sameRootLength(g,lockedSim.guides()[0]);assert.deepEqual(lockedSim.guides()[0].points.at(-1),g.points.at(-1));assert(!lockedSim.grab(g.id,g.points.length-1,g.points.at(-1)));
assert.throws(()=>createGuideSimulation(targets.slice(0,LIVE_SETTLE_LIMITS.guides+1),{},surface),/24 guides/);
assert.throws(()=>sim.step({damping:1.2}),/damping/);
console.log('PASS H33 actual GNM incremental live gravity/grab/release:',(1000*(avgY(g)-avgY(downLive))).toFixed(2),'mm descent;', (1000*(avgY(upLive)-avgY(downLive))).toFixed(2),'mm reversal;', (1000*(dist(tip,target)-dist(grabbed.points.at(-1),target))).toFixed(2),'mm grab improvement. Root, length, tip-lock, sampled-contact guards and bounded controls verified.');
