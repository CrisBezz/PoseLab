import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createEngine,neutralGeometry} from '../engine.js';
import {garmentPattern,portablePattern,patternWithSettings} from '../pattern.js';
import {computeDrape} from '../solver.js';
import {garmentExports} from '../geometry.js';
import {parseOwnNOM,parseOwnGLB} from '../../Studio/own-mesh.js';
const realFetch=fetch;globalThis.fetch=(u,...args)=>String(u).startsWith('file:')?Promise.resolve(new Response(fs.readFileSync(new URL(u)))):realFetch(u,...args);
const core=await createEngine(),g=await neutralGeometry();
const settings={width:1,length:1,waistPins:true,fabric:'cotton_poplin',spacing:25,steps:140,print:'none',settle:'standard'};
for(const [kind,seams] of [['long-sleeve',10],['tunic',4],['flared-skirt',2]]){
 const base=garmentPattern(core,kind),p=patternWithSettings(base,settings);
 assert.equal(portablePattern(p).kind,kind);
 const r=computeDrape(core,{kind,base,settings,positions:g.positions,indices:g.indices,neutral:g.positions});
 assert(r.summary.stitch_constraint_count>40);assert(r.summary.stitch_gap_max_mm<3);
 assert.equal(r.diagnostic.inside,0);assert.equal(r.finish.closed.length,seams);assert.equal(r.finish.skipped.length,0);assert.equal(r.finish.diagnostic.inside,0);
 assert.equal(r.finish.mesh.uvIndices.length,r.finish.mesh.faceIndices.length);
 const m=r.finish.mesh, exports=garmentExports(m),nom=parseOwnNOM(exports.nom),glb=parseOwnGLB(exports.glb);
 assert.deepEqual(nom.positions,m.positions);assert.deepEqual(Array.from(nom.uvIndices),Array.from(m.uvIndices));assert.equal(glb.faceIndices.length,m.faceIndices.length);assert(glb.completeUV);
 console.log(kind,'verified sewn seam count',seams,'gap',r.summary.stitch_gap_max_mm,'clearance',r.finish.diagnostic.inside,'/',r.finish.diagnostic.total);
}
const kind='long-sleeve',base=garmentPattern(core,kind),r=computeDrape(core,{kind,base,settings:{...settings,settle:'contact'},positions:g.positions,indices:g.indices,neutral:g.positions});
assert.equal(r.substeps,2);assert.equal(r.iterations,18);assert.equal(r.finish.closed.length,10);assert.equal(r.finish.diagnostic.inside,0);
console.log('Fine contact',r.summary.stitch_gap_max_mm,r.finish.diagnostic.inside,r.solveMs);
