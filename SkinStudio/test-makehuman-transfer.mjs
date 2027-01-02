import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync,inflateSync} from 'node:zlib';
import {decodeLookup,reprojectRGBA,derivedRelief} from './makehuman-transfer.js';
import {hex} from './skin-core.js';
const root=new URL('./',import.meta.url),read=name=>readFile(new URL(name,root));
const manifest=JSON.parse(await read('makehuman-transfer.json'));
const source=Buffer.concat(await Promise.all(manifest.example.parts.map(p=>read('assets/'+p))));assert.equal(await hex(source),manifest.example.sha256);
// Independent tiny PNG filter decoder for the unmodified actual RGB8 MakeHuman
// source and prior accepted RGB8 target atlas. No Canvas or test-generated texture.
function png(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=v.getUint32(16),h=v.getUint32(20),depth=bytes[24],type=bytes[25];assert.equal(depth,8);assert([2,6].includes(type));assert.equal(bytes[28],0);
 const channels=type===2?3:4,parts=[];for(let i=8;i+12<=bytes.length;){const n=v.getUint32(i),name=bytes.subarray(i+4,i+8).toString();if(name==='IDAT')parts.push(bytes.subarray(i+8,i+8+n));i+=12+n}
 const raw=inflateSync(Buffer.concat(parts)),stride=w*channels;assert.equal(raw.length,(stride+1)*h);
 const prev=new Uint8Array(stride),row=new Uint8Array(stride),out=new Uint8ClampedArray(w*h*4);
 const paeth=(a,b,c)=>{let p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c};
 for(let y=0;y<h;y++){const filter=raw[y*(stride+1)];assert(filter<=4);for(let i=0;i<stride;i++){const a=i>=channels?row[i-channels]:0,b=prev[i],c=i>=channels?prev[i-channels]:0;row[i]=(raw[y*(stride+1)+1+i]+(filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):filter===4?paeth(a,b,c):0))&255}
  for(let x=0;x<w;x++){const i=x*channels,o=(y*w+x)*4;out[o]=row[i];out[o+1]=row[i+1];out[o+2]=row[i+2];out[o+3]=channels===4?row[i+3]:255}prev.set(row)
 }
 return {w,h,out};
}
const s=png(source);
for(const variant of ['body','head']){
 const info=manifest.variants[variant],compressed=Buffer.concat(await Promise.all(info.parts.map(p=>read('assets/'+p))));assert.equal(compressed.length,info.bytes);assert.equal(await hex(compressed),info.sha256);
 const raw=gunzipSync(compressed);assert.equal(await hex(raw),info.rawSHA256);
 const lookup=decodeLookup(raw,info.coverageTexels);assert.equal(lookup.coverage,info.stats.covered_texels);assert(info.stats.projected_distance_p95_mm<4);
 const result=reprojectRGBA(s.out,s.w,s.h,lookup),old=png(await read('assets/deep-'+variant+'-color.png')).out;
 let total=0,max=0,large=0;const hist=new Uint32Array(256);for(let i=0;i<result.length;i++){const e=Math.abs(result[i]-old[i]);total+=e;max=Math.max(max,e);large+=e>8;hist[e]++}
 const mean=total/result.length;assert(mean<.08);assert(max<=12);assert(large<20);
 console.log(variant,'canonical actual donor deep diffuse parity',mean,'mean absolute RGB(A) difference; max',max,'coverage',lookup.coverage,'p95 mm',info.stats.projected_distance_p95_mm);
 // A separately supplied scalar roughness field must follow the same source UV
 // rather than merely copy its image. Different source resolution still works.
 const n=4096,gray=new Uint8ClampedArray(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,g=Math.floor(x*255/(n-1));gray[i]=gray[i+1]=gray[i+2]=g;gray[i+3]=255}
 const mapped=reprojectRGBA(gray,n,n,lookup,true);
 for(let i=0;i<lookup.u.length;i+=101){const a=mapped[i*4],expected=lookup.u[i]*255/65535;assert(Math.abs(a-expected)<2.1);assert.equal(a,mapped[i*4+1]);assert.equal(a,mapped[i*4+2]);assert.equal(mapped[i*4+3],255)}
 assert.throws(()=>decodeLookup(raw,info.coverageTexels+1));
 assert.throws(()=>reprojectRGBA(s.out,1024,1024,lookup));
}
console.log('Actual MakeHuman sample/lookup hashes, registered source correspondence, distinct Body/Head target parity, 4K scalar sampling, malformed guards PASS.');
