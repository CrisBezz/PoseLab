import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Vector3} from '../Studio/vendor/three.module.js';
import {decode,MODEL_SHA,extendModel} from '../Studio/model.js';
import {newState} from '../Studio/pose.js';
import {canonicalHairHead,headVertices,prepareHairGeometry,parseHairProject,applyHairGeometry,hairSourceMatches} from '../Studio/hair-attachment.js';
import {makeGuide} from '../Studio/hair-cards.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
import {parseHeadPack} from '../Studio/head-transfer.js';
import {posedAttachment,defaultHeadSettings} from '../Studio/head-assembly.js';
import {appendTexturedHairNOM} from '../Studio/hair-nom.js';
import {nomBytes} from '../Studio/export.js';
globalThis.window=globalThis;
await import('../Studio/vendor/gnm-body.js');
const raw=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));assert.equal(createHash('sha256').update(raw).digest('hex'),MODEL_SHA);
const model=JSON.parse(raw.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(model,extra)),state=newState(s),evalPose=()=>s.evaluate(state.identity,state.expression,state.rotations,state.translation);
evalPose();
const t=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(t.quads,Uint16Array),uvs:decode(t.uvs,Float32Array),uvFaces:decode(t.uvFaces,Uint32Array)};
const scalp=canonicalHairHead(s.templateVertices,top),sourceBytes=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz'));assert.deepEqual(Buffer.from(scalp.positions.buffer),sourceBytes.subarray(0,17821*12));assert.deepEqual(Buffer.from(Uint16Array.from(scalp.quads).buffer),sourceBytes.subarray(17821*12));
function guidesFor(source){
 const v=source.positions;let highest=-1,high=-Infinity;for(let i=0;i<v.length;i+=3)if(v[i+1]>high){highest=i;high=v[i+1]}
 return [0,1,2].map(j=>{const root=Array.from(v.subarray(highest,highest+3));root[1]+=.003+j*.001;return makeGuide(j+1,j===2?'Sides':'Crown',[root,[root[0]+.035+j*.007,root[1]+.015,root[2]+.025],[root[0]+.065+j*.006,root[1]-.04,root[2]+.065]],[0,1,0],{width:.04,taper:.5,twist:15,segments:12,arch:.2,tile:j})})
}
const obj={format:'PoseLab HairLab',version:2,head:null,guides:guidesFor(scalp),hidden:[],appearance:defaultAppearance()};
const hair=await parseHairProject(JSON.stringify(obj),s.templateVertices,top);
const maxDiff=(a,b)=>a.reduce((m,x,i)=>Math.max(m,Math.abs(x-b[i])),0),dist=(p,i,j)=>new Vector3().fromArray(p,i*3).distanceTo(new Vector3().fromArray(p,j*3));
let base=applyHairGeometry(hair,headVertices(s.vBind),headVertices(s.vOut));assert(maxDiff(base,hair.mesh.positions)<2e-7);
const head=s.jointMap.head;state.rotations[head*3+1]=.65;state.rotations[head*3]=-.2;state.translation.set([.1,.02,-.04]);evalPose();
let posed=applyHairGeometry(hair,headVertices(s.vBind),headVertices(s.vOut));assert(maxDiff(posed,base)>.04);
for(const a of hair.anchors)assert(Math.abs(dist(base,a.start,a.start+a.count-1)-dist(posed,a.start,a.start+a.count-1))<2e-7);
let shapeHair=null,shapeMode=-1,bestShape=0;for(let k=0;k<state.identity.length;k++){state.identity.fill(0);state.identity[k]=1;evalPose();const candidate=applyHairGeometry(hair,headVertices(s.vBind),headVertices(s.vOut)),d=maxDiff(candidate,posed);if(d>bestShape){bestShape=d;shapeMode=k;shapeHair=candidate}if(bestShape>.008)break}assert(bestShape>.001);console.log('Actual shape mode',shapeMode,'hair change',bestShape,'m');
assert(hairSourceMatches(hair,null));
const bad={...obj,guides:[{...obj.guides[0],points:obj.guides[0].points.map(p=>[p[0],p[1]+.2,p[2]])}]};assert.throws(()=>prepareHairGeometry(bad,scalp),/not rooted/);
state.identity.fill(0);evalPose();const bodyNOM=nomBytes(s.vOut,top),combined=appendTexturedHairNOM(bodyNOM,hair.mesh,posed,hair.png,hair.appearance,{opacityPNG:hair.opacityPNG,basePositions:base});
const h=new DataView(combined.buffer),meta=JSON.parse(new TextDecoder().decode(combined.subarray(72,72+Number(h.getBigUint64(32,true)))));assert.equal(meta.meshes.length,2);assert.equal(meta.images.length,2);assert(meta.meshes[1].layers.some(l=>l.name==='HAIR POSE'));
if(process.env.POSEL_HAIR_ATTACH_FIXTURE)fs.writeFileSync(process.env.POSEL_HAIR_ATTACH_FIXTURE,JSON.stringify(obj));
if(process.env.POSEL_HAIR_HEAD_FIXTURE){
 const p=await parseHeadPack(fs.readFileSync(process.env.POSEL_HAIR_HEAD_FIXTURE,'utf8')),fitted={...obj,head:p.raw,guides:guidesFor({positions:p.neutral})},f=await parseHairProject(JSON.stringify(fitted),s.templateVertices,top);
 assert(!hairSourceMatches(f,null));assert(hairSourceMatches(f,p));const changedPack={...p,raw:'changed',neutral:p.neutral.map((x,i)=>i===0?x+.001:x)};assert(!hairSourceMatches(f,changedPack));
 let a=posedAttachment(p,s,defaultHeadSettings());let hp=applyHairGeometry(f,a.neutral,a.posedNeutral);const held=applyHairGeometry(f,a.neutral,a.neutral);assert(maxDiff(hp,held)>.04);
 state.rotations.fill(0);state.translation.fill(0);evalPose();a=posedAttachment(p,s,defaultHeadSettings());const unposed=applyHairGeometry(f,a.neutral,a.posedNeutral);assert(maxDiff(unposed,held)<3e-6);
 console.log('Fitted head scalp and head-pose proof PASS');
}
console.log('Hair attachment PASS: exact original head correspondence, original geometry endpoint',maxDiff(base,hair.mesh.positions),'m, rigid per-card head rotation, live body identity, guarded roots and textured native assembly.');
