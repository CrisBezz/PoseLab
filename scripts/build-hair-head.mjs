import fs from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {decode,MODEL_SHA} from '../Studio/model.js';
import {headMap} from '../Studio/head-transfer.js';
const data=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));
if(createHash('sha256').update(data).digest('hex')!==MODEL_SHA)throw Error('Incorrect GNM model');
const raw=JSON.parse(data.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const v=decode(raw.templateVertices,Float32Array),top=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),q=decode(top.quads,Uint16Array);
const map=new Int32Array(37105).fill(-1);for(let i=0;i<headMap.length;i++)map[headMap[i]]=i;
const positions=Float32Array.from({length:headMap.length*3},(_,i)=>v[headMap[Math.floor(i/3)]*3+i%3]);
const quads=[];for(let i=0;i<q.length;i+=4){const p=Array.from(q.subarray(i,i+4),x=>map[x]);if(p.every(x=>x>=0))quads.push(...p)}
if(quads.length!==17662*4)throw Error('Unexpected head topology');
const out=Buffer.concat([Buffer.from(positions.buffer),Buffer.from(Uint16Array.from(quads).buffer)]);
const compressed=gzipSync(out,{level:9});
const sha=createHash('sha256').update(out).digest('hex');
console.log('head',positions.length/3,quads.length/4,'bytes',compressed.length,'sha',sha);
for(let k=0;k<3;k++){let lo=Infinity,hi=-Infinity;for(let i=k;i<positions.length;i+=3){lo=Math.min(lo,positions[i]);hi=Math.max(hi,positions[i])}console.log(k,lo,hi)}
if(process.argv.includes('--check')){if(!gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')).equals(out))throw Error('Default head asset mismatch')}else fs.writeFileSync('HairLab/gnm-head.bin.gz',compressed);
