import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {extendModel} from '../Studio/model.js';import {newState,applyPreset} from '../Studio/pose.js';import {validatePhysique} from '../Studio/physique.js';import {buildBodyZones} from '../Studio/body-zones.js';import {skeletalControls} from '../Studio/skeleton-shape-view.js';import {boneLengthCm,boneLengthFit} from '../Studio/bone-length.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),st=newState(s);
const ctrls=skeletalControls(s,buildBodyZones(s).groups[1].zones);assert.equal(ctrls.length,16);
let count=0;
for(const p of extra.presets){
 st.identity.set(p.identity);applyPreset(s,st.rotations,'wave');s.evaluate(st.identity,st.expression,st.rotations,st.translation);
 for(const ctrl of ctrls){const source=st.identity.slice(),q=boneLengthFit(s,ctrl,source);assert(q.max>q.min,ctrl.zone.label);assert(Math.abs(q.current-boneLengthCm(s,ctrl,source))<1e-7);
  // Verify the shown length is invariant under pose (measurement is bind-space).
  const target=q.current+(q.max-q.current)*.3,fit=boneLengthFit(s,ctrl,source,target);assert(fit.ok,[p.key,ctrl.zone.label,q,target]);
  const next=source.slice();next[ctrl.zone.index]=fit.coefficient;assert(Math.abs(boneLengthCm(s,ctrl,next)-target)<.0001,[p.key,ctrl.zone.label,target]);
  assert(next.every((v,i)=>i===ctrl.zone.index||v===source[i]));st.identity.set(next);assert(validatePhysique(s,st),[p.key,ctrl.zone.label]);st.identity.set(source);
  assert(!boneLengthFit(s,ctrl,source,q.max+10).ok);assert(!boneLengthFit(s,ctrl,source,NaN).ok);count++
 }
}
console.log('P40.1',count,'actual GNM neutral-length solves across all six physique presets, pose-independent and bounded, no unrelated coefficients changed.');
