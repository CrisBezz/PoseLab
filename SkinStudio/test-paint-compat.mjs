import assert from 'node:assert/strict';
import {parsePaintFile} from './skin-paint.js';
import {MAP_SHA} from './asset-checks.js';
const body='body:vitruvian:f3936d76ba7a67fcf3da847d22e0741f4ea2e67284031548b488befc348c4e54';
const head='head:vitruvian:06d2bf2601b09ec429c6d79db1829f7b136852c7ffe040c8868bebce60961d5c';
const body21='body:vitruvian:a4ae3d83c9404e31388739ba5ec18d2e0ce8764326064277b89237c515c50b0f';
const head21='head:vitruvian:df9f21e4d0d348ab0d3e1b454ffd859a0e50f7f416624a0018d5ff0537161de0';
const sample=source=>({source,size:4096,format:'PoseLab skin paint layer',version:1,opacity:.8,tone:{color:'#aa9977',strength:.4},strokes:[{color:'#804020',radius:.01,opacity:.2,points:[[.2,.3],[.21,.31]]}]});
const bodyNew='body:vitruvian:'+'e'.repeat(64),headNew='head:vitruvian:'+'f'.repeat(64);
for(const [old,current] of [[body,bodyNew],[head,headNew],[body21,bodyNew],[head21,headNew]]){
 const parsed=parsePaintFile(sample(old),current,4096);
 assert.equal(parsed.migrated,true);assert.deepEqual(parsed.strokes,sample(old).strokes);assert.deepEqual(parsed.tone,sample(old).tone);
 assert.equal(parsePaintFile(sample(current),current,4096).migrated,false);
 assert.throws(()=>parsePaintFile(sample(old),current,2048));
 assert.throws(()=>parsePaintFile(sample(old),current.replace('vitruvian','light'),4096));
}
assert.throws(()=>parsePaintFile(sample(body),headNew,4096));
assert.throws(()=>parsePaintFile(sample(head),bodyNew,4096));
assert.throws(()=>parsePaintFile(sample('body:vitruvian:'+'a'.repeat(64)),bodyNew,4096));
const bad=sample(body);bad.strokes[0].points=[[9,0]];assert.throws(()=>parsePaintFile(bad,bodyNew,4096));
for(const [name,old] of [['body',body],['head',head],['body',body21],['head',head21]]){
 const actual=name+':vitruvian:'+MAP_SHA['vitruvian-'+name+'-color.png'];
 const parsed=parsePaintFile(sample(old),actual,4096);
 assert.equal(parsed.migrated,old!==actual);assert.deepEqual(parsed.strokes,sample(old).strokes);
}
console.log('Exact S2.0/S2.1 Vitruvian paint-layer migration, unchanged strokes/tint, strict wrong-atlas refusal passed.');
