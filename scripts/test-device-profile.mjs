import assert from 'node:assert/strict';
import {createDeviceProfile,summary} from '../Studio/device-profile.js';
let time=0;const p=createDeviceProfile({now:()=>time,duration:100,warmup:2});
assert.equal(p.begin('pose'),null);p.enable(true);
let t=p.begin('evaluate','GNM');time+=8;p.end(t);t=p.begin('evaluate','GNM');time+=17;p.end(t);t=p.begin('evaluate','GNM');time+=6;p.end(t,false);
assert.deepEqual(p.report().operations,[{label:'evaluate · GNM',timingMs:{samples:2,median:8,p95:17,max:17},failed:1}]);
assert(p.start('GNM'));assert(!p.start('GNM'));
const stats={triangles:74000,drawCalls:10,pixelWidth:800,pixelHeight:800};
for(let i=0;p.active&&i<100;i++){time+=16;p.frame(time,3,stats)}
const q=p.report().view;assert(q&&q.fps===62.5&&q.frameMs.p95===16&&q.cpuSubmitMs.median===3&&q.triangles===74000);assert.equal(p.active,false);
t=p.begin('stale');p.enable(false);p.enable(true);p.end(t);assert.equal(p.report().operations.length,1);
p.start('GNM');p.cancel('background');assert.equal(p.report().viewReason,'background');assert.deepEqual(p.report().view,q);
for(let i=0;i<90;i++){const t=p.begin('many');time++;p.end(t)}assert.equal(p.report().operations.at(-1).timingMs.samples,60);
p.clear();assert.equal(p.report().view,null);assert.equal(p.report().operations.length,0);
assert.equal(summary([NaN,-1,Infinity]),null);
console.log('PASS P61 bounded samples, genuine rendered frame cadence, cancellation, inactive and stale session guards');
