import fs from 'node:fs';import zlib from 'node:zlib';import assert from 'node:assert/strict';
import {parseGeometry} from './skin-core.js';import {skinTriangles,orientDonor,registerDonor,bakeDonor} from './donor-transfer-core.js';
const g=parseGeometry(new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL('./assets/head.bin.gz',import.meta.url)))),'head'),target=skinTriangles(g);
// Real canonical head surface, independently transformed and with deliberately
// different UVs. No MetaHuman asset fabricated or represented by this fixture.
const raw={p:Float32Array.from(target.p,(v,i)=>v*[1.12,.94,1.08][i%3]+[.032,-.1,.04][i%3]),uv:Float32Array.from(target.uv,(v,i)=>i%2?v:1-v)};
const donor=orientDonor(raw,target),pairs=[];
for(let i=0;i<donor.p.length&&pairs.length<18;i+=9*231){const source=Array.from(donor.p.subarray(i,i+3)),dst=Array.from(target.p.subarray(i,i+3));if(pairs.every(z=>Math.hypot(...z.source.map((v,k)=>v-source[k]))>.015))pairs.push({source,target:dst})}
assert(pairs.length>=8);const fit=registerDonor(donor,pairs);assert(fit.flipped===0);
const n=+(process.env.DONOR_TEST_SIZE||512),image=new Uint8ClampedArray(n*n*4),base=new Uint8ClampedArray(image.length).fill(255);
for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4;image[i]=Math.round(255*x/(n-1));image[i+1]=Math.round(255*y/(n-1));image[i+2]=75;image[i+3]=255}
const normal=new Uint8ClampedArray(image.length);for(let i=0;i<normal.length;i+=4){normal[i]=204;normal[i+1]=128;normal[i+2]=230;normal[i+3]=255}
const result=bakeDonor(fit,target,{color:image,width:n,base,baseRough:base,normal,normalWidth:n},n);
let ctNormal=0,sumNormal=0;for(let i=0;i<result.color.length;i+=4)if(result.color[i+2]===75){ctNormal++;sumNormal+=result.normal[i]}assert(sumNormal/ctNormal<58);console.log("Actual mirrored UV bake mean tangent X channel",sumNormal/ctNormal);
console.log('Canonical real head distorted/UV mirrored donor',n,result.covered,result.mapped,result.full,result.p95mm);
assert(result.mapped/result.covered>.99);assert(result.p95mm<1);assert(result.color.some((v,i)=>i%4===2&&v===75));
let sum=0,ct=0;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4;if(result.color[i+2]===75){sum+=Math.abs(result.color[i]-255*(1-(x+.5)/n));ct++}}console.log('Mirrored U recovers original atlas within',sum/ct,'levels mean incl padding');assert(sum/ct<4);
assert.throws(()=>registerDonor(donor,pairs.slice(0,3)),/8–96/);
assert.throws(()=>bakeDonor({...fit,p:Float32Array.from(fit.p,x=>x+3)},target,{color:image,width:n,base,baseRough:base},256),/fallback atlas|matched/);
