import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,validateGuide,validateProject,defaultStyle,collectCards,ribbon} from '../Studio/hair-cards.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
import {generateStrands} from '../HairLab/strands.js';
import {buildStarterStyle} from '../HairLab/starter-styles.js';
import {applyLocalGroom,screenGuideWeights} from '../HairLab/local-groom.js';
const style={...defaultStyle(),width:.025};
const guide=(id,x,group='Crown')=>makeGuide(id,group,[[x,1.76,0],[x,1.77,.035],[x,1.748,.075],[x,1.70,.125]],[0,1,0],style);
const a=guide(1,0),b=guide(2,.02),c=guide(3,-.02),h=guide(4,.01,'Back');
const all=[a,b,c,h],save=structuredClone(all),dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),tip=g=>g.points.at(-1);
const weights=new Map([[2,1],[3,.5],[4,1]]);
const clump=applyLocalGroom(all,{kind:'clump',referenceId:1,strength:1,weights,hidden:['Back']});
assert.deepEqual(clump.changed,[2,3]);assert.equal(clump.guides[0],a);assert.equal(clump.guides[3],h);
assert(dist(tip(clump.guides[1]),tip(a))<dist(tip(b),tip(a))*.2);
assert(dist(tip(clump.guides[2]),tip(a))<dist(tip(c),tip(a)));
assert(dist(tip(clump.guides[1]),tip(a))<dist(tip(clump.guides[2]),tip(a)));
const frizz=applyLocalGroom(all,{kind:'frizz',strength:1,weights:new Map([[2,1]]),frequency:5,seed:12});
assert.deepEqual(frizz.changed,[2]);assert.equal(frizz.guides[0],a);assert.equal(frizz.guides[2],c);
assert(frizz.guides[1].points.length>b.points.length);assert(frizz.guides[1].points.some(p=>Math.abs(p[0]-.02)>.0005));
assert.deepEqual(frizz,applyLocalGroom(all,{kind:'frizz',strength:1,weights:new Map([[2,1]]),frequency:5,seed:12}));
assert.notDeepEqual(frizz,applyLocalGroom(all,{kind:'frizz',strength:1,weights:new Map([[2,1]]),frequency:5,seed:13}));
const part=applyLocalGroom(all,{kind:'part',strength:1,partPoint:[0,1.76,0],partNormal:[1,0,0],partWidth:.06,weights:new Map([[2,1],[3,1]])});
assert.deepEqual(part.changed,[2,3]);assert(tip(part.guides[1])[0]>tip(b)[0]+.01);assert(tip(part.guides[2])[0]<tip(c)[0]-.01);
assert.equal(part.guides[0],a);assert.equal(part.guides[3],h);
const sw=screenGuideWeights(all,{project:p=>[p[0]*1000,p[2]*1000],point:[20,38],radius:12,group:'Crown'});
assert(sw.get(2)>.99&&!sw.has(1)&&!sw.has(3)&&!sw.has(4));
assert.deepEqual(all,save);
for(const res of [clump,frizz,part])for(let i=0;i<all.length;i++){
 const g=res.guides[i];assert.deepEqual(g.points[0],all[i].points[0]);assert.equal(g.id,all[i].id);validateGuide(g);assert(ribbon(g).positions.every(Number.isFinite));
}
assert.throws(()=>applyLocalGroom(all,{kind:'clump',referenceId:19}));
assert.deepEqual(applyLocalGroom(all,{kind:'part',strength:0}).guides,all);
// Run the actual H9 starter ray/root generator on the authentic GNM head.
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz'));
const positions=new Float32Array(raw.buffer,raw.byteOffset,17821*3),quads=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();
const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster();
function scalpRay(d,offset){
 const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;
 const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray()}
}
const guides=buildStarterStyle('sidepart',{scalpRay,scale:size.y/.345}),before=structuredClone(guides);
const ref=guides.find(g=>g.group==='Crown'),local=guides.filter(g=>g.group==='Crown'&&dist(g.points[0],ref.points[0])<.055);
assert(local.length>3);
const w=new Map(local.map((g,i)=>[g.id,.5+.5*(i%3)/2]));
const tests=[
 applyLocalGroom(guides,{kind:'clump',referenceId:ref.id,strength:.8,weights:w,group:'Crown'}),
 applyLocalGroom(guides,{kind:'frizz',frequency:5,seed:25,strength:.8,weights:w,group:'Crown'}),
 applyLocalGroom(guides,{kind:'part',partPoint:ref.points[0],partNormal:[1,0,0],partWidth:.045,strength:.85,weights:w,group:'Crown'})
];
for(const res of tests){
 assert(res.changed.length>0);assert.equal(res.guides.length,guides.length);
 for(let i=0;i<guides.length;i++){
  const before=guides[i],after=res.guides[i];assert.equal(after.id,before.id);assert.deepEqual(after.points[0],before.points[0]);
  if(!res.changed.includes(before.id))assert.equal(before,after);validateGuide(after);
 }
 const cards=collectCards(res.guides,[],{atlas:true});assert(cards.completeUV&&cards.positions.every(Number.isFinite)&&cards.faceIndices.every(i=>i<cards.positions.length/3));
 const strands=generateStrands(res.guides,{density:12,seed:9});assert(strands.length>1000&&strands.every(s=>s.points.every(p=>p.every(Number.isFinite))));
 const project=validateProject({format:'PoseLab HairLab',version:2,head:null,guides:res.guides,hidden:[],appearance:defaultAppearance()});
 assert.deepEqual(project.guides,res.guides);
}
assert.deepEqual(guides,before);
console.log('PASS H17 actual 17,821-vertex scalp/228 guide starter, exact untouched/root/id, tighter clump and weighted falloff, deterministic rooted wave/part, validated native quad UV and genuine generated fibres;',tests.map(x=>x.changed.length),'changed guides');
