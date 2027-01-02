import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {parseGeometry} from './skin-core.js';
import {skinUVEdges} from './uv-guide.js';
for(const variant of ['body','head']){
 const g=parseGeometry(new Uint8Array(gunzipSync(readFileSync(new URL('./assets/'+variant+'.bin.gz',import.meta.url)))),variant);
 const e=skinUVEdges(g),seen=new Set();
 assert.equal(e.faces,Array.from(g.groups).filter(v=>v===0).length);
 assert(e.inner.length>1000&&e.borders.length>100);
 for(const x of [...e.inner,...e.borders]){assert(x.a>=0&&x.a<x.b&&x.b<g.uvs.length/2);assert(!seen.has(x.a+':'+x.b));seen.add(x.a+':'+x.b);assert(x.count>=1)}
 const expected=new Map();for(let f=0;f<g.groups.length;f++)if(g.groups[f]===0)for(let k=0;k<4;k++){const a=g.uvFaces[4*f+k],b=g.uvFaces[4*f+(k+1)%4];if(a===b)continue;const id=Math.min(a,b)+':'+Math.max(a,b);expected.set(id,(expected.get(id)||0)+1)}
 assert.equal(expected.size,seen.size);for(const x of [...e.inner,...e.borders])assert.equal(x.count,expected.get(x.a+':'+x.b));
 console.log(variant,e.faces,'canonical skin quads,',e.inner.length,'shared UV edges,',e.borders.length,'boundary UV edges');
}
