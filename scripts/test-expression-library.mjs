import assert from 'node:assert/strict';
import {EXPRESSION_BASIS,MAX_EXPRESSIONS,expressionRecord,expressionLibraryJSON,parseExpressionLibrary,readExpressions,writeExpressions,mergeExpressions,expressionAtStrength,expressionStrengthOf} from '../Studio/expression-library.js';
const {body,head}=EXPRESSION_BASIS;
const mem=new Map(),storage={getItem:key=>mem.get(key)??null,setItem:(k,v)=>mem.set(k,v)};
for(const basis of [body,head]){
 const src=Float32Array.from({length:basis.count},(_,i)=>Math.sin(i+1)*2.4),r=expressionRecord(basis,'  Custom  ',src);
 assert.equal(r.name,'Custom');assert.deepEqual(r.values,Array.from(src));
 assert.deepEqual(readExpressions(basis,storage),[]);writeExpressions(basis,[r],storage);assert.deepEqual(readExpressions(basis,storage),[r]);
 const txt=expressionLibraryJSON(basis,[r]);assert.deepEqual(parseExpressionLibrary(basis,txt),[r]);
 for(const p of [0,17,50,73,100]){const a=expressionAtStrength(src,p);assert.equal(expressionStrengthOf(src,a),p);assert(a.every((v,i)=>Math.abs(v-src[i]*p/100)<1e-7))}
 const changed=expressionAtStrength(src,40);changed[4]+=.1;assert.equal(expressionStrengthOf(src,changed),null);
 assert.throws(()=>parseExpressionLibrary(basis===body?head:body,txt),/Incompatible/);
 assert.throws(()=>expressionRecord(basis,'No',new Float32Array(2)),/Invalid/);
 assert.throws(()=>expressionRecord(basis,'No',Array(basis.count).fill(NaN)),/Invalid/);
 assert.throws(()=>expressionRecord(basis,'No',Array(basis.count).fill(3.5)),/Invalid/);
 assert.throws(()=>expressionRecord(basis,'No',{length:basis.count}),/Invalid/);
 const incoming=[expressionRecord(basis,'CUSTOM',src.map(v=>-v)),expressionRecord(basis,'New',src)];
 const merged=mergeExpressions(basis,[r],incoming);assert.equal(merged.added,1);assert.equal(merged.skipped,1);assert.deepEqual(merged.records[0],r);
 assert.throws(()=>expressionLibraryJSON(basis,[r,r]),/Duplicate/);
 assert.throws(()=>mergeExpressions(basis,Array.from({length:MAX_EXPRESSIONS},(_,i)=>expressionRecord(basis,'Full '+i,src)),incoming),/limit/);
 const before=readExpressions(basis,storage);assert.throws(()=>writeExpressions(basis,[r,r],storage),/Duplicate/);assert.deepEqual(readExpressions(basis,storage),before);
}
console.log('Both exact GNM basis contracts, 0–100% scaling, custom detection, local persistence, portable validated backup, merge/no overwrite, and invalid library refusal passed.');
