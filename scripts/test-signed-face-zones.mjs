import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {extendModel} from '../Studio/model.js';
import {bodyFaceZones,headFaceZones,zoneValue,applyZone,faceZoneLimits} from '../Studio/face-zones.js';
import {expressionPresets} from '../Studio/expression-presets.js';
import {newState} from '../Studio/pose.js';
import {headMap} from '../Studio/head-transfer.js';
import {EX_IDS,readHeadModel,evaluateHead} from '../HeadStudio/head-model.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))))),st=newState(s);
const close=(x,y,tol=1e-5)=>assert(Math.abs(x-y)<tol,[x,y]);
function check(title,zones,count,base,evaluate){
 const zero=new Float32Array(count),presets=expressionPresets(zones,count);
 for(const z of zones){
  const positive=applyZone(z,zero,.5);close(zoneValue(z,positive),.5);
  const off=applyZone(z,zero,-1);assert(off.every(v=>v===0));
  const on=applyZone(z,zero,-1,{opposite:true});close(zoneValue(z,on),z.opposite||0);
  assert(on.every(v=>Number.isFinite(v)&&Math.abs(v)<=3));
  const mesh=evaluate(on),field=z.field(),range=z.opposite||0;let max=0;for(let i=0;i<mesh.length;i++)max=Math.max(max,Math.abs(mesh[i]-base[i]-range*field[i]));
  assert(max<2e-6,[title,z.key,max]);
 }
 // Real negatively-valued base expressions must not jump toward zero when
 // a touch starts. Freeze the existing range throughout the same gesture.
 for(const [key,part] of [['sad','left-smile'],['angry','left-brow'],['surprised','left-lid']]){
  const source=presets.find(p=>p.key===key).values,z=zones.find(z=>z.key===part),start=zoneValue(z,source);assert(start<-.03,[title,key,part,start]);
  const unchanged=applyZone(z,source,start);assert(unchanged.every((v,i)=>v===source[i]));
  const next=applyZone(z,source,start+.055);close(zoneValue(z,next),start+.055);
  assert(zoneValue(z,next)<0,[title,key,part,zoneValue(z,next)]);
  close(zoneValue(z,applyZone(z,source,start-.5)),start);
  const extend=applyZone(z,source,start-.5,{opposite:true});close(zoneValue(z,extend),Math.min(start,z.opposite));
  console.log(title,key,part,Math.round(start*100)+'% → '+Math.round(zoneValue(z,next)*100)+'% (opposite OFF), safe negative endpoint',Math.round(zoneValue(z,extend)*100)+'%');
 }
 const mouth=zones.find(z=>z.key==='mouth');close(zoneValue(mouth,applyZone(mouth,zero,-.3,{opposite:true})),0);
 const old=presets.find(p=>p.key==='wink-left').values,prior=zoneValue(mouth,old);assert(prior<0);
 close(zoneValue(mouth,applyZone(mouth,old,prior-.2,{opposite:true})),prior);
 close(zoneValue(mouth,applyZone(mouth,old,prior/2)),prior/2);
 const limits=faceZoneLimits(mouth,prior,true);close(limits.min,prior);close(limits.max,1);
 console.log(title,'negative existing mouth value can recover to neutral but cannot be extended; positive endpoints unchanged.');
}
s.evaluate(st.identity,st.expression,st.rotations,st.translation);
check('Body',bodyFaceZones(s),s.numExpression,s.vOut.slice(),v=>s.evaluate(st.identity,v,st.rotations,st.translation).slice());
const path=process.env.GNM_HEAD_ASSETS||'/tmp/headAssets';
if(fs.existsSync(path+'/gnm_head.npz')){
 const m=await readHeadModel(new Uint8Array(fs.readFileSync(path+'/gnm_head.npz')),JSON.parse(fs.readFileSync(path+'/metadata.json'))),id=new Float32Array(m.ni);
 check('Head',headFaceZones(m,headMap,EX_IDS),m.ne,m.base,v=>evaluateHead(m,id,v));
}else console.log('Head model not available; skipped.');
