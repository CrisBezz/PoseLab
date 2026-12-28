import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync,inflateSync} from 'node:zlib';
import {extendModel} from '../Studio/model.js';
import {newState,applyPreset} from '../Studio/pose.js';
import {fitCalibrated,yawSilhouette} from '../Studio/physique-fit.js';
import {extractMask,maskFeatures} from '../Studio/physique-mask.js';
import {refineLocalPhysique} from '../Studio/local-physique-fit.js';
import {installLocalShape,setLocalShape} from '../Studio/local-shape.js';
import {LOCAL_REGIONS,validateLocalRegions,localRegionFields} from '../Studio/local-refinement-regions.js';
import {setStylised} from '../Studio/shape-mode.js';
import {encodeReferenceSet,readReferenceSet,parseReferenceSet,serializeReferenceSet} from '../Studio/reference-set.js';
import {validatePhysique} from '../Studio/physique.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e));
assert.deepEqual(LOCAL_REGIONS.map(g=>g.fields.map(i=>s.raw.physique.measurements[i].label)),[
 ['Chest width','Chest depth','Chest projection'],['Waist width','Waist depth'],['Hip width','Hip depth'],['Upper arm thickness','Forearm thickness'],['Thigh thickness','Calf thickness']
]);
const all=LOCAL_REGIONS.map(g=>g.id);
assert.equal(validateLocalRegions(undefined),null);
assert.equal(validateLocalRegions(all),null);
assert.deepEqual(validateLocalRegions(['legs','chest']),['chest','legs']);
for(const invalid of [[],['face'],['hips','hips'],'chest',{},[0]])assert.throws(()=>validateLocalRegions(invalid),/Invalid local refinement regions/);
// The P52 sample contains actual GNM-derived independently rasterized images;
// use real silhouette masks, not synthesized scanline targets.
const sample=JSON.parse(fs.readFileSync('Studio/assets/physique-reference-local.json'));
function decodePNG(b64){
 const p=Buffer.from(b64,'base64'),parts=[],w=p.readUInt32BE(16),h=p.readUInt32BE(20);
 for(let q=8;q<p.length;){let n=p.readUInt32BE(q);if(p.toString('ascii',q+4,q+8)==='IDAT')parts.push(p.subarray(q+8,q+8+n));q+=12+n}
 const d=inflateSync(Buffer.concat(parts)),data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++){assert.equal(d[y*(w*4+1)],0);data.set(d.subarray(y*(w*4+1)+1,(y+1)*(w*4+1)),y*w*4)}
 return {width:w,height:h,data};
}
const images=[decodePNG(sample.front),decodePNG(sample.side)],masks=images.map(p=>extractMask(p.data,p.width,p.height));
const target=[...masks.flatMap(m=>maskFeatures(m)),sample.height/100*.7],frames=masks.map((m,i)=>({w:images[i].width,h:images[i].height,x0:m.x0,x1:m.x1,y0:m.y0,y1:m.y1,height:m.height,flip:false}));
const normal=fitCalibrated(s,target,sample.pose,null,6);
const st=newState(s);applyPreset(s,st.rotations,sample.pose);
const base=s.evaluate(normal.identity,st.expression,st.rotations,st.translation).slice();
installLocalShape(s);
const truthState=newState(s);applyPreset(s,truthState.rotations,sample.pose);setStylised(truthState.identity,true);
const truthShape=new Float32Array(16);for(const [i,v] of [[0,.58],[2,.6],[3,-.45],[5,.6],[9,.35]])truthShape[i]=v;
setLocalShape(truthState.identity,truthShape);
const truth=s.evaluate(truthState.identity,truthState.expression,truthState.rotations,truthState.translation).slice();
const rms=(a,b)=>Math.sqrt(a.reduce((z,x,i)=>z+(x-b[i])**2,0)/a.length);
function held(v){return [35,-45,125].map(a=>rms(yawSilhouette(v,s.visibleTriangles,a),yawSilhouette(truth,s.visibleTriangles,a))*100)}
const args=[s,target,sample.pose,normal,[],[],frames,masks.map(m=>m.mask),()=>{}];
let accepted=0;
for(const groups of [['chest'],['waist','hips','legs']]){
 const r=refineLocalPhysique(...args,groups);
 console.log('Scoped',groups,'normal',normal.shapeRMSAfter*100,'after',r.shapeRMSAfter*100,r.localRefinement);
 assert(r.localRefinement.applied);accepted++;
 assert.deepEqual(r.localRefinement.regions,groups);
 assert.deepEqual(r.identity,normal.identity);assert.deepEqual(r.cameraAngles,normal.cameraAngles);assert.deepEqual(r.referenceStance,normal.referenceStance);
 assert(r.shapeRMSAfter<normal.shapeRMSAfter);
 const fields=localRegionFields(groups);assert(r.localShape.some((v,i)=>fields.includes(i)&&Math.abs(v)>.02));
 assert(r.localShape.every((v,i)=>fields.includes(i)||v===0));
 const id=Float32Array.from(r.identity);setStylised(id,true);setLocalShape(id,r.localShape);
 assert(validatePhysique(s,{...st,identity:id}));
 const actual=s.evaluate(id,st.expression,st.rotations,st.translation).slice(),affected=new Set(fields.flatMap(i=>Array.from(s.localShapeFields[i].indices)));
 let frozen=0,maxDrift=0,selectedMotion=0;
 for(let i=0;i<actual.length/3;i++){
  const delta=Math.hypot(...[0,1,2].map(k=>actual[i*3+k]-base[i*3+k]));
  if(!affected.has(i)){frozen++;maxDrift=Math.max(maxDrift,delta)}else selectedMotion=Math.max(selectedMotion,delta);
 }
 assert(frozen>actual.length/6);assert.equal(maxDrift,0);assert(selectedMotion>.001);
 assert(r.localRefinement.overlapAfter.every((v,i)=>v>=.70&&v>=r.localRefinement.overlapBefore[i]-.003));
 const beforeHeld=held(base),afterHeld=held(actual);
 assert(afterHeld.reduce((a,b)=>a+b,0)<beforeHeld.reduce((a,b)=>a+b,0));
 console.log('Frozen vertices',frozen,'exact drift',maxDrift,'selected max motion mm',selectedMotion*1000,'held-out error %',beforeHeld,'→',afterHeld);
}
assert.equal(accepted,2);
const defaultResult=refineLocalPhysique(...args);
assert.deepEqual(refineLocalPhysique(...args,all),defaultResult);
const refused=refineLocalPhysique(s,target,sample.pose,normal,[],[],frames,masks.map(m=>new Uint8Array(m.mask.length)),()=>{},['chest']);
assert(!refused.localRefinement.applied&&!refused.localShape);
assert.deepEqual(refused.identity,normal.identity);
assert.deepEqual(refused.localRefinement.regions,['chest']);
const settings={pose:sample.pose,side:'right',height:sample.height,refineCamera:false,regionRefine:false,localRefine:true,localRegions:['chest','legs']};
const views=masks.map((mask,index)=>({index,mode:'auto',tolerance:38,manual:false,pixels:images[index],mask}));
const restored=await readReferenceSet(await encodeReferenceSet(settings,views));assert.deepEqual(restored.config,settings);
for(let i=0;i<views.length;i++)assert.deepEqual(restored.views[i].mask.mask,masks[i].mask);
const old={...settings};delete old.localRegions;assert.deepEqual(parseReferenceSet(serializeReferenceSet(old,views)).config,old);
for(const invalid of [[],['face'],['chest','chest'],'arms'])assert.throws(()=>serializeReferenceSet({...settings,localRegions:invalid},views),/Invalid local refinement regions/);
console.log('P55 genuine localized fit, frozen unrelated vertices, default parity, held-out evidence, full-mask refusal and portable references PASS.');
