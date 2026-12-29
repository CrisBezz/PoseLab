import assert from 'node:assert/strict';
import {createViewportProfile} from '../HairLab/viewport-profile.js';
let result=null;
const p=createViewportProfile(r=>result=r,{duration:100,warmup:2});
p.start('Fine');for(let t=0;t<250;t+=20)p.frame(t,2,{triangles:7000,width:1200,height:800});
assert.equal(p.active,false);assert.equal(result.fps,50);assert.equal(result.p95,20);assert.equal(result.cpu,2);assert.equal(result.triangles,7000);
p.start('Studio');p.cancel();assert.equal(p.active,false);console.log('PASS viewport measurement timing, warmup, completion and cancel');
