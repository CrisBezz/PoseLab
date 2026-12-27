import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {extendModel} from '../Studio/model.js';
import {bodyFaceZones,headFaceZones,zonePoint,zoneValue,applyZone} from '../Studio/face-zones.js';
import {newState} from '../Studio/pose.js';
import {faceTargets,hitFaceTarget} from '../Studio/face-targets.js';
import {headMap} from '../Studio/head-transfer.js';
import {EX_IDS,readHeadModel,evaluateHead} from '../HeadStudio/head-model.js';
globalThis.window=globalThis;
await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')))));
const st=newState(s);s.evaluate(st.identity,st.expression,st.rotations,st.translation);
const bodyZones=bodyFaceZones(s);
function verifyTargets(zones,count){
 const t=faceTargets(zones,count);assert.equal(new Set(t.colors).size,11);assert(t.visible.filter(v=>v>0).length<1800);
 for(let i=0;i<zones.length;i++){
  const z=zones[i],owned=t.owner.findIndex((k,j)=>k===i+1&&t.visible[j]>.3);assert(owned>=0,z.key);
  assert.equal(hitFaceTarget(t,[owned,owned,owned],[.2,.4,.4]),z);
  const ix=t.owner.findIndex(k=>k===0);assert.equal(hitFaceTarget(t,[ix,ix,ix],[.3,.3,.4]),null);
  const tint=t.visible.filter((w,j)=>w>0&&t.owner[j]===i+1).length;assert(tint>15&&tint<450,[z.key,tint]);
 }
 return t;
}
const bodyTargets=verifyTargets(bodyZones,37105);
function verify(zones,n,base,evaluate){
 assert.equal(zones.length,11);
 for(const z of zones){
  const zero=new Float32Array(n),a=applyZone(z,zero,1),half=applyZone(z,zero,.5);
  assert(Math.abs(zoneValue(z,a)-1)<1e-6,z.key);assert(Math.abs(zoneValue(z,half)-.5)<1e-6,z.key);
  assert(a.every(v=>Math.abs(v)<=3));const moved=evaluate(a),field=z.field();let max=0;
  for(let i=0;i<base.length;i++)max=Math.max(max,Math.abs(moved[i]-base[i]-field[i]));
  assert(max<2e-6,[z.key,max]);assert(field.some(v=>Math.abs(v)>.001),z.key);
  const opposite=zones.find(k=>k.key===z.key.replace(/^left/,'right'))||zones.find(k=>k.key===z.key.replace(/^right/,'left'));
  if(z.key.endsWith('-lid')&&opposite&&opposite!==z)assert(Math.abs(zoneValue(opposite,a))<.01);
  assert(half.every((v,i)=>Math.abs(v-a[i]/2)<1e-6));assert(applyZone(z,a,0).every(v=>Math.abs(v)<2e-6));
  console.log(z.key,Math.round(z.range*10000)/10+' mm measured', 'field parity',max.toExponential(2));
 }
}
const bodyBase=s.vOut.slice(),center=Array.from(s.worldT.slice(s.jointMap.head*3,s.jointMap.head*3+3));center[1]+=.06;center[2]+=.02;
verify(bodyZones,s.numExpression,bodyBase,a=>s.evaluate(st.identity,a,st.rotations,st.translation).slice());
const out={body:{center,anchors:Object.fromEntries(bodyZones.map(z=>[z.key,zonePoint(z,bodyBase)]))}};
const path=process.env.GNM_HEAD_ASSETS||'/tmp/headAssets';
if(fs.existsSync(path+'/gnm_head.npz')){
 const m=await readHeadModel(new Uint8Array(fs.readFileSync(path+'/gnm_head.npz')),JSON.parse(fs.readFileSync(path+'/metadata.json'))),zones=headFaceZones(m,headMap,EX_IDS),id=new Float32Array(m.ni);
 verify(zones,m.ne,m.base,a=>evaluateHead(m,id,a));
 const h=verifyTargets(zones,m.base.length/3);for(let i=0;i<headMap.length;i++){assert.equal(h.owner[i],bodyTargets.owner[headMap[i]]);assert.equal(h.visible[i],bodyTargets.visible[headMap[i]])}
 console.log('Exact compact, disjoint anatomical mask mapping across both models.');
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<m.base.length;i++){min[i%3]=Math.min(min[i%3],m.base[i]);max[i%3]=Math.max(max[i%3],m.base[i])}
 out.head={center:min.map((v,i)=>(v+max[i])/2),size:min.map((v,i)=>max[i]-v),anchors:Object.fromEntries(zones.map(z=>[z.key,zonePoint(z,m.base)]))};
}if(process.env.POSEL_FACE_FIXTURE)fs.writeFileSync(process.env.POSEL_FACE_FIXTURE,JSON.stringify(out));
console.log('Verified real GNM expression endpoints, half strength, reset, bilateral eyelid independence and exact highlight displacement field.');
