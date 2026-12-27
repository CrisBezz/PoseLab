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
s.evaluate(st.identity,st.expression,st.rotations,st.translation);
const controls=skeletalControls(s,model.groups[1].zones);assert.equal(controls.length,16);
function lengths(ctrl){return ctrl.bones.map(({j,p})=>Math.hypot(...[0,1,2].map(a=>s.jBind[j*3+a]-s.jBind[p*3+a])))}
for(const ctrl of controls){let before=lengths(ctrl);st.identity.set(bodyZoneApply(ctrl.zone,new Float32Array(96),.65));s.evaluate(st.identity,st.expression,st.rotations,st.translation);let after=lengths(ctrl);assert(after.every((x,i)=>x>before[i]),ctrl.zone.label);st.identity.fill(0);s.evaluate(st.identity,st.expression,st.rotations,st.translation)}
const camera=new T.PerspectiveCamera(33,884/771,.01,30);camera.position.set(0,.85,3.7);camera.lookAt(0,.85,0);camera.updateMatrixWorld();
for(const pose of ['apose','wave','stride']){
 applyPreset(s,st.rotations,pose);s.evaluate(st.identity,st.expression,st.rotations,st.translation);
 const projection=projectSkeletalControls(s,camera,884,771,controls);
 assert.equal(new Set(projection.groups.map(g=>g.zone.key)).size,16);
 for(const g of projection.groups){if(!g.handle)continue;assert.equal(pickSkeletalControl(projection,g.handle)?.key,g.zone.key,[pose,g.zone.label])}
}
for(const group of model.groups){const t=bodyTargets(model,group.zones,s.numVertices),old=t.owner.slice(),vis=t.visible.slice(),alpha=featherZoneMap(t,s.visibleTriangles);assert.deepEqual(t.owner,old);assert.deepEqual(t.visible,vis);assert(alpha.every((v,i)=>v>=0&&v<=vis[i]+1e-7));assert(alpha.some((v,i)=>v>0&&v<vis[i]));for(let k=1;k<=group.zones.length;k++)assert(alpha.some((v,i)=>v>.08&&old[i]===k),group.zones[k-1].label)}
console.log('P40 skeleton: all 16 authentic bone-length controls grow their mapped segments; actual posed projection and disambiguated handle hit; feather display preserves exact pick ownership.');
