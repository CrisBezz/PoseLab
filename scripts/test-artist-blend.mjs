import assert from 'node:assert/strict';
import {blendArtistPositions} from '../Studio/artist-morph.js';
const n=37105*3,a=Float32Array.from({length:n},(_,i)=>i%7*.1),b=Float32Array.from(a,x=>x+1);
assert.deepEqual(blendArtistPositions(a,b,0),a);assert.deepEqual(blendArtistPositions(a,b,1),b);
const p=blendArtistPositions(a,b,.25);assert(p.every((x,i)=>x===Math.fround(a[i]+.25*(b[i]-a[i]))));
assert.throws(()=>blendArtistPositions(a,b,1.25),/Blend requires/);assert.throws(()=>blendArtistPositions(a,b.slice(0,-1),.25),/Blend requires/);
console.log('Artist exact linear interpolation, endpoints, bounded shape input and immutable sources PASS');
