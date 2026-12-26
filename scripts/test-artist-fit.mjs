import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {extendModel,decode} from '../Studio/model.js';import {newState} from '../Studio/pose.js';import {artistSampleTransform} from '../Studio/indexed-artist.js';import {blendArtistPositions} from '../Studio/artist-morph.js';import {fitArtistMorph,artistMorphSample} from '../Studio/artist-fit.js';import {extractMask,maskFeatures} from '../Studio/physique-mask.js';import {yawSilhouette,ROWS} from '../Studio/physique-fit.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e)),state=newState(s);
const base=s.evaluate(state.identity,state.expression,state.rotations,state.translation).slice(),target=artistSampleTransform(base),artist={base,target,triangles:s.visibleTriangles,initialStrength:1},known=.62,samples=artistMorphSample(artist,known,[0,90,47]),masks=samples.map(p=>extractMask(p.data,p.width,p.height,38,'auto')),ref=[...maskFeatures(masks[0]),...maskFeatures(masks[1]),1.2],frame=masks.slice(0,2).map((m,i)=>({w:samples[i].width,h:samples[i].height,x0:m.x0,x1:m.x1,y0:m.y0,y1:m.y1,height:m.height,flip:false}));
const result=fitArtistMorph(artist,ref,[],frame,()=>{},masks.slice(0,2).map(m=>m.mask)),fitted=blendArtistPositions(base,target,result.artistStrength),truth=blendArtistPositions(base,target,known);
const rms=(a,b)=>Math.sqrt(a.reduce((z,x,i)=>z+(x-b[i])**2,0)/a.length);
const held=maskFeatures(masks[2]),before=rms(yawSilhouette(target,s.visibleTriangles,47),held),after=rms(yawSilhouette(fitted,s.visibleTriangles,47),held);
console.log('Artist known 62%, fitted',result.artistStrength,'sampled RMS %',result.shapeRMSBefore*100,result.shapeRMSAfter*100,'held-out %',before*100,after*100,'3D vertex RMS mm',rms(fitted,truth)*Math.sqrt(3)*1000);
assert(Math.abs(result.artistStrength-known)<=.03&&result.shapeRMSAfter<.006&&after<before*.4&&rms(fitted,truth)<.003);assert.equal(result.comparison.length,2);assert(result.fullOverlapAfter.every(x=>x>.98));
console.log('Complete pixel overlap',result.fullOverlapBefore,result.fullOverlapAfter,'sampled strength',result.sampledStrength,'final',result.artistStrength);
// A pathological connected comb keeps the original 40 sampled rows but erases
// most pixels between them. Sampled row error alone cannot identify this.
const comb=masks.slice(0,2).map(m=>{const a=m.mask.slice(),rows=new Set(ROWS.map(t=>Math.max(m.y0,Math.min(m.y1,Math.floor(m.y1+1-t*m.height)))));for(let y=0;y<m.h;y++)if(!rows.has(y)&&y!==m.y0&&y!==m.y1)for(let x=0;x<m.w;x++)if(x!==Math.floor((m.x0+m.x1)/2))a[y*m.w+x]=0;return a});
const deceptive=fitArtistMorph(artist,ref,[],frame,()=>{},comb);assert(deceptive.shapeRMSAfter<.006&&deceptive.fullOverlapAfter.some(x=>x<.70));console.log('Sampled row false-positive rejected by full-mask coverage',deceptive.fullOverlapAfter);
const impossible=ref.map((x,i)=>i===ref.length-1?x:x*2.7),bad=fitArtistMorph(artist,impossible);
assert(bad.shapeRMSAfter>.025,'out-of-basis silhouette must remain unacceptable');
console.log('Bounded artist morph actual GNM known target, independent held-out view and out-of-range refusal evidence PASS');
