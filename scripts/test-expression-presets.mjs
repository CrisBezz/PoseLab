import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {extendModel} from '../Studio/model.js';
import {bodyFaceZones,headFaceZones} from '../Studio/face-zones.js';
import {expressionPresets} from '../Studio/expression-presets.js';
import {expressionAtStrength,expressionStrengthOf} from '../Studio/expression-library.js';
import {newState} from '../Studio/pose.js';
import {headMap} from '../Studio/head-transfer.js';
import {EX_IDS,readHeadModel,evaluateHead} from '../HeadStudio/head-model.js';
globalThis.window=globalThis;
await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')))));
const st=newState(s);s.evaluate(st.identity,st.expression,st.rotations,st.translation);
function verify(title,zones,n,base,evaluate){
 const presets=expressionPresets(zones,n);assert.equal(presets.length,10);
 for(const p of presets){
  assert(p.values.every(v=>Number.isFinite(v)&&Math.abs(v)<=2.400001));
  const mesh=evaluate(p.values);assert(mesh.every(Number.isFinite));
  let max=0;for(let i=0;i<base.length;i++)max=Math.max(max,Math.abs(mesh[i]-base[i]));
  if(p.key==='neutral')assert(max<1e-7);else assert(max>.001);
  const half=expressionAtStrength(p.values,50),halfMesh=evaluate(half),zeroMesh=evaluate(expressionAtStrength(p.values,0));
  if(p.key!=='neutral')assert.equal(expressionStrengthOf(p.values,half),50);
  let halfError=0,zeroError=0;for(let i=0;i<base.length;i++){halfError=Math.max(halfError,Math.abs(halfMesh[i]-(base[i]+mesh[i])/2));zeroError=Math.max(zeroError,Math.abs(zeroMesh[i]-base[i]))}
  assert(halfError<2e-6&&zeroError<2e-6,[title,p.key,halfError,zeroError]);
  console.log(title,p.key,'max movement mm',(max*1000).toFixed(2),Object.fromEntries(Object.entries(p.measured).map(([k,v])=>[k,+v.toFixed(2)])));
 }
 const p=k=>presets.find(x=>x.key===k).measured;
 for(const side of ['left','right']){
  assert(p('happy')[side+'-smile']>.2);
  assert(p('sad')[side+'-smile']<-.15);
  assert(p('surprised')[side+'-brow']>.4);
  assert(p('angry')[side+'-brow']<-.2);
  assert(p('wink-'+side)[side+'-lid']>.5);
  assert(Math.abs(p('wink-'+side)[(side==='left'?'right':'left')+'-lid'])<.2);
 }
 assert(p('surprised').mouth>.3);
 assert(p('pucker').pucker>.4);
}
verify('Body',bodyFaceZones(s),s.numExpression,s.vOut.slice(),a=>s.evaluate(st.identity,a,st.rotations,st.translation).slice());
const path=process.env.GNM_HEAD_ASSETS||'/tmp/headAssets';
if(fs.existsSync(path+'/gnm_head.npz')){
 const m=await readHeadModel(new Uint8Array(fs.readFileSync(path+'/gnm_head.npz')),JSON.parse(fs.readFileSync(path+'/metadata.json'))),zones=headFaceZones(m,headMap,EX_IDS),id=new Float32Array(m.ni);
 verify('Head',zones,m.ne,m.base,a=>evaluateHead(m,id,a));
}else console.log('Head asset unavailable; Head endpoint test skipped.');
console.log('Verified genuine expression basis, signed measured directions, bounded coefficients and unilateral winks.');
