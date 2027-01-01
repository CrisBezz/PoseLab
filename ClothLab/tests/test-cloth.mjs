import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createEngine,neutralGeometry} from '../engine.js';
import {garmentPattern,patternWithSettings,movePoint,pairSeams,portablePattern} from '../pattern.js';
import {computeDrape} from '../solver.js';
import {checkedBody,garmentExports,validateResult} from '../geometry.js';
import {parseOwnOBJ,parseOwnGLB,parseOwnNOM} from '../../Studio/own-mesh.js';
import {MODEL_SHA} from '../../Studio/model.js';
import {newState,applyPreset} from '../../Studio/pose.js';
const realFetch=fetch;globalThis.fetch=(u,...args)=>String(u).startsWith('file:')?Promise.resolve(new Response(fs.readFileSync(new URL(u)))):realFetch(u,...args);
const core=await createEngine(),gnm=await neutralGeometry();
const baseBytes=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));
assert.equal(createHash('sha256').update(baseBytes).digest('hex'),MODEL_SHA);
globalThis.window=globalThis;await import('../../Studio/vendor/gnm-body.js');
const raw=JSON.parse(baseBytes.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const solver=new GNMBodyDemo.GNMBodySolver(raw),state=newState(solver);
const neutral=solver.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
assert.deepEqual(neutral,gnm.positions);assert.deepEqual(gnm.indices,solver.visibleTriangles);
const check=checkedBody(neutral,gnm.indices);assert(check.span[1]>1.70&&check.span[1]<1.71);
const defaults={width:1,length:1,waistPins:true,fabric:'cotton_poplin',spacing:25,steps:140};
const opts={neutral,positions:neutral,indices:gnm.indices};
const results={};
for(const kind of ['tshirt','skirt']){
  const base=garmentPattern(core,kind),r=computeDrape(core,{kind,base,settings:defaults,...opts});results[kind]=r;
  assert.equal(r.colliderVertices,37105);assert.equal(r.colliderTriangles,72464);
  assert(r.summary.stitch_constraint_count>25);assert(r.summary.stitch_gap_max_mm<2);
  assert.equal(r.diagnostic.inside,0,'Fine starter should be clear at checked vertex/centroid samples');
  assert.equal(r.summary.pinned_particle_count,kind==='skirt'?2:0);
  assert.deepEqual(r.frames.at(-1).positions,r.mesh.positions);
  const {mesh}=r;for(const uv of mesh.uvs)assert(uv>0&&uv<1);
  for(let i=0;i<mesh.charts.length;i++)for(let j=i+1;j<mesh.charts.length;j++)assert(mesh.charts[i].x+mesh.charts[i].w < mesh.charts[j].x);
  const b=garmentExports(mesh);
  if(process.env.CLOTHLAB_NOM_DIR){fs.mkdirSync(process.env.CLOTHLAB_NOM_DIR,{recursive:true});fs.writeFileSync(process.env.CLOTHLAB_NOM_DIR+'/'+kind+'.nom',b.nom);fs.writeFileSync(process.env.CLOTHLAB_NOM_DIR+'/'+kind+'.positions.f32',Buffer.from(mesh.positions.buffer));fs.writeFileSync(process.env.CLOTHLAB_NOM_DIR+'/'+kind+'.faces.u32',Buffer.from(mesh.faceIndices.buffer));fs.writeFileSync(process.env.CLOTHLAB_NOM_DIR+'/'+kind+'.uvs.f32',Buffer.from(mesh.uvs.buffer));}

  const obj=parseOwnOBJ(new TextDecoder().decode(b.obj)),nom=parseOwnNOM(b.nom),glb=parseOwnGLB(b.glb);
  for(const m of [obj,nom]){
   assert.deepEqual(m.positions,mesh.positions);assert.deepEqual(Array.from(m.faceIndices),Array.from(mesh.faceIndices));assert.equal(m.uvs.length,mesh.uvs.length);assert(m.uvs.every((x,i)=>Math.abs(x-mesh.uvs[i])<1e-7));assert(m.completeUV);
  }
  assert.equal(glb.faceIndices.length,mesh.faceIndices.length);assert(glb.completeUV);
  const key=(p,u,i)=>[...p.slice(i*3,i*3+3),...u.slice(i*2,i*2+2)].map(x=>Math.round(x*1e6)).join(',');
  const source=new Set(Array.from({length:mesh.positions.length/3},(_,i)=>key(mesh.positions,mesh.uvs,i)));
  assert(Array.from({length:glb.positions.length/3},(_,i)=>key(glb.positions,glb.uvs,i)).every(x=>source.has(x)), 'GLB position/UV correspondence');
  const reopened=portablePattern(patternWithSettings(base,defaults));assert.equal(reopened.kind,kind);assert.equal(reopened.waistPins,kind==='skirt');
  console.log(kind,'actual GNM',mesh.positions.length/3,'vertices',mesh.faceIndices.length/3,'triangles','seam',r.summary.stitch_gap_max_mm,'samples',r.diagnostic.total,'penetration',r.diagnostic.deepestMm,'solve ms',Math.round(r.solveMs), 'NOM bytes',b.nom.length);
}
const shirt=garmentPattern(core,'tshirt'),edited=movePoint(shirt,'front',0,[shirt.pieces[0].outline.start[0]-5,shirt.pieces[0].outline.start[1]]);
assert.notDeepEqual(edited,shirt);assert.deepEqual(edited.pieces[0].outline.start,edited.pieces[0].outline.segments.at(-1).to);
const missing=structuredClone(shirt),old=missing.sewing.shift();
const restored=pairSeams(missing,old.a.piece+'|'+old.a.seam,old.b.piece+'|'+old.b.seam,old.reverse_b);
assert.equal(restored.sewing.length,shirt.sewing.length);
assert.throws(()=>pairSeams(shirt,old.a.piece+'|'+old.a.seam,old.b.piece+'|'+old.b.seam));
assert.throws(()=>portablePattern({}));
assert.throws(()=>checkedBody(new Float32Array(neutral.length),gnm.indices));
assert.throws(()=>validateResult({ok:true,positions:[NaN]}));
applyPreset(solver,state.rotations,'wave');state.rotations=Float32Array.from(state.rotations,x=>x*.18);state.identity[10]=.6;state.translation.set([.08,.03,-.05]);
const posed=solver.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();
assert(posed.some((x,i)=>Math.abs(x-neutral[i])>.12));
const pr=computeDrape(core,{kind:'tshirt',base:shirt,settings:{...defaults,spacing:35,steps:80},neutral,positions:posed,indices:gnm.indices});
assert.equal(pr.colliderVertices,37105);assert.equal(pr.colliderTriangles,72464);assert(pr.mesh.positions.every(Number.isFinite));assert(pr.offset.some(x=>Math.abs(x)>.01));
assert(pr.mesh.positions.some((x,i)=>Math.abs(x-(results.tshirt.mesh.positions[i]||0))>.05));
console.log('Actual morphed, FK-posed and translated GNM','offset',pr.offset,'samples',pr.diagnostic.total,'intrusions',pr.diagnostic.inside,'gap',pr.summary.stitch_gap_max_mm);
console.log('PASS exact neutral verified model, calibrated starter solves, actual posed collider, independent OBJ/GLB/NOM reopen, seam and point edits, portable pattern, bounds guards');
