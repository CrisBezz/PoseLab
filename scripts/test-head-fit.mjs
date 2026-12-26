import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readHeadModel,evaluateHead,headMesh,V,MODEL_SHA,META_SHA} from '../HeadStudio/head-model.js';
import {fitHead,landmarks,projectPoints} from '../HeadStudio/head-fit.js';
import {createHash} from 'node:crypto';
import {expressionNOM} from '../HeadStudio/head-export.js';
const dir=process.env.GNM_HEAD_ASSETS||'/tmp/headAssets',bytes=fs.readFileSync(dir+'/gnm_head.npz'),metadata=fs.readFileSync(dir+'/metadata.json');
assert.equal(createHash('sha256').update(bytes).digest('hex'),MODEL_SHA);assert.equal(createHash('sha256').update(metadata).digest('hex'),META_SHA);
const m=await readHeadModel(bytes,JSON.parse(metadata));assert.equal(m.base.length,V*3);
const truth=Array(m.ni).fill(0);truth[0]=2;truth[1]=-1.2;truth[3]=1.4;truth[5]=-.8;truth[8]=.6;
const cams=[[.12,-.08,.06,Math.log(1450),224,224,1.5],[-.62,.06,-.04,Math.log(1380),220,225,1.9],[.68,.12,.04,Math.log(1500),224,219,1.3]];
const exs=cams.map((_,i)=>{const ex=Array(m.ne).fill(0);ex[24]=[.8,-.4,.2][i];ex[5]=[.6,-.3,.3][i];return ex});
const observations=cams.map((cam,i)=>{const p=projectPoints(landmarks(m,truth,exs[i]),cam),points=new Float64Array(1458).fill(-10),variance=new Float64Array(729).fill(1201);for(let j=0;j<m.n;j++){points.set(p.subarray(j*2,j*2+2),m.active[j]*2);variance[m.active[j]]=4;}return {points,variance}});
const r=fitHead(m,observations);
const rmse=(x,y)=>Math.sqrt(x.reduce((s,v,i)=>s+(v-y[i])**2,0)/(x.length/3));
const expected=evaluateHead(m,truth),actual=evaluateHead(m,r.id);
console.log('synthetic 3 views',r.perView,'neutral initial',r.neutral,'vertex RMSE mm',rmse(expected,actual)*1000,'base',rmse(expected,m.base)*1000,'coeff',r.id.slice(0,10),'cams',r.cameras);
assert(r.rms<2.5&&r.rms<r.neutral.reduce((a,b)=>a+b,0)/3,'fit improves reprojection');
assert(rmse(expected,actual)<rmse(expected,m.base),'real geometry improvement');
const held=[-.95,.09,.03,Math.log(1500),221,225,1.6],target=projectPoints(landmarks(m,truth,null),held);
const err=p=>Math.sqrt(p.reduce((s,x,i)=>s+(x-target[i])**2,0)/(target.length/2));
const heldBase=err(projectPoints(landmarks(m,Array(m.ni).fill(0),null),held)),heldFit=err(projectPoints(landmarks(m,r.id,null),held));
assert(heldFit<heldBase);console.log('Held-out neutral view RMS',heldBase,heldFit);
const mono=fitHead(m,[observations[0]]);
assert(mono.rms<mono.neutral[0]&&rmse(expected,evaluateHead(m,mono.id))<rmse(expected,m.base));
console.log('Single synthetic view RMS',mono.neutral[0],mono.rms);
assert.throws(()=>fitHead(m,[{points:new Float32Array(1458),variance:new Float32Array(729)}]),/reliable/);
if(process.env.GNM_HEAD_OBSERVATIONS){const sample=JSON.parse(fs.readFileSync(process.env.GNM_HEAD_OBSERVATIONS)).results;const real=fitHead(m,sample);console.log('real GLR residuals',real.neutral,real.perView,'displacement mm',rmse(evaluateHead(m,real.id),m.base)*1000);fs.writeFileSync('/tmp/gnm-real-fit.json',JSON.stringify(real));}
const layerBytes=expressionNOM(m,headMesh(m),r.id,r.expressions[0],.76);
const dv=new DataView(layerBytes.buffer,layerBytes.byteOffset,layerBytes.byteLength);
const ja=Number(dv.getBigUint64(24,true)),jl=Number(dv.getBigUint64(32,true)),ba=Number(dv.getBigUint64(40,true));
const native=JSON.parse(new TextDecoder().decode(layerBytes.subarray(ja,ja+jl))).meshes[0],layer=native.layers[0];
assert.equal(layer.name,'EXPRESSION');assert.equal(layer.factor,1);assert.equal(native.count_vertex,17821);assert.equal(native.count_face,17662);
const neutral=evaluateHead(m,r.id,null,.76),matched=evaluateHead(m,r.id,r.expressions[0],.76,1);let error=0,maxDelta=0;
for(let i=0;i<matched.length;i++){const v=dv.getFloat32(ba+native.vertices.offset+i*4,true),d=dv.getFloat32(ba+layer.offsets.offset+i*4,true);assert.equal(v,matched[i]);error=Math.max(error,Math.abs(v-d-neutral[i]));maxDelta=Math.max(maxDelta,Math.abs(d));}
assert(error<2e-7&&maxDelta>1e-4);assert.throws(()=>expressionNOM(m,headMesh(m),r.id,Array(m.ne).fill(0),1),/no measurable/);
if(process.env.POSEL_HEAD_LAYER_FIXTURE){const f=process.env.POSEL_HEAD_LAYER_FIXTURE;fs.writeFileSync(f,layerBytes);fs.writeFileSync(f+'.source',Buffer.from(neutral.buffer));fs.writeFileSync(f+'.matched',Buffer.from(matched.buffer));}
console.log('P12.1 expression layer neutral maximum error',error,'m; maximum matched delta',maxDelta,'m.');
console.log('P12 actual GNM geometry / shared identity / pose proof PASS');
