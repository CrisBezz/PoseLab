import assert from 'node:assert/strict';
import {cropDrag} from '../HeadStudio/head-crop-ui.js';
assert.deepEqual(cropDrag({x:.5,y:.5,size:.8},100,-40,1000,400),{x:.6,y:.4,size:.8});
assert.deepEqual(cropDrag({x:.5,y:.5,size:.8},-2000,500,1000,400),{x:0,y:1,size:.8});
assert.throws(()=>cropDrag({x:.5,y:.5,size:.8},NaN,1,1000,400),/Invalid/);
console.log('Large crop direct source-pixel drag, bounds, unchanged scale PASS');
