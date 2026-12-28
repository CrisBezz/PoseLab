import assert from 'node:assert/strict';
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,validateGuide,defaultStyle,collectCards,ribbon,validateProject} from '../HairLab/cards.js';
import {defaultAppearance} from '../HairLab/appearance.js';
import {generateStrands} from '../HairLab/strands.js';
import {buildStarterStyle} from '../HairLab/starter-styles.js';
import {TriangleNearest} from '../Studio/own-rig.js';
import {tieGuides,braidGuides,exportGuidesPLY,parseGuidesPLY} from '../HairLab/special-groom.js';
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const group='Back',synthetic=Array.from({length:3},(_,i)=>makeGuide(i+1,group,[[.025*(i-1),1.62,-.12],[.026*(i-1),1.53,-.14],[.035*(i-1),1.43,-.14],[.04*(i-1),1.32,-.14]],[0,0,-1],{...defaultStyle(),width:.019}));
const snapshot=JSON.stringify(synthetic);
const tied=tieGuides(synthetic,{position:.42,tightness:.9}),plait=braidGuides(synthetic,{position:.35,turns:3,radius:.018});
assert.equal(JSON.stringify(synthetic),snapshot);
assert.deepEqual(tieGuides(synthetic,{tightness:0}),synthetic);
assert.deepEqual(braidGuides(synthetic,{position:.35,turns:3,radius:.018}),plait);
for(const edited of [tied,plait]){
 assert.equal(edited.length,3);for(let i=0;i<3;i++){assert.deepEqual(edited[i].points[0],synthetic[i].points[0]);assert.equal(edited[i].id,synthetic[i].id);assert.equal(edited[i].group,group);validateGuide(edited[i]);ribbon(edited[i])}
}
const before=synthetic.map(g=>new T.CatmullRomCurve3(g.points.map(p=>new T.Vector3(...p)),false,'centripetal').getPointAt(.42).toArray());
const tiedNeck=tied.map(g=>g.points[Math.floor(36*.42)+1]);
assert(tiedNeck.every(Boolean));assert(dist(tiedNeck[0],tiedNeck[2])<dist(before[0],before[2])*.21);
// Explicit verify equal lateral crossovers, opposite nonzero depth differences,
// repeated sign reversal; excludes a twist/parallel-tail impostor.
const prefix=Math.max(5,Math.round(18*.35));let crossings=0,minDepth=Infinity;
for(let a=0;a<3;a++)for(let b=a+1;b<3;b++){
 const A=plait[a].points.slice(prefix),B=plait[b].points.slice(prefix),chirality=[];
 let prev=-1;
 for(let i=0;i<A.length;i++){
  const x1=A[i][0]-B[i][0];
  if(Math.abs(x1)<1e-8)continue;
  if(prev>=0){
   const x0=A[prev][0]-B[prev][0];
   if(x0*x1<0){
    const w=x0/(x0-x1),z=(A[prev][2]-B[prev][2])*(1-w)+(A[i][2]-B[i][2])*w;
    assert(Math.abs(z)>.004);chirality.push(Math.sign(z)*Math.sign(x1-x0));minDepth=Math.min(minDepth,Math.abs(z));crossings++;
   }
  }
  prev=i;
 }
 // A helix has the same crossing chirality for both crossings. A plait
 // uses alternating crossing chirality (relative depth remains when
 // crossing order reverses): sigma1 followed by inverse sigma2.
 assert(chirality.length>=5&&chirality.some(z=>z>0)&&chirality.some(z=>z<0));
}
assert(crossings>=15);
for(const opts of [{radius:0},{turns:1.2},{position:1}])assert.throws(()=>braidGuides(synthetic,opts));
assert.throws(()=>braidGuides(synthetic.slice(0,2)));
assert.throws(()=>tieGuides([synthetic[0],synthetic[0]]));

