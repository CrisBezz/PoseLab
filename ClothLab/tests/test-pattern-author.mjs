import assert from 'node:assert/strict';import fs from 'node:fs';
import {createEngine,neutralGeometry} from '../engine.js';
import {garmentPattern,portablePattern,pairSeams,patternWithSettings} from '../pattern.js';
import {blankPattern,addPanel,customCopy,duplicatePanel,removePanel,editPoint,editCurve,matchSeam,setSeamLength,mirrorHalf,seamLength,relation,vertices,simpleOutline} from '../pattern-author.js';
import {computeDrape} from '../solver.js';import {garmentExports} from '../geometry.js';import {parseOwnNOM,parseOwnGLB} from '../../Studio/own-mesh.js';
const old=fetch;globalThis.fetch=(u,...a)=>String(u).startsWith('file:')?Promise.resolve(new Response(fs.readFileSync(new URL(u)))):old(u,...a);
const e=await createEngine(),base=garmentPattern(e,'tshirt-fitted'),v=vertices(base.pieces[0])[2],next=[v[0],v[1]+20],source='front|side_right',mate=relation(base,source).other,oldLength=seamLength(base,source),oldMate=seamLength(base,mate);
const off=editPoint(base,'front',2,next).pattern;assert.equal(seamLength(off,mate),oldMate);assert.equal(seamLength(off,source),oldLength+20);
const linked=editPoint(base,'front',2,next,{linked:true}),p=linked.pattern;
assert.deepEqual(vertices(p.pieces[0])[2],next);assert(seamLength(p,source)>oldLength+5);assert(Math.abs((seamLength(p,source)-oldLength)-(seamLength(p,mate)-oldMate))<.2);assert(linked.residual<.2);
for(const q of p.pieces)assert(simpleOutline(q));assert.equal(seamLength(base,source),oldLength);
const mirrored=editPoint(base,'front',2,next,{symmetry:true,linked:true});assert(Math.abs(seamLength(mirrored.pattern,'front|side_right')-seamLength(mirrored.pattern,'front|side_left'))<.001);assert(mirrored.residual<.2);
const a=base.pieces.find(p=>p.id==='sleeve_right'),b=base.pieces.find(p=>p.id==='sleeve_left'),i=1,sleeves=editPoint(base,a.id,i,[vertices(a)[i][0]+8,vertices(a)[i][1]+5],{symmetry:true}).pattern;
assert.deepEqual(vertices(sleeves.pieces.find(p=>p.id===b.id))[i],vertices(b)[i].map((x,k)=>x+[8,5][k]));
const legacy=garmentPattern(e,'tshirt'),la='front|armhole_right',lb=relation(legacy,la).other,d0=seamLength(legacy,la)-seamLength(legacy,lb),a0=vertices(legacy.pieces[0])[3];
const ease=editPoint(legacy,'front',3,[a0[0]-5,a0[1]+5],{linked:true});assert(Math.abs(seamLength(ease.pattern,la)-seamLength(ease.pattern,lb)-d0)<.2);
const equal=matchSeam(legacy,la);assert(Math.abs(seamLength(equal.pattern,la)-seamLength(equal.pattern,lb))<.2);assert.equal(seamLength(legacy,la)-seamLength(legacy,lb),d0);
const curved=editCurve(base,'front',1,{linked:true});assert.equal(curved.pattern.pieces[0].outline.segments[1].kind,'cubic');assert(curved.residual<.2);
const curve=curved.pattern.pieces[0].outline.segments[1];const pulled=editCurve(curved.pattern,'front',1,{control:'c1',next:[curve.c1[0]+8,curve.c1[1]+5],linked:true});assert(pulled.residual<.2);
const exact=setSeamLength(base,source,410,{symmetry:true,linked:true});assert(Math.abs(seamLength(exact.pattern,source)-410)<.2);assert(Math.abs(seamLength(exact.pattern,mate)-410)<.2);assert(Math.abs(seamLength(exact.pattern,'front|side_left')-410)<.2);
const mc=editCurve(base,'front',1,{symmetry:true,linked:true}),cp=mc.pattern.pieces[0].outline.segments[1].c1;
const mirroredCurve=editCurve(mc.pattern,'front',1,{symmetry:true,linked:true,control:'c1',next:[cp[0]+5,cp[1]+5]});assert(Math.abs(seamLength(mirroredCurve.pattern,'front|side_left')-seamLength(mirroredCurve.pattern,'front|side_right'))<.001);
const hp=mirrorHalf('front',[[-260,0],[0,0],[0,390],[-100,620],[-260,650]]),half=addPanel(blankPattern(),'front',hp);assert.equal(vertices(half.pieces[0]).length,8);assert(hp.some(x=>x[0]===-520&&x[1]===390));assert.throws(()=>mirrorHalf('front',[[-200,0],[0,100],[-260,600]]));
console.log('PASS exact linked seam 410mm, mirrored cubic handles, true mirrored half-panel',exact.residual);
for(const z of [p,mirrored.pattern,sleeves,ease.pattern,equal.pattern,pulled.pattern,exact.pattern,mirroredCurve.pattern,half]){e.loadPattern(JSON.stringify(z));assert.deepEqual(e.validation(),[]);}
console.log('PASS connected seam-length delta, explicit equal match, existing ease, mirrored body and sleeves, curve arclength and core validation',linked.residual,mirrored.residual);
// Genuine authored outline; no starter pattern copied. Same placement family
// as the engine's working waist initializer but custom dimensions/no pleats.
let own=blankPattern();own=addPanel(own,'skirt_front',[[-555,-380],[0,-380],[-76,235],[-479,235]]);own=duplicatePanel(own,'skirt_front','skirt_back',true);
const front=own.pieces[0],back=own.pieces[1];assert(front.outline.segments.every(s=>s.kind==='line'));assert.notDeepEqual(front.outline,garmentPattern(e,'skirt').pieces[0].outline);
const side=q=>q.seam_lines.filter(l=>l.id!=='waist'&&l.id!=='edge-1').sort((x,y)=>{const center=s=>{let i=q.outline.segments.findIndex(z=>z.id===s.segment_ids[0]);return (vertices(q)[i][0]+q.outline.segments[i].to[0])/2;};return center(x)-center(y)});
const [fl,fr]=side(front),[bl,br]=side(back);
own=pairSeams(own,front.id+'|'+fl.id,back.id+'|'+br.id,true);own=pairSeams(own,front.id+'|'+fr.id,back.id+'|'+bl.id,true);
const saved=patternWithSettings(own,{waistPins:true}),restored=portablePattern(saved);assert.equal(restored.kind,'custom');assert.equal(restored.waistPins,true);assert.deepEqual(restored.base,own);
assert.equal(removePanel(own,'skirt_back').sewing.length,0);assert.equal(portablePattern(customCopy(legacy)).kind,'custom');assert.throws(()=>addPanel(blankPattern(),'front',[[0,0],[200,200],[0,200],[200,0]]));
e.loadPattern(JSON.stringify(saved));assert.deepEqual(e.validation(),[]);
const g=await neutralGeometry(),r=computeDrape(e,{kind:'custom',base:restored.base,settings:{width:1,length:1,waistPins:true,fabric:'cotton_poplin',spacing:25,steps:140,print:'checks'},positions:g.positions,neutral:g.positions,indices:g.indices});
assert.equal(r.colliderVertices,37105);assert.equal(r.summary.pinned_particle_count,2);assert.equal(r.finish.closed.length,2);assert.equal(r.finish.skipped.length,0);assert.equal(r.diagnostic.inside,0);assert.equal(r.finish.diagnostic.inside,0);assert(r.mesh.positions.length>1000);
const m=r.finish.mesh,bake=garmentExports(m),nom=parseOwnNOM(bake.nom),glb=parseOwnGLB(bake.glb);assert.deepEqual(nom.positions,m.positions);assert.deepEqual(Array.from(nom.uvIndices),Array.from(m.uvIndices));assert.equal(glb.faceIndices.length,m.faceIndices.length);
if(process.env.CLOTHLAB_NOM_DIR){const dir=process.env.CLOTHLAB_NOM_DIR;fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/custom.nom',bake.nom);fs.writeFileSync(dir+'/custom.positions.f32',Buffer.from(m.positions.buffer));fs.writeFileSync(dir+'/custom.faces.u32',Buffer.from(m.faceIndices.buffer));fs.writeFileSync(dir+'/custom.uvs.f32',Buffer.from(m.uvs.buffer));fs.writeFileSync(dir+'/custom.uvfaces.u32',Buffer.from(m.uvIndices.buffer));}
console.log('PASS actual authored custom skirt Muslin/GNM drape',r.mesh.positions.length/3,'raw vertices',m.positions.length/3,'welded verts',m.faceIndices.length/3,'triangles',r.finish.closed.length,'seams',r.finish.diagnostic.inside,'contact samples',r.solveMs,'ms');
