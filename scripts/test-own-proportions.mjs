import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {extendModel} from '../Studio/model.js';
import {newState,applyPreset,vectorAt,serialize} from '../Studio/pose.js';
import {configureFit,validFit} from '../Studio/own-fit.js';
import {fitRenderedProportions} from '../Studio/own-proportions.js';
import {bounds,TriangleNearest} from '../Studio/own-rig.js';
import {proposeRenderedPose} from '../Studio/own-auto-fit.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra)),state=newState(s);
function evaluate(st=state){s.evaluate(st.identity,st.expression,st.rotations,st.translation)}
evaluate();
const sourceNeutral=s.jBind.slice(),initialState=serialize(state),initialSurface=s.vOut.slice();
const ratios={left_elbow:1.35,left_hand:1.28,right_elbow:.76,right_hand:.81,left_knee:.88,left_foot:1.12,right_knee:1.12,right_foot:.88};
// Independent known rest edit: add the displacement of each named bone to
// every descendant explicitly, rather than calling the candidate generator.
const offsets=new Float64Array(sourceNeutral.length);
for(const [name,ratio] of Object.entries(ratios)){
 const j=s.jointMap[name],p=s.jointParents[j],delta=vectorAt(sourceNeutral,j).sub(vectorAt(sourceNeutral,p)).multiplyScalar(ratio-1);
 for(let k=0;k<s.numControlJoints;k++){
  let a=k;while(a!==j&&a>0)a=s.jointParents[a];
  if(a===j){offsets[k*3]+=delta.x;offsets[k*3+1]+=delta.y;offsets[k*3+2]+=delta.z}
 }
}
const truth=newState(s);applyPreset(s,truth.rotations,'wave');truth.translation.set([.025,.015,-.035]);configureFit(s,offsets);evaluate(truth);assert(validFit(s));
const truthJ=s.worldT.slice(),truthV=s.vOut.slice();
// Independently tessellate each actual visible triangle into three. This
// creates a different imported topology and UVs, not a canonical/indexed fit.
// Keep triangle-centre samples to measure true held-out surface proximity.
const vertices=[],uv=[],faces=[],original=new Map();
function vertex(v){if(!original.has(v)){original.set(v,vertices.length/3);vertices.push(...truthV.subarray(v*3,v*3+3));uv.push((v%113)/113,(v%127)/127)}return original.get(v)}
for(let i=0;i<s.visibleTriangles.length;i+=3){
 const [a,b,c]=Array.from(s.visibleTriangles.subarray(i,i+3)).map(vertex),m=vertices.length/3;
 vertices.push(...[0,1,2].map(k=>(vertices[a*3+k]+vertices[b*3+k]+vertices[c*3+k])/3));uv.push(.3,.6);
 faces.push(a,b,m,b,c,m,c,a,m);
}
const source=Float32Array.from(vertices),tri=Uint32Array.from(faces),bbox=bounds(source),height=bbox.size[1];
assert(source.length/3!==s.numVertices&&source.length/3<=150000&&tri.length/3<=300000);
const map={11:'left_arm',12:'right_arm',13:'left_elbow',14:'right_elbow',15:'left_hand',16:'right_hand',23:'left_leg',24:'right_leg',25:'left_knee',26:'right_knee',27:'left_foot',28:'right_foot'};
function views(components=5){
 const center=bbox.center,half=Math.hypot(...bbox.size)*.52;
 return [0,-45,45,-70,70].slice(0,components).map((deg,view)=>{
  const a=deg*Math.PI/180,r=[Math.cos(a),-Math.sin(a)];
  return {deg,center,half,points:Array.from({length:33},(_,i)=>{
   if(!map[i])return {confidence:0,image:{x:0,y:0}};
   const [x,y,z]=truthJ.subarray(s.jointMap[map[i]]*3,s.jointMap[map[i]]*3+3);
   return {confidence:.98,image:{x:.5+(r[0]*(x-center[0])+r[1]*(z-center[2]))/(2*half)+(view===4&&i===15?.3:0),y:.5-(y-center[1])/(2*half)}}
  })}
 });
}
configureFit(s,null);evaluate();
const result=fitRenderedProportions(s,state,views(),source,tri);
console.log('Adaptive rig, actual asymmetric wave surface:', source.length/3,'vertices;',result.segments.map(x=>x.name+':'+x.ratio.toFixed(3)).join(', '),result.initial,result.baseline,result.quality);
assert.equal(result.segments.length,8);assert(result.quality.mean<result.baseline.mean*.95);assert(result.quality.coverage>=.60&&result.quality.reverse>=.55);
assert.equal(serialize(state),initialState);assert.equal(s.fitOffsets,null);assert.deepEqual(s.vOut,initialSurface);
const priorJointError=()=>Object.values(map).reduce((sum,name)=>sum+vectorAt(s.worldT,s.jointMap[name]).distanceTo(vectorAt(truthJ,s.jointMap[name])),0)/12;
const poseOnly=proposeRenderedPose(s,state,views(),source);evaluate(poseOnly.state);const poseError=priorJointError();
const samples=[];for(let i=3;i<source.length/3;i+=41)samples.push(source.subarray(i*3,i*3+3));
function heldSurface(){const tree=new TriangleNearest(s.vOut,s.visibleTriangles);return samples.reduce((a,v)=>a+tree.query(...v).distance,0)/samples.length}
const oldHeld=heldSurface();
configureFit(s,result.offsets);evaluate(result.state);assert(validFit(s));const adaptedError=priorJointError(),newHeld=heldSurface();
assert(adaptedError<poseError*.8&&newHeld<oldHeld*.75);
console.log('Actual known 12-joint mean (mm):',poseError*1000,'→',adaptedError*1000,'; independent surface samples',samples.length,oldHeld*1000,'→',newHeld*1000);

