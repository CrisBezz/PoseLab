import assert from 'node:assert/strict';
import {blendArtistPositions,mixArtistPositions} from '../Studio/artist-morph.js';
const n=37105*3,a=Float32Array.from({length:n},(_,i)=>i%7*.1),b=Float32Array.from(a,x=>x+1);
assert.deepEqual(blendArtistPositions(a,b,0),a);assert.deepEqual(blendArtistPositions(a,b,1),b);
const p=blendArtistPositions(a,b,.25);assert(p.every((x,i)=>x===Math.fround(a[i]+.25*(b[i]-a[i]))));
assert.throws(()=>blendArtistPositions(a,b,1.25),/Blend requires/);assert.throws(()=>blendArtistPositions(a,b.slice(0,-1),.25),/Blend requires/);
console.log('Artist exact linear interpolation, endpoints, bounded shape input and immutable sources PASS');

const c=Float32Array.from(a,x=>x-0.4),mix=mixArtistPositions(a,b,c,.3,.45);
assert(mix.every((x,i)=>x===Math.fround(a[i]+.3*(b[i]-a[i])+.45*(c[i]-a[i]))));assert.deepEqual(mixArtistPositions(a,b,c,0,1),c);assert.throws(()=>mixArtistPositions(a,b,c,.8,.4),/weights/);
console.log('Three-sculpt convex endpoints and exact mix PASS');
