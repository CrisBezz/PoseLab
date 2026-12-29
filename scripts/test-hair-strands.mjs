import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,defaultStyle,mirrorGuide} from '../HairLab/cards.js';
import {DEFAULT_STRAND_OPTIONS,MAX_STRANDS,validateStrandOptions,generateStrands,generateRenderStrands} from '../HairLab/strands.js';
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const g=makeGuide(1,'Crown',[[.02,1.7,.01],[.045,1.73,.035],[.065,1.69,.07],[.08,1.65,.1]],[0,1,0],{...defaultStyle(),width:.04,segments:20,twist:85,arch:.4});
const g2=mirrorGuide(g,2,0);
const neutral={density:16,width:0,clump:0,lengthVariation:0,curl:0,flyaways:0,seed:23,samples:20};
assert.deepEqual(validateStrandOptions(),DEFAULT_STRAND_OPTIONS);
for(const o of [null,{density:0},{density:33},{density:1.5},{clump:1.01},{lengthVariation:.7},{curl:NaN},{flyaways:-1},{seed:-1},{seed:1.2},{samples:33},{width:Infinity}])assert.throws(()=>validateStrandOptions(o));
assert.deepEqual(generateStrands([],neutral),[]);
assert.throws(()=>generateStrands([g,g],neutral));
const snapshot=JSON.stringify([g,g2]),plain=generateStrands([g,g2],neutral);
assert.equal(JSON.stringify([g,g2]),snapshot);
assert.equal(plain.length,32);
assert(plain.every(s=>s.points.length===21&&!s.flyaway&&s.lengthFactor===1&&s.colorFactor>=0&&s.colorFactor<=1));
assert.deepEqual(plain[0].points[0],g.points[0]);assert.deepEqual(plain[0].points.at(-1),g.points.at(-1));
assert.deepEqual(plain[16].points[0],g2.points[0]);assert.deepEqual(plain[16].points.at(-1),g2.points.at(-1));
const spread={...neutral,width:1,clump:0};
const loose=generateStrands([g],spread),tight=generateStrands([g],{...spread,clump:1});
assert.equal(new Set(loose.map(s=>s.points[10].join(','))).size,16);
assert.deepEqual(loose.map(s=>s.points[0]),tight.map(s=>s.points[0]));
assert(loose.every(s=>dist(s.points[0],g.points[0])<.0075&&dot(sub(s.points[0],g.points[0]),g.normal)>=-1e-12));
const spreadRMS=strands=>Math.sqrt(strands.reduce((sum,s)=>sum+dist(s.points.at(-1),g.points.at(-1))**2,0)/strands.length);
assert(spreadRMS(tight)<spreadRMS(loose)*.11); // downstream clump genuinely converges
const varied=generateStrands([g],{...spread,lengthVariation:.6});
assert.deepEqual(varied.map(s=>s.points[0]),loose.map(s=>s.points[0]));
assert(varied.every(s=>s.lengthFactor>=.4&&s.lengthFactor<=1.15));
assert(varied.some(s=>s.lengthFactor>1)&&varied.some(s=>s.lengthFactor<.7));
const curled=generateStrands([g],{...spread,curl:1});
assert.deepEqual(curled.map(s=>s.points[0]),loose.map(s=>s.points[0]));
assert(dist(curled[0].points[10],loose[0].points[10])>.002);
const flies=generateStrands([g],{...spread,flyaways:1});
assert(flies.every(s=>s.flyaway));
assert.deepEqual(flies.map(s=>s.points[0]),loose.map(s=>s.points[0]));
assert(dist(flies[0].points.at(-1),loose[0].points.at(-1))>.009);
assert.deepEqual(generateStrands([g],spread),loose);
assert.deepEqual(generateStrands([g],{...spread,density:32}).slice(0,16),loose);
assert.deepEqual(generateStrands([g2,g],spread).slice(16),loose);
assert.notDeepEqual(generateStrands([g],{...spread,seed:24}),loose);

