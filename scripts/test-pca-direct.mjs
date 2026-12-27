import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {extendModel} from '../Studio/model.js';
import {newState,applyPreset} from '../Studio/pose.js';
import {buildBodyZones,bodyZoneApply,bodyTargets} from '../Studio/body-zones.js';
import {skeletalControls,projectSkeletalControls,pickSkeletalControl} from '../Studio/skeleton-shape-view.js';
import {featherZoneMap} from '../Studio/zone-feather.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))))),st=newState(s),model=buildBodyZones(s);
const {pcaZones,pcaTargets,pcaJointInfluence,pcaApply,pcaValue}=await import('../Studio/pca-direct.js');
const group=(start,count,kind)=>[
 ...Array.from({length:count},(_,i)=>({index:start+i,label:kind+' '+i,min:-3,max:3})),
 ...s.raw.physique.identityLabels.flatMap((label,i)=>s.raw.physique.identityKinds[i]===kind?[{label,index:42+i,min:-3,max:3}]:[])
];
const groups=[pcaZones(s,'identity',group(16,8,'body')),pcaZones(s,'identity',group(0,8,'skeletal'),{skeletal:true}),pcaZones(s,'identity',group(24,10,'face')),pcaZones(s,'identity',group(34,8,'hand')),pcaZones(s,'expression',s.exSparse.map((_,index)=>({index,label:'expression '+index,min:-3,max:3})))];
assert.deepEqual(groups.map(q=>q.length),[32,16,24,8,43]);
const vis=new Set(s.visibleTriangles);
for(const zones of groups)for(const z of zones){
 const vals=st[z.field];assert.equal(pcaValue(z,vals),.5);
 for(const amount of [.2,.8]){
  const out=pcaApply(z,vals,amount);
  assert(Math.abs(out[z.index]-(amount<.5?-1.8:1.8))<1e-6);
  assert(out.every((x,i)=>i===z.index||x===vals[i]));
 }
 const target=pcaTargets([z],s.numVertices),basis=(z.field==='identity'?s.idSparse:s.exSparse)[z.index],ids=new Set(basis.indices);
 assert(target.visible.every((v,i)=>v>=0&&v<=1&&(!v||ids.has(i)&&vis.has(i))));
 if(z.skeletal)assert.equal(Math.max(...pcaJointInfluence(z)),1,z.label);
 else assert(target.visible.some(x=>x===1),z.label);
}
console.log('Authentic GNM direct PCA maps, influence supports, joint response, signed edits and untouched coefficients verified for '+groups.flat().length+' modes.');
