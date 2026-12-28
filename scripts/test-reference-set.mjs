import assert from 'node:assert/strict';import {serializeReferenceSet,parseReferenceSet,encodeReferenceSet,readReferenceSet} from '../Studio/reference-set.js';import {validateEditedMask,extractMask} from '../Studio/physique-mask.js';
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

// Low contrast uses an existing method identity in the v1 file; alpha
// holes are authoritative. Both masks and source RGBA must roundtrip exactly.
const low={width:w,height:h,data:new Uint8ClampedArray(w*h*4)},alpha={width:w,height:h,data:new Uint8ClampedArray(w*h*4)};
const gap=bits.slice();for(let y=105;y<110;y++)for(let x=56;x<65;x++)gap[y*w+x]=0;
for(let i=0;i<bits.length;i++){const shade=120+14*bits[i];low.data.set([shade,shade,shade,255],i*4);alpha.data.set([180,180,180,gap[i]?255:0],i*4)}
const lowMask=extractMask(low.data,w,h),alphaMask=extractMask(alpha.data,w,h);assert(lowMask.lowContrast);assert.deepEqual(lowMask.mask,bits);assert.deepEqual(alphaMask.mask,gap);
const savedAuto=await readReferenceSet(await encodeReferenceSet(settings,[{index:0,mode:'auto',tolerance:38,manual:false,pixels:low,mask:lowMask},{index:1,mode:'auto',tolerance:38,manual:false,pixels:alpha,mask:alphaMask}]));
assert.equal(savedAuto.views[0].mask.method,'plain');assert.equal(savedAuto.views[1].mask.method,'alpha');assert.deepEqual(savedAuto.views[0].mask.mask,bits);assert.deepEqual(savedAuto.views[1].mask.mask,gap);assert.deepEqual(savedAuto.views[0].pixels.data,low.data);assert.deepEqual(savedAuto.views[1].pixels.data,alpha.data);
console.log('Auto low contrast and alpha holes: exact v1 compressed reference round trip.');

// P53 optional confidence bands are settings, never changes to saved masks.
const focusedSettings={...settings,focus:{top:15,bottom:12}};
const focused=await readReferenceSet(await encodeReferenceSet(focusedSettings,views));
assert.deepEqual(focused.config,focusedSettings);assert.deepEqual(focused.views[0].mask.mask,bits);
for(const focus of [{top:-1,bottom:12},{top:26,bottom:12},{top:15,bottom:21},{top:10,bottom:1.5}]){
 const p=JSON.parse(text);p.settings.focus=focus;assert.throws(()=>parseReferenceSet(JSON.stringify(p)),/confidence/);
}
assert.deepEqual(parseReferenceSet(text).config,settings);
console.log('P53 confidence settings exact, old packs unchanged and invalid confidence rejected.');

// P54 per-view calibration metadata; explicit zero override disables shared
// weighting. Both source image and mask remain byte-for-byte identical.
const viewCalibrated=views.map((v,i)=>i===0?{...v,guides:{crown:5,sole:3,centre:-7},focusOverride:{top:0,bottom:0}}:v);
const viewPack=await readReferenceSet(await encodeReferenceSet(focusedSettings,viewCalibrated));
assert.deepEqual(viewPack.views[0].guides,{crown:5,sole:3,centre:-7});
assert.deepEqual(viewPack.views[0].focusOverride,{top:0,bottom:0});
assert.deepEqual(viewPack.views[0].mask.mask,bits);
assert.deepEqual(viewPack.views[0].pixels.data,pixels.data);
for(const invalid of [{guides:{crown:21,sole:0,centre:0}},{guides:{crown:0,sole:0,centre:26}},{focusOverride:{top:0,bottom:-1}}]){
 const p=JSON.parse(text);Object.assign(p.views[0],invalid);assert.throws(()=>parseReferenceSet(JSON.stringify(p)),/guides|confidence/);
}
console.log('P54 calibration and explicit zero-confidence override round-trip; original mask and pixels unchanged.');
