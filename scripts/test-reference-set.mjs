import assert from 'node:assert/strict';import {serializeReferenceSet,parseReferenceSet,encodeReferenceSet,readReferenceSet} from '../Studio/reference-set.js';import {validateEditedMask} from '../Studio/physique-mask.js';
const w=128,h=256,pixels={width:w,height:h,data:new Uint8ClampedArray(w*h*4)},bits=new Uint8Array(w*h);
for(let y=12;y<h-12;y++)for(let x=0;x<w;x++)if((x>=48&&x<80&&y<120)||(x>=34&&x<94&&y>=90&&y<145)||(x>=42&&x<58&&y>=140)||(x>=70&&x<86&&y>=140))bits[y*w+x]=1;
for(let i=0;i<bits.length;i++)pixels.data.set(bits[i]?[160,180,200,255]:[40,42,44,255],i*4);
const manual=validateEditedMask(bits,w,h,false),settings={pose:'standing',side:'auto',height:170,refineCamera:true,regionRefine:true},views=[{index:0,mode:'light',tolerance:31,manual:true,pixels,mask:manual},{index:1,mode:'auto',tolerance:38,manual:false,pixels:null,mask:null},{index:3,mode:'dark',tolerance:45,manual:true,angle:-49,pixels,mask:manual}];
const text=serializeReferenceSet(settings,views),pack=parseReferenceSet(text);
assert.deepEqual(pack.config,settings);assert.deepEqual(pack.views.map(x=>x.index),[0,1,3]);assert.deepEqual(pack.views[0].pixels.data,pixels.data);assert.deepEqual(pack.views[0].mask.mask,bits);assert.equal(pack.views[2].angle,-49);assert.equal(pack.views[1].pixels,null);
const compressed=await encodeReferenceSet(settings,views);assert(compressed.size<text.length/5);assert.deepEqual(await readReferenceSet(compressed),pack);
assert.deepEqual(await readReferenceSet(new Blob([text])),pack);
for(const mutate of [p=>{p.views[0].pixels.w=9000},p=>{p.views[0].mask.data='bad'},p=>{p.views[2].angle=181},p=>{p.views[0].manual=false},p=>{p.views[0].index=3},p=>{p.settings.height=0}]){
 const p=JSON.parse(text);mutate(p);assert.throws(()=>parseReferenceSet(JSON.stringify(p)));
}
await assert.rejects(()=>readReferenceSet(new Blob(['not a reference set'])));
console.log('Reference pack: exact private RGBA/masks, per-view settings, sparse slots, compressed/JSON round trip; malformed data rejected atomically.');
