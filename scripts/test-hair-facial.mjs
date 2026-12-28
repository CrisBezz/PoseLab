import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {decode,extendModel} from '../Studio/model.js';
import {headMap,parseHeadPack} from '../Studio/head-transfer.js';
import {TriangleNearest} from '../Studio/own-rig.js';
import {validateGuide,validateProject,collectCards} from '../Studio/hair-cards.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
import {generateStrands} from '../HairLab/strands.js';
import {FACIAL_STYLES,buildFacialStyle} from '../HairLab/facial-groom.js';
const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),canonical={positions:new Float32Array(raw.buffer,raw.byteOffset,17821*3),quads:new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4)};
const tri=new Uint32Array(canonical.quads.length/4*6);for(let i=0,j=0;i<canonical.quads.length;i+=4,j+=6){const q=canonical.quads;tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j)}
function verify(positions,name){
 const near=new TriangleNearest(positions,tri);let max=0;
 for(const meta of FACIAL_STYLES){
  const options={canonical,positions,group:'Sides',firstId:11};const g=buildFacialStyle(meta.id,options);
  assert.equal(g.length,meta.count);assert.deepEqual(g,buildFacialStyle(meta.id,options));assert(g.every((h,i)=>h.group==='Sides'&&h.id===11+i));
  for(const h of g){validateGuide(h);let d=near.query(...h.points[0]).distance;assert(d<.0008);max=Math.max(max,d);assert(h.points.slice(1).every(p=>near.query(...p).distance<.007));}
  const mesh=collectCards(g,[],{atlas:true});assert(mesh.completeUV&&mesh.positions.every(Number.isFinite)&&mesh.faceIndices.every(x=>x<mesh.positions.length/3));assert(generateStrands(g,{density:20}).length>g.length*10);
  const project={format:'PoseLab HairLab',version:2,head:null,guides:g,hidden:[],appearance:defaultAppearance(),groomView:'render'};assert.deepEqual(validateProject(project).guides,g);
  const reduced=buildFacialStyle(meta.id,{...options,limit:16});assert.equal(reduced.length,16);if(name==='canonical'&&['brows','moustache'].includes(meta.id))assert.equal(reduced.filter(h=>h.points[0][0]<0).length,8);
  if(meta.id==='brows'&&name==='canonical'){assert(g.filter(h=>h.points[0][0]<0).length===22);assert(g.every(h=>h.points[0][1]>1.61&&h.points[0][1]<1.628));}
  if(meta.id==='moustache'&&name==='canonical')assert(g.every(h=>h.points[0][1]>1.538&&h.points[0][1]<1.557));
  if(meta.id==='beard'&&name==='canonical')assert(g.some(h=>Math.abs(h.points[0][0])>.05&&h.points[0][1]>1.54));
  if(meta.id==='goatee'&&name==='canonical')assert(g.every(h=>Math.abs(h.points[0][0])<.028&&h.points[0][1]<1.524));
  if(name==='canonical'&&process.env.H15_FIXTURE_DIR){fs.mkdirSync(process.env.H15_FIXTURE_DIR,{recursive:true});fs.writeFileSync(process.env.H15_FIXTURE_DIR+'/'+meta.id+'.posehair',JSON.stringify(project))}
 }
 console.log(name,'max root distance (m)',max);
}
verify(canonical.positions,'canonical');
assert.throws(()=>buildFacialStyle('bad',{canonical,positions:canonical.positions}));
assert.throws(()=>buildFacialStyle('beard',{canonical,positions:new Float32Array(12)}));
globalThis.window=globalThis;
await import('../Studio/vendor/gnm-body.js');
const d=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));
const model=JSON.parse(d.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')));
const solver=new GNMBodyDemo.GNMBodySolver(extendModel(model,extra));
const {newState}=await import('../Studio/pose.js'),state=newState(solver);
state.identity[1]=1.5;state.identity[7]=-.8;solver.evaluate(state.identity,state.expression,state.rotations,state.translation);
const shaped=Float32Array.from({length:17821*3},(_,i)=>solver.vBind[3*headMap[Math.floor(i/3)]+i%3]);assert(shaped.some((p,i)=>Math.abs(p-canonical.positions[i])>.002));verify(shaped,'evaluated authentic GNM identity');
if(process.env.POSEL_HAIR_HEAD_FIXTURE){const f=await parseHeadPack(fs.readFileSync(process.env.POSEL_HAIR_HEAD_FIXTURE,'utf8'));verify(f.neutral,'verified fitted Head Studio identity')}
console.log('PASS H15: exterior anatomical masks, skin-close guides, actual vertex correspondence, limited capacity, ordinary card/UV/strand export.');
