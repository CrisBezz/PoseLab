import {orientWelded} from '../seam-fairing.js';
import {localGrab} from '../grab.js';
import {bodyTree,penetrationReport} from '../diagnostics.js';
import {finishSeams} from '../finish.js';
import {materialExport,checkPNG} from '../materials.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createEngine,neutralGeometry} from '../engine.js';
import {garmentPattern,patternWithSettings,movePoint,pairSeams,portablePattern,sleeveCuffMm,FITTED_NAME} from '../pattern.js';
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
const defaults={width:1,length:1,waistPins:true,fabric:'cotton_poplin',spacing:25,steps:140,print:'checks'};
const opts={neutral,positions:neutral,indices:gnm.indices};
const results={};
for(const kind of ['tshirt','skirt','vest','tshirt-fitted']){
  const base=garmentPattern(core,kind),r=computeDrape(core,{kind,base,settings:defaults,...opts});results[kind]=r;
  assert.equal(r.colliderVertices,37105);assert.equal(r.colliderTriangles,72464);
  assert(r.summary.stitch_constraint_count>25);assert(r.summary.stitch_gap_max_mm<(kind==='tshirt-fitted'?3:2));
  assert.equal(r.diagnostic.inside,0,'Fine starter should be clear at checked vertex/centroid samples');
  assert.equal(r.summary.pinned_particle_count,kind==='skirt'?2:0);assert.equal(r.finish.pins.length,kind==='skirt'?2:0);
  assert.deepEqual(r.frames.at(-1).positions,r.mesh.positions);
  assert(r.finish.mesh&&r.finish.closed.length>=2);assert(r.finish.merged>0);assert.equal(r.finish.diagnostic.inside,0);assert.equal(r.finish.mesh.uvIndices.length,r.finish.mesh.faceIndices.length);assert.equal(r.finish.mesh.uvs.length/2>r.finish.mesh.positions.length/3,true);assert(r.finish.mesh.faceOffsets.length>=r.mesh.faceOffsets.length);
  assert.deepEqual(checkPNG(r.material),[1024,1024]);
  const fin=r.finish.mesh,fb=garmentExports(fin),tn=materialExport(fb.nom,'nom',{color:r.material}),tg=materialExport(fb.glb,'glb',{color:r.material});
  const nd=new DataView(tn.buffer),ja=Number(nd.getBigUint64(24,true)),jl=Number(nd.getBigUint64(32,true)),ba=Number(nd.getBigUint64(40,true)),nj=JSON.parse(new TextDecoder().decode(tn.slice(ja,ja+jl)));assert.equal(nj.materials[0].textures.color.index,0);assert.deepEqual(tn.slice(ba+nj.images[0].offset,ba+nj.images[0].offset+nj.images[0].length),r.material);
  const n=parseOwnNOM(tn);assert.deepEqual(n.positions,fin.positions);assert.deepEqual(Array.from(n.uvIndices),Array.from(fin.uvIndices));assert.equal(parseOwnGLB(tg).faceIndices.length,fin.faceIndices.length);
  if(process.env.CLOTHLAB_NOM_DIR){fs.mkdirSync(process.env.CLOTHLAB_NOM_DIR,{recursive:true});const dir=process.env.CLOTHLAB_NOM_DIR+'/'+kind+'-finish';fs.writeFileSync(dir+'.nom',tn);fs.writeFileSync(dir+'.positions.f32',Buffer.from(fin.positions.buffer));fs.writeFileSync(dir+'.faces.u32',Buffer.from(fin.faceIndices.buffer));fs.writeFileSync(dir+'.uvs.f32',Buffer.from(fin.uvs.buffer));fs.writeFileSync(dir+'.uvfaces.u32',Buffer.from(fin.uvIndices.buffer));fs.writeFileSync(dir+'.png',r.material);}
  console.log(kind,'finish',r.finish.closed.length,'closed',r.finish.skipped.length,'open',r.finish.merged,'merged',fin.positions.length/3,'verts; textured NOM',tn.length);
  const {mesh}=r;for(const uv of mesh.uvs)assert(uv>0&&uv<1);
  for(let i=0;i<mesh.charts.length;i++)for(let j=i+1;j<mesh.charts.length;j++)assert(mesh.charts[i].x+mesh.charts[i].w < mesh.charts[j].x);
  const b=garmentExports(mesh);
  if(process.env.CLOTHLAB_NOM_DIR){fs.mkdirSync(process.env.CLOTHLAB_NOM_DIR,{recursive:true});fs.writeFileSync(process.env.CLOTHLAB_NOM_DIR+'/'+kind+'.nom',b.nom);fs.writeFileSync(process.env.CLOTHLAB_NOM_DIR+'/'+kind+'.positions.f32',Buffer.from(mesh.positions.buffer));fs.writeFileSync(process.env.CLOTHLAB_NOM_DIR+'/'+kind+'.faces.u32',Buffer.from(mesh.faceIndices.buffer));fs.writeFileSync(process.env.CLOTHLAB_NOM_DIR+'/'+kind+'.uvs.f32',Buffer.from(mesh.uvs.buffer));}

  const obj=parseOwnOBJ(new TextDecoder().decode(b.obj)),nom=parseOwnNOM(b.nom),glb=parseOwnGLB(b.glb);
  for(const m of [obj,nom]){
   assert.deepEqual(m.positions,mesh.positions);assert.deepEqual(Array.from(m.faceIndices),Array.from(mesh.faceIndices));assert.equal(m.uvs.length,mesh.uvs.length);assert(m.uvs.every((x,i)=>Math.abs(x-mesh.uvs[i])<1e-7));assert(m.completeUV);
  }
  assert.equal(glb.faceIndices.length,mesh.faceIndices.length);assert(glb.completeUV);
  const byPosition=new Map();for(let i=0;i<mesh.positions.length/3;i++){const key=Array.from(mesh.positions.slice(i*3,i*3+3)).join(',');if(!byPosition.has(key))byPosition.set(key,[]);byPosition.get(key).push(i)}
  for(let i=0;i<glb.positions.length/3;i++){const key=Array.from(glb.positions.slice(i*3,i*3+3)).join(',');assert(byPosition.get(key)?.some(j=>Math.abs(glb.uvs[i*2]-mesh.uvs[j*2])<1e-7&&Math.abs(glb.uvs[i*2+1]-mesh.uvs[j*2+1])<1e-7),'GLB position/UV correspondence');}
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

// A two vs three boundary sample seam proves real edge subdivision and UV
// corner retention, independent of the equal-count default skirt seams.
{
 const positions=Float32Array.of(0,0,0,.02,0,0,0,.02,0,0,0,.001,.01,0,.001,.02,0,.001,.02,-.02,.001),faces=Uint32Array.of(0,1,2,3,6,4,4,6,5);
 const mesh={positions,uvs:Float32Array.from({length:14},(_,i)=>i/16),faceIndices:faces,uvIndices:faces,faceGroups:Uint16Array.of(0,1,1),faceOffsets:Uint32Array.of(0,3,6,9)};
 const raw={pattern_positions_mm:[[0,0],[20,0],[0,20],[0,0],[10,0],[20,0],[20,-20]],seam_lines:[{piece:'a',seam:'edge',particles:[0,1]},{piece:'b',seam:'edge',particles:[3,4,5]}],sewing:[{id:'seam',piece_a:'a',seam_a:'edge',piece_b:'b',seam_b:'edge',reverse_b:false}]};
 const r=finishSeams(mesh,raw);assert.equal(r.added,1);assert.equal(r.merged,3);assert.equal(r.mesh.positions.length,15);assert.equal(r.mesh.faceIndices.length,12);assert.equal(r.mesh.uvIndices.length,12);assert.equal(r.mesh.uvs.length,16);assert.equal(mesh.positions.length,21);
 assert.equal(finishSeams(mesh,raw,{maxGapMm:.1}).closed.length,0);
 console.log('PASS unequal seam subdivision, welded geometry, independent corner UV, gap refusal');
}

// Real welded shirt, all 10 known sewing relations, not just the former six.
{
 const r=results.tshirt,m=r.finish.mesh;assert.equal(r.finish.closed.length,10);assert.equal(r.finish.winding.flipped,333);assert.equal(r.finish.winding.wrongEdges,32);assert(r.finish.fairing.valid);assert.equal(r.finish.fairing.crossingsBefore,161);assert.equal(r.finish.fairing.crossingsAfter,0);assert(r.finish.fairing.after.mean<15&&r.finish.fairing.after.over135===0);assert.equal(r.finish.fairing.newInward,0);assert(r.finish.fairing.denseCount>15000);assert(r.finish.fairing.maxMoveMm<36);assert(r.finish.fairing.minArea>1&&r.finish.fairing.stretchMin>=.15&&r.finish.fairing.stretchMax<=3);assert.equal(r.finish.refined.length,4);assert(r.finish.maxMoveMm<9);assert(r.finish.added>0&&r.finish.added<76);assert.equal(r.finish.diagnostic.inside,0);
 assert.equal(m.faceIndices.length/3,r.mesh.faceIndices.length/3+r.finish.added);assert.equal(m.uvs.length/2,r.mesh.uvs.length/2+r.finish.added);assert.equal(m.positions.length/3,r.mesh.positions.length/3+r.finish.added-r.finish.merged);
 assert.deepEqual(m.uvs.slice(0,r.mesh.uvs.length),r.mesh.uvs);
 const dirs=new Map(),edges=new Map(),tri=(a,b,c)=>{const u=[0,1,2].map(k=>m.positions[b*3+k]-m.positions[a*3+k]),v=[0,1,2].map(k=>m.positions[c*3+k]-m.positions[a*3+k]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2};
 for(let i=0;i<m.faceIndices.length;i+=3){const a=Array.from(m.faceIndices.slice(i,i+3));assert.equal(new Set(a).size,3);assert(tri(...a)>1e-6);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+'|'+Math.max(u,v);edges.set(k,(edges.get(k)||0)+1);assert(edges.get(k)<=2);const d=u<v?1:-1;if(dirs.has(k))assert.equal(dirs.get(k),-d);else dirs.set(k,d);}}
 // The only uncapped boundary loops should now be neck, two cuffs and hem.
 const boundary=new Map();for(const [key,count] of edges)if(count===1){const [a,b]=key.split('|').map(Number);if(!boundary.has(a))boundary.set(a,[]);if(!boundary.has(b))boundary.set(b,[]);boundary.get(a).push(b);boundary.get(b).push(a);}
 assert([...boundary.values()].every(x=>x.length===2));let loops=0;const seen=new Set();for(const a of boundary.keys())if(!seen.has(a)){loops++;const pending=[a];while(pending.length){const v=pending.pop();if(seen.has(v))continue;seen.add(v);pending.push(...boundary.get(v));}}
 assert.equal(loops,4);console.log('Actual neutral shirt remaining boundary loops:',loops,'(neck, cuffs and hem)');
 const tree=bodyTree(neutral,gnm.indices),v=Array.from({length:m.positions.length/3},(_,i)=>i).sort((a,b)=>Math.hypot(m.positions[a*3],m.positions[a*3+1]-.91,m.positions[a*3+2]-.15)-Math.hypot(m.positions[b*3],m.positions[b*3+1]-.91,m.positions[b*3+2]-.15))[0];
 const grab=localGrab(m,tree,v,{radius:.18}),before=m.positions.slice(),target=grab.origin.map((x,k)=>x+[.045,.035,.035][k]);
 for(let i=0;i<12;i++)grab.step(target);assert(Math.hypot(...target.map((x,k)=>x-grab.positions[v*3+k]))<.002);
 for(let i=0;i<10;i++)grab.step();const dense=grab.finalize();assert(dense.samples>500);assert(grab.positions.some((x,i)=>Math.abs(x-before[i])>.003));assert.deepEqual(m.positions,before);
 for(let i=0;i<before.length/3;i++)if(!grab.active.includes(i))assert.deepEqual(grab.positions.slice(i*3,i*3+3),before.slice(i*3,i*3+3));
 const edited={...m,positions:grab.positions.slice()},d=penetrationReport(neutral,gnm.indices,edited.positions,edited.faceIndices,{tree});assert.equal(d.inside,0);
 const grabNom=garmentExports(edited).nom,baked=parseOwnNOM(grabNom);assert.deepEqual(baked.positions,edited.positions);assert.deepEqual(Array.from(baked.faceIndices),Array.from(m.faceIndices));assert.deepEqual(Array.from(baked.uvIndices),Array.from(m.uvIndices));assert(baked.uvs.every((x,i)=>Math.abs(x-m.uvs[i])<1e-7));
 if(process.env.CLOTHLAB_NOM_DIR){const dir=process.env.CLOTHLAB_NOM_DIR+'/tshirt-grab';fs.writeFileSync(dir+'.nom',grabNom);fs.writeFileSync(dir+'.positions.f32',Buffer.from(edited.positions.buffer));fs.writeFileSync(dir+'.faces.u32',Buffer.from(edited.faceIndices.buffer));fs.writeFileSync(dir+'.uvs.f32',Buffer.from(edited.uvs.buffer));fs.writeFileSync(dir+'.uvfaces.u32',Buffer.from(edited.uvIndices.buffer));}
 assert.throws(()=>localGrab(m,tree,v,{pins:[v]}));console.log('PASS C5 refinements and C6 local grab/release, exact native topology + UV, real sampled collision',grab.stats(),'closed seams',r.finish.closed.length,'max movement',r.finish.maxMoveMm);
}

// Two triangles sharing same-directed edge, independent UV indexes; the
// orientation repair must reverse POSITION and UV corners together.
{const mesh={positions:Float32Array.of(0,0,0,1,0,0,0,1,0,0,-1,0),faceIndices:Uint32Array.of(0,1,2,0,1,3),uvIndices:Uint32Array.of(0,1,2,3,4,5),uvs:Float32Array.of(0,0,.5,0,0,.5,.5,.5,1,.5,1,1),faceGroups:Uint16Array.of(0,1)};
 const r=orientWelded(mesh);assert.equal(r.flipped,1);assert.equal(r.wrongEdges,1);assert.deepEqual(Array.from(r.mesh.faceIndices),[0,1,2,0,3,1]);assert.deepEqual(Array.from(r.mesh.uvIndices),[0,1,2,3,5,4]);assert.deepEqual(r.mesh.positions,mesh.positions);assert.deepEqual(r.mesh.uvs,mesh.uvs);}

// C8 fitted default: compare actual calibrated Muslin drape and welded end
// against the retained legacy on the exact same neutral GNM and fabric.
{
 const base=garmentPattern(core,'tshirt-fitted'),legacyBase=garmentPattern(core,'tshirt');
 assert.equal(base.name,FITTED_NAME);assert.equal(sleeveCuffMm(base),320);assert(Math.abs(sleeveCuffMm(legacyBase)-518.4)<1e-7);
 const wider=patternWithSettings(base,{cuff:1.05});assert(Math.abs(sleeveCuffMm(wider)-336)<1e-7);assert.deepEqual(wider.pieces[2].outline.segments.slice(2,4),base.pieces[2].outline.segments.slice(2,4));assert.equal(portablePattern(wider).kind,'tshirt-fitted');
 const legacy=results.tshirt,fit=results['tshirt-fitted'],m=fit.finish.mesh;
 assert.equal(fit.mesh.positions.length/3,1397);assert.equal(fit.diagnostic.inside,0);assert.equal(fit.finish.closed.length,10);assert.equal(fit.finish.diagnostic.inside,0);assert(fit.finish.fairing.valid);assert.equal(fit.finish.fairing.crossingsAfter,0);assert(fit.finish.fairing.stretchMin>.4&&fit.finish.fairing.stretchMax<1.6);assert.equal(fit.placement.poseBlend.t,.45);
 // Measure the actual solved cuff ring rather than its input pattern width.
 function cuffs(r){const result=[];for(let j=2;j<=3;j++){const c=r.mesh.charts[j],idx=Array.from({length:c.b-c.a},(_,i)=>i+c.a),minV=Math.min(...idx.map(i=>r.mesh.uvs[i*2+1])),cuff=idx.filter(i=>r.mesh.uvs[i*2+1]<minV+1e-6);
 const side=r.mesh.groups[j].includes('left')?-1:1,center=x=>{let q=[0,0,0],n=0;for(let i=0;i<neutral.length;i+=3)if(Math.abs(neutral[i]*side-x)<.01&&neutral[i+1]>.9){for(let k=0;k<3;k++)q[k]+=neutral[i+k];n++;}return q.map(v=>v/n);},origin=center(.24),axis0=center(.4).map((v,k)=>v-origin[k]),len=Math.hypot(...axis0),axis=axis0.map(v=>v/len),pos=cuff.map(i=>Array.from(r.mesh.positions.slice(i*3,i*3+3),(x,k)=>x-origin[k])),along=pos.map(p=>p.reduce((s,v,k)=>s+v*axis[k],0));result.push({maxRad:Math.max(...pos.map((p,i)=>Math.hypot(...p.map((v,k)=>v-along[i]*axis[k]))))*1000,spread:(Math.max(...along)-Math.min(...along))*1000});}
 return result}
 const before=cuffs(legacy),after=cuffs(fit);for(let i=0;i<2;i++){assert(after[i].maxRad<before[i].maxRad*.7);assert(after[i].spread<before[i].spread*.75);}
 assert.equal(m.faceIndices.length/3,fit.mesh.faceIndices.length/3+fit.finish.added);
 const edgeUse=new Map();for(let i=0;i<m.faceIndices.length;i+=3){const f=Array.from(m.faceIndices.slice(i,i+3));assert.equal(new Set(f).size,3);for(let j=0;j<3;j++){const u=f[j],v=f[(j+1)%3],k=Math.min(u,v)+'|'+Math.max(u,v),d=u<v?1:-1;const e=edgeUse.get(k)||[];assert(e.length<2);if(e.length)assert.equal(e[0],-d);e.push(d);edgeUse.set(k,e)}}
 const boundaries=new Map();for(const [k,e] of edgeUse)if(e.length===1){const [u,v]=k.split('|').map(Number);for(const [a,b] of [[u,v],[v,u]]){const n=boundaries.get(a)||[];n.push(b);boundaries.set(a,n);}}
 assert([...boundaries.values()].every(x=>x.length===2));const seen=new Set();let loops=0;for(const v of boundaries.keys())if(!seen.has(v)){loops++;const pending=[v];while(pending.length){const u=pending.pop();if(seen.has(u))continue;seen.add(u);pending.push(...boundaries.get(u));}}assert.equal(loops,4);
 const extra=computeDrape(core,{kind:'tshirt-fitted',base,settings:{...defaults,cuff:1.05,print:'none'},...opts});assert.equal(extra.finish.closed.length,10);assert.equal(extra.finish.diagnostic.inside,0);assert.equal(extra.finish.fairing.crossingsAfter,0);assert(extra.finish.refined.some(x=>x.id==='sleeve-right-underarm'));
 console.log('PASS fitted closed oriented topology, four intended boundary loops, resized cuff seam guard');
 const tree=bodyTree(neutral,gnm.indices),v=Array.from({length:m.positions.length/3},(_,i)=>i).sort((a,b)=>Math.hypot(m.positions[a*3],m.positions[a*3+1]-.91,m.positions[a*3+2]-.15)-Math.hypot(m.positions[b*3],m.positions[b*3+1]-.91,m.positions[b*3+2]-.15))[0],grab=localGrab(m,tree,v,{radius:.15});const target=grab.origin.map((x,k)=>x+[.025,.025,.025][k]);
 for(let i=0;i<10;i++)grab.step(target);for(let i=0;i<10;i++)grab.step();grab.finalize();assert(grab.positions.some((x,i)=>Math.abs(x-m.positions[i])>.001));
 const edited={...m,positions:grab.positions.slice()},bake=garmentExports(edited).nom,reopened=parseOwnNOM(bake);assert.deepEqual(reopened.positions,edited.positions);assert.deepEqual(Array.from(reopened.faceIndices),Array.from(m.faceIndices));assert.deepEqual(Array.from(reopened.uvIndices),Array.from(m.uvIndices));
 if(process.env.CLOTHLAB_NOM_DIR){const dir=process.env.CLOTHLAB_NOM_DIR+'/tshirt-fitted-grab';fs.writeFileSync(dir+'.nom',bake);fs.writeFileSync(dir+'.positions.f32',Buffer.from(edited.positions.buffer));fs.writeFileSync(dir+'.faces.u32',Buffer.from(edited.faceIndices.buffer));fs.writeFileSync(dir+'.uvs.f32',Buffer.from(edited.uvs.buffer));fs.writeFileSync(dir+'.uvfaces.u32',Buffer.from(edited.uvIndices.buffer));}
 console.log('PASS C8 fitted raw cuff vs legacy actual mm',before,after,'fair local crossings',fit.finish.fairing.crossingsBefore,fit.finish.fairing.crossingsAfter,'welded',m.positions.length/3,m.faceIndices.length/3,'grab',grab.stats());
}