// Authentic original head, not a synthetic substitute. Construct guides rooted
// by the actual GNM triangle intersections, as HairLab starter generation does.
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz'));
const bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
const positions=new Float32Array(bytes,0,17821*3),quads=new Uint16Array(bytes,17821*12,17662*4);
const tri=new Uint32Array(quads.length/4*6);for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
const center=geo.boundingBox.getCenter(new T.Vector3()),headSize=geo.boundingBox.getSize(new T.Vector3());
center.y=geo.boundingBox.max.y-headSize.y*.28;center.z-=headSize.z*.10;
const ray=new T.Raycaster(),authentic=[];
for(let i=0;i<240;i++){
 const theta=.1+1.15*(i+1)/240,phi=i*2.399963,d=new T.Vector3(Math.sin(theta)*Math.sin(phi),Math.cos(theta),Math.sin(theta)*Math.cos(phi));
 ray.set(center.clone().addScaledVector(d,1),d.clone().negate());
 const h=ray.intersectObject(head,false)[0];assert(h);
 let n=h.face.normal.clone().normalize();if(n.dot(h.point.clone().sub(center))<0)n.negate();
 const p=h.point.clone().addScaledVector(n,.003);
 const tangent=new T.Vector3(Math.cos(phi),-.7,-Math.sin(phi)).normalize();
 authentic.push(makeGuide(i+1,'Crown',[p.toArray(),p.clone().addScaledVector(n,.025).addScaledVector(tangent,.035).toArray(),p.clone().addScaledVector(n,.012).addScaledVector(tangent,.10).toArray()],n.toArray(),{...defaultStyle(),width:.04,twist:(i%11-5)*30,arch:.35}));
}
const t=performance.now(),dense=generateStrands(authentic,{density:32,samples:32,width:1,curl:1,clump:.8,flyaways:.9,lengthVariation:.6});
const elapsed=performance.now()-t;
assert.equal(dense.length,MAX_STRANDS);
assert.equal(new Set(dense.map(s=>s.guideId)).size,240);
assert(dense.every(s=>s.points.length===33&&s.points.every(p=>p.length===3&&p.every(Number.isFinite))));
for(const s of dense){
 const guide=authentic[s.guideId-1];assert(dist(s.points[0],guide.points[0])<=.0075);
 assert(dot(sub(s.points[0],guide.points[0]),guide.normal)>=-1e-12);
}
const nPerGuide=new Map();for(const s of dense)nPerGuide.set(s.guideId,(nPerGuide.get(s.guideId)||0)+1);
assert(Math.max(...nPerGuide.values())-Math.min(...nPerGuide.values())<=1);
console.log('PASS H6 real strand paths; original guide endpoints, distinct deterministic rooted strands, clump RMS loose/tight mm',(spreadRMS(loose)*1000).toFixed(3),(spreadRMS(tight)*1000).toFixed(3),'curl/flyways/length independent, 240 authentic GNM-rooted guides, max',dense.length,'strands /',dense.length*33,'finite 3D vertices in',elapsed.toFixed(1),'ms (cloud, not iPad).');

// Per-layer options preserve all other guides and share a single render budget.
const layered=authentic.map((g,i)=>({...g,group:i%2?'Back':'Crown'}));
const noOverrides=generateStrands(layered.slice(0,2),spread);
const options={...spread,layerOverrides:{Crown:{density:4,curl:.9,clump:.8}}};
const altered=generateStrands(layered.slice(0,2),options);
assert.equal(altered.length,20);
assert.deepEqual(altered.filter(s=>s.group==='Back'),noOverrides.filter(s=>s.group==='Back'));
assert.notDeepEqual(altered.filter(s=>s.group==='Crown'),noOverrides.filter(s=>s.group==='Crown').slice(0,4));
const capped=generateStrands(layered,{density:32,layerOverrides:{Crown:{density:4}}});
assert.equal(capped.length,4096);assert.equal(new Set(capped.map(s=>s.guideId)).size,240);
assert(capped.filter(s=>s.group==='Back').length>capped.filter(s=>s.group==='Crown').length*5);
assert.throws(()=>generateStrands(layered,{layerOverrides:{NotALayer:{curl:1}}}));
assert.throws(()=>generateStrands(layered,{layerOverrides:{Back:{curl:2}}}));
assert.throws(()=>generateStrands(layered,{layerOverrides:{Back:{fake:2}}}));
console.log('PASS sparse layer options, exact unrelated paths, mixed density cap, every guide represented and invalid settings refused.');

const rendered=generateRenderStrands(layered.slice(0,2),options,'draft',0);
assert.equal(rendered.length,60);
for(const s of altered)assert.deepEqual(rendered.find(t=>t.guideId===s.guideId&&t.index===s.index),s);
console.log('PASS same layered seeded field in draft dense fibre render and export.');