// Hand/finger cluster preserves local segment lengths despite proximal edits.
for(let j=1;j<s.numControlJoints;j++)if(!Object.keys(ratios).includes(s.jointNames[j])){
 const p=s.jointParents[j];assert(Math.abs(vectorAt(s.jBind,j).distanceTo(vectorAt(s.jBind,p))-vectorAt(sourceNeutral,j).distanceTo(vectorAt(sourceNeutral,p)))<1e-8)
}
// Refuse impossible or underdetermined data, preserve all solver/source state.
const kept=s.fitOffsets.slice(),keptWorld=s.worldT.slice();assert.throws(()=>fitRenderedProportions(s,result.state,views(1),source,tri),/Not enough/);assert.deepEqual(s.fitOffsets,kept);assert.deepEqual(s.worldT,keptWorld);
const bad=views().map(v=>({...v,points:v.points.map((p,i)=>i===13||i===14||i===25||i===26?{...p,confidence:.1}:p)}));assert.throws(()=>fitRenderedProportions(s,result.state,bad,source,tri),/Not enough/);
configureFit(s,null);evaluate();
const box=new Float32Array([-1,0,-1,1,0,-1,1,2,-1,-1,2,-1,-1,0,1,1,0,1,1,2,1,-1,2,1]),boxFaces=new Uint32Array([0,1,2,0,2,3,4,5,6,4,6,7,0,1,5,0,5,4,3,2,6,3,6,7,0,3,7,0,7,4,1,2,6,1,6,5]);
assert.throws(()=>fitRenderedProportions(s,state,views(),box,boxFaces),/Existing fit kept|too far/);assert.equal(s.fitOffsets,null);assert.deepEqual(s.vOut,initialSurface);
configureFit(s,null);evaluate();
// A separate browser fixture uses original actual mesh in the posed shape
// with per-vertex UV coordinates. PoseLab must never reorder or remesh it.
if(process.env.POSEL_PROPORTION_FIXTURE){
 // Browser fixture is lighter but still genuinely retessellated: split
 // every 16th visible triangle, retaining the rest as original triangles.
 // Reverse vertex insertion by reading the last triangle first. This never
 // uses indexed-GNM compatibility and preserves distinct original UV indices.
 const v=[],u=[],f=[],mapped=new Map();
 const copy=k=>{if(!mapped.has(k)){mapped.set(k,v.length/3);v.push(...vertices.slice(k*3,k*3+3));u.push(...uv.slice(k*2,k*2+2))}return mapped.get(k)};
 for(let i=faces.length-9;i>=0;i-=9){
  const a=copy(faces[i]),b=copy(faces[i+1]),c=copy(faces[i+4]);
  if((i/9)%16===0){const m=copy(faces[i+2]);f.push(a,b,m,b,c,m,c,a,m)}else f.push(a,b,c);
 }
 const lines=[];for(let i=0;i<v.length;i+=3)lines.push('v '+v.slice(i,i+3).join(' '));for(let i=0;i<u.length;i+=2)lines.push('vt '+u.slice(i,i+2).join(' '));for(let i=0;i<f.length;i+=3)lines.push('f '+f.slice(i,i+3).map(k=>(k+1)+'/'+(k+1)).join(' '));
 fs.writeFileSync(process.env.POSEL_PROPORTION_FIXTURE,lines.join('\n'));
}
console.log('Verified known joint/shape test passed; original mesh and UV arrays untouched, insufficient view refusal.');
