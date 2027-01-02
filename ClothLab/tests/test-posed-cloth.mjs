import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createEngine,createPosedEngine,neutralGeometry} from '../engine.js';
import {garmentPattern} from '../pattern.js';
import {computePosedDrape,needsPoseFit} from '../solver.js';
import {newState,applyPreset} from '../../Studio/pose.js';
import {STARTER_POSES} from '../../Studio/starter-poses.js';
import {garmentExports} from '../geometry.js';
import {parseOwnNOM} from '../../Studio/own-mesh.js';
const old=fetch;globalThis.fetch=(u,...a)=>String(u).startsWith('file:')?Promise.resolve(new Response(fs.readFileSync(new URL(u)))):old(u,...a);
const core=await createEngine(),posedEngine=await createPosedEngine(),gnm=await neutralGeometry();
const bytes=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));globalThis.window=globalThis;await import('../../Studio/vendor/gnm-body.js');
const solver=new GNMBodyDemo.GNMBodySolver(JSON.parse(bytes.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''))),state=newState(solver);
const neutral=solver.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();assert.deepEqual(neutral,gnm.positions);
assert(!needsPoseFit(neutral,neutral));assert(!needsPoseFit(Float32Array.from(neutral,(x,i)=>x+[.12,.03,-.08][i%3]),neutral));
const settings={width:1,length:1,cuff:1,waistPins:true,fabric:'cotton_poplin',spacing:25,steps:140,print:'none'};
for(const [kind,name,seams] of [['tshirt-fitted','wave',10],['tshirt-fitted','Overhead reach',10],['tshirt-fitted','Seated',10],['skirt','Seated',2]]){
 if(process.env.CLOTHLAB_POSE_TEST&&name!==process.env.CLOTHLAB_POSE_TEST)continue;
 if(name==='wave'){applyPreset(solver,state.rotations,name);state.translation.fill(0)}else{const preset=STARTER_POSES.find(p=>p.name===name);state.rotations.set(preset.rotations);state.translation.set(preset.translation)}
 const posed=solver.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();assert(needsPoseFit(posed,neutral));
 const r=computePosedDrape(core,posedEngine,{kind,base:garmentPattern(core,kind),settings,neutral,positions:posed,indices:gnm.indices});
 const m=r.finish.mesh;assert(m);assert.equal(r.finish.closed.length,seams);assert.equal(r.finish.skipped.length,0);
 assert.equal(r.colliderVertices,37105);assert.equal(r.colliderTriangles,72464);assert.equal(r.poseFit.sourceVertices,r.mesh.positions.length/3);
 assert(r.frames.length>2);assert(r.frames[0].positions.some((x,i)=>Math.abs(x-r.frames.at(-1).positions[i])>.002),'actual posed physical settling occurred');
 assert(r.summary.stitch_gap_max_mm<6);assert(r.finish.diagnostic.inside<=3&&r.finish.diagnostic.deepestMm<6,'posed fit deep-body samples must remain bounded');
 assert.equal(r.finish.pins.length,kind==='skirt'?2:0);
 const bytes=garmentExports(m).nom,n=parseOwnNOM(bytes);assert.deepEqual(n.positions,m.positions);assert.deepEqual(Array.from(n.faceIndices),Array.from(m.faceIndices));assert.deepEqual(Array.from(n.uvIndices),Array.from(m.uvIndices));
 if(process.env.CLOTHLAB_NOM_DIR){const dir=process.env.CLOTHLAB_NOM_DIR;fs.mkdirSync(dir,{recursive:true});const file=dir+'/posed-'+kind+'-'+name.replaceAll(' ','_');fs.writeFileSync(file+'.nom',bytes);for(const [suffix,arr] of [['positions.f32',m.positions],['faces.u32',m.faceIndices],['uvs.f32',m.uvs],['uvfaces.u32',m.uvIndices]])fs.writeFileSync(file+'.'+suffix,Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength));}
 console.log('Actual GNM',name,kind,'seams',r.finish.closed.length,'raw gap mm',r.summary.stitch_gap_max_mm,'finished samples',r.finish.diagnostic.inside,'max depth mm',r.finish.diagnostic.deepestMm,'elapsed ms',r.solveMs);
}
console.log('PASS pose-aware source sewing, exact collider and particle/UV topology, real second Muslin solve, native export');