// Exact documented ASCII curve contract, m/cm/mm. Source shape and ordering
// preserve within PLY float32; no face/mesh PLY silently accepted.
for(const unit of ['m','cm','mm']){
 const ply=exportGuidesPLY(plait,{unit,hidden:['Back']});
 assert(ply.startsWith('ply\nformat ascii 1.0\ncomment sisir_unit '+unit));
 assert(ply.includes('comment layer 3 "Back"')&&ply.includes('property uchar anchor\nproperty int layer_id\nproperty int curve_id'));
 const imported=parseGuidesPLY(ply,{projectRoot:p=>({point:p,normal:[0,0,-1]}),firstId:8,group:'Crown'});
 assert.deepEqual(imported.map(g=>g.id),[8,9,10]);
 for(let i=0;i<3;i++){assert.equal(imported[i].group,'Back');assert.equal(imported[i].points.length,plait[i].points.length);for(let j=0;j<plait[i].points.length;j++)assert(dist(imported[i].points[j],plait[i].points[j])<2e-6)}
 const malformed=ply.replace('property uchar anchor','property list uchar int anchor');
 assert.throws(()=>parseGuidesPLY(malformed,{projectRoot:p=>({point:p,normal:[0,0,-1]})}));
 assert.throws(()=>parseGuidesPLY(ply.replace('comment sisir_unit '+unit,'comment sisir_unit unknown'),{projectRoot:p=>({point:p,normal:[0,0,-1]})}));
 assert.throws(()=>parseGuidesPLY(ply,{projectRoot:p=>({point:[p[0]+.2,p[1],p[2]],normal:[0,0,-1]})}),/too far/);
}
// Actual upstream field names, cm anchor and layer sample.
const sample='ply\nformat ascii 1.0\ncomment sisir_unit cm\ncomment layer 9 "Twist DCC" 0.1 0.3 0.5 1\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nproperty uchar anchor\nproperty int layer_id\nproperty int curve_id\nend_header\n0.000000 162.000000 -12.000000 1 9 27\n2.000000 151.000000 -14.000000 0 9 27\n4.000000 142.000000 -14.000000 0 9 27\n';
const external=parseGuidesPLY(sample,{projectRoot:p=>({point:[p[0]+.01,p[1],p[2]],normal:[0,0,-1]}),firstId:20,group:'Sides'});
assert.equal(external[0].group,'Sides');assert.equal(external[0].id,20);assert(Math.abs(external[0].points[0][0]-.01)<1e-8);assert(Math.abs(external[0].points[2][0]-.05)<1e-8);
assert.throws(()=>parseGuidesPLY(sample.replace('0 9 27','1 9 27'),{projectRoot:p=>({point:p,normal:[0,0,-1]})}),/anchor/i);

// Real GNM scalp root proof, actual H9 Back/long layers specialist geometry.
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),positions=new Float32Array(raw.buffer,raw.byteOffset,17821*3),q=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();const b=geo.boundingBox,center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());center.y=b.max.y-size.y*.28;center.z-=size.z*.10;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),tree=new TriangleNearest(positions,tri);
function scalpRay(d,offset){
 const v=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(v,1),v.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;
 const n=hit.face.normal.clone().normalize();if(n.dot(hit.point.clone().sub(center))<0)n.negate();return {point:hit.point.clone().addScaledVector(n,offset).toArray(),normal:n.toArray()}
}
const all=buildStarterStyle('layers',{scalpRay,scale:size.y/.345}),back=all.filter(g=>g.group==='Back'),braided=braidGuides(back);
const replaced=all.map(g=>braided.find(h=>h.id===g.id)||g),untouched=all.filter(g=>g.group!=='Back');
assert.equal(replaced.length,all.length);assert.deepEqual(replaced.filter(g=>g.group!=='Back'),untouched);
for(let i=0;i<braided.length;i++){assert.deepEqual(braided[i].points[0],back[i].points[0]);assert(tree.query(...braided[i].points[0]).distance<=.0035);validateGuide(braided[i])}
const mesh=collectCards(replaced,[],{atlas:true});assert(mesh.positions.every(Number.isFinite)&&mesh.completeUV);
const strand=generateStrands(replaced,{density:24,clump:.35});assert(strand.length>1000&&strand.every(s=>s.points.every(p=>p.every(Number.isFinite))));
const nearestRoot=p=>{const hit=tree.query(...p),a=new T.Vector3().fromArray(positions,hit.indices[0]*3),bb=new T.Vector3().fromArray(positions,hit.indices[1]*3),c=new T.Vector3().fromArray(positions,hit.indices[2]*3),normal=new T.Vector3().crossVectors(bb.clone().sub(a),c.clone().sub(a)).normalize(),projected=a.multiplyScalar(hit.bary[0]).addScaledVector(bb,hit.bary[1]).addScaledVector(c,hit.bary[2]);if(normal.dot(projected.clone().sub(center))<0)normal.negate();return {point:projected.toArray(),normal:normal.toArray()}};
const recovered=parseGuidesPLY(exportGuidesPLY(replaced),{projectRoot:nearestRoot,group:'Sides'});
assert(recovered.length===replaced.length&&recovered.every(g=>tree.query(...g.points[0]).distance<.004));
const project={format:'PoseLab HairLab',version:2,head:null,guides:replaced,hidden:[],appearance:defaultAppearance()};assert.deepEqual(validateProject(project).guides,replaced);
if(process.env.H14_FIXTURE_DIR){fs.mkdirSync(process.env.H14_FIXTURE_DIR,{recursive:true});fs.writeFileSync(process.env.H14_FIXTURE_DIR+'/braid.posehair',JSON.stringify({...project,groomView:'render'}));fs.writeFileSync(process.env.H14_FIXTURE_DIR+'/braid-guides.ply',exportGuidesPLY(replaced));}
console.log('PASS H14: exact roots, actual 3-bundle alternating crossings '+crossings+' (min depth separation '+(minDepth*1000).toFixed(2)+' mm); tie neck collapse; documented Sisir PLY units, anchors, layer mapping and same-head guard; actual GNM Back braid '+back.length+' guides, '+mesh.faceGroups.length+' export quads.');
