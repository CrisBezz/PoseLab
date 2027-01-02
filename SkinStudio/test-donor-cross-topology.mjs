import fs from 'node:fs';import zlib from 'node:zlib';import assert from 'node:assert/strict';
import {parseGeometry} from './skin-core.js';import {bounds,skinTriangles,orientDonor,registerDonor,bakeDonor} from './donor-transfer-core.js';
const folder=process.argv[2];if(!folder)throw Error('Run tools/test_donor_cross_topology.py first.');
let d=JSON.parse(fs.readFileSync(folder+'/geometry.json')),target=skinTriangles(parseGeometry(new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL('./assets/head.bin.gz',import.meta.url)))),'head')),raw={p:Float32Array.from(d.p),uv:Float32Array.from(d.uv)},donor=orientDonor(raw,target),bs=bounds(raw.p),bt=bounds(target.p),pairs=d.pairs.map(q=>({source:q.source.map((x,k)=>(x-bs.center[k])*bt.span[1]/bs.span[1]+bt.center[k]),target:q.target}));
let fit=registerDonor(donor,pairs);assert.equal(fit.flipped,0);assert.equal(fit.valid,9174);
let n=+(process.env.DONOR_TEST_SIZE||512),base=new Uint8ClampedArray(n*n*4).fill(255),im=new Uint8ClampedArray(fs.readFileSync(folder+'/source.rgba'));
let r=bakeDonor(fit,target,{color:im,width:2048,base,baseRough:base},n);
console.log('Different actual CC0 donor',n,'occupied',r.covered,'mapped',r.mapped,'fully weighted',r.full,'p95mm',r.p95mm);
assert(r.mapped/r.covered>.90&&r.mapped<r.covered&&r.full/r.covered>.83&&r.p95mm<15);assert(r.color.some((x,i)=>i%4!==3&&x<100));assert(r.color.every((x,i)=>i%4!==3||x===255));
