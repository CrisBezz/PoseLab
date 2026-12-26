import assert from 'node:assert/strict';
import {cropRect,cropPixels} from '../Studio/turnaround-sheet.js';
const r=cropRect({x:31.1,y:30.2},{x:-3,y:-2},40,40);assert.deepEqual(r,{x:0,y:0,w:32,h:31});
assert.equal(cropRect({x:10,y:10},{x:15,y:15},40,40),null);
const p={width:40,height:40,data:Uint8ClampedArray.from({length:40*40*4},(_,i)=>i%251)};
const c=cropPixels(p,{x:11,y:7,w:20,h:19});assert.equal(c.data.length,20*19*4);
for(let y=0;y<c.height;y++)assert.deepEqual(c.data.subarray(y*80,(y+1)*80),p.data.subarray(((y+7)*40+11)*4,((y+7)*40+31)*4));
assert.throws(()=>cropPixels(p,{x:30,y:0,w:20,h:20}),/complete reference/);
console.log('Turnaround sheet integer crop, reverse drag, exact RGBA/alpha and bounds PASS');
