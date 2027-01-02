import assert from 'node:assert/strict';import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import {newState,applyPreset} from '../../Studio/pose.js';
import {neutralGeometry} from '../engine.js';
import {importedGarment,placedGarment,triangulatedView,garmentClearance,fitImportedGarment} from '../imported-garment.js';
import {garmentExports} from '../geometry.js';
import {parseOwnOBJ,parseOwnNOM,parseOwnGLB} from '../../Studio/own-mesh.js';
import {localGrab} from '../grab.js';import {bodyTree} from '../diagnostics.js';
const old=fetch;globalThis.fetch=(u,...a)=>String(u).startsWith('file:')?Promise.resolve(new Response(fs.readFileSync(new URL(u)))):old(u,...a);
const g=await neutralGeometry(),enc=new TextEncoder(),tree=bodyTree(g.positions,g.indices);
function skirt(rx=.255,rz=.20,scale=1){const N=24,R=12,a=['o Imported_Quad_Skirt'];for(let j=0;j<=R;j++){let t=j/R,y=.66+t*.37;for(let i=0;i<N;i++){let th=i/N*Math.PI*2;a.push('v '+[Math.cos(th)*(rx-.045*t)*scale,y*scale,Math.sin(th)*(rz-.02*t)*scale].join(' '));}}for(let j=0;j<=R;j++)for(let i=0;i<=N;i++)a.push('vt '+i/N+' '+j/R);for(let j=0;j<R;j++)for(let i=0;i<N;i++){const v=[j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i],u=[j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i];a.push('f '+v.map((x,k)=>(x+1)+'/'+(u[k]+1)).join(' '));}return enc.encode(a.join('\n'));}
const source=importedGarment(skirt(),'skirt.obj');assert.equal(source.positions.length/3,312);assert.equal(source.faceOffsets.length-1,288);assert.equal(source.uvs.length/2,325);assert(source.completeUV);assert(source.faceOffsets.every((v,i)=>v===i*4));assert(source.uvIndices.some((u,i)=>u!==source.faceIndices[i]));
assert.equal(triangulatedView(source).faceIndices.length/3,576);
const centimetres=importedGarment(skirt(.255,.20,100),'skirt.obj','cm');assert(centimetres.positions.every((v,i)=>Math.abs(v-source.positions[i])<1e-6));
const placed=placedGarment(source,{x:.01,y:.02,z:-.005,scale:.95,rotation:3});assert.notDeepEqual(placed.positions,source.positions);for(const k of ['faceOffsets','faceIndices','faceGroups','uvIndices','uvs'])assert.deepEqual(placed[k],source[k]);
const nom=parseOwnNOM(garmentExports(placed).nom),obj=parseOwnOBJ(new TextDecoder().decode(garmentExports(placed).obj)),glb=importedGarment(garmentExports(placed).glb,'skirt.glb');
for(const m of [nom,obj]){assert.deepEqual(m.positions,placed.positions);assert.deepEqual(Array.from(m.faceIndices),Array.from(placed.faceIndices));assert.deepEqual(Array.from(m.uvIndices),Array.from(placed.uvIndices));assert(m.uvs.every((x,i)=>Math.abs(x-placed.uvs[i])<1e-7));}
assert.equal(glb.faceIndices.length/3,576);assert(glb.completeUV);
assert.throws(()=>importedGarment(enc.encode('v 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nf 1/1 2 3'),'partial.obj'),/partial UVs/);
assert.throws(()=>importedGarment(skirt(.255,.20,100),'skirt.obj'),/size/);
const noUV=importedGarment(enc.encode('v 0 0 0\nv 0.2 0 0\nv 0 0.2 0\nf 1 2 3'),'plain.obj');assert(!noUV.completeUV&&!noUV.partialUV);assert(parseOwnNOM(garmentExports(noUV).nom).uvs.length===0);
const before=garmentClearance(source,g.positions,g.indices,tree);console.log('clear fixture',before.inside,before.deepestMm);
let clipped;
for(const rx of [.25,.245,.24,.235,.23]){const candidate=importedGarment(skirt(rx,.18),'clipped.obj'),d=garmentClearance(candidate,g.positions,g.indices,tree);console.log('candidate',rx,d.inside,d.deepestMm);if(d.inside>0&&d.deepestMm<20){clipped=candidate;break;}}
assert(clipped,'test garment should intersect slightly');const corr=fitImportedGarment(clipped,g.positions,g.indices);assert(corr.stats.after<corr.stats.before);assert(corr.stats.depthAfter<=corr.stats.depthBefore+.1);assert(corr.stats.maxMoveMm<=46);assert.notDeepEqual(corr.positions,clipped.positions);
const fitted={...clipped,positions:corr.positions};assert.deepEqual(parseOwnNOM(garmentExports(fitted).nom).faceOffsets,clipped.faceOffsets);
console.log('PASS actual bounded contact correction',corr.stats);
const translated=Float32Array.from(g.positions,(v,i)=>v+[.035,.025,-.018][i%3]);const pose=fitImportedGarment(source,translated,g.indices,{neutral:g.positions,mode:'pose'});assert(pose.stats.after<=12);assert(Math.abs(pose.positions[0]-source.positions[0]-.035)<.003);
console.log('PASS guarded exact translated GNM pose transport',pose.stats);
const modelBytes=gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin'))));globalThis.window=globalThis;await import('../../Studio/vendor/gnm-body.js');
const solver=new GNMBodyDemo.GNMBodySolver(JSON.parse(modelBytes.toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''))),state=newState(solver);assert.deepEqual(solver.evaluate(state.identity,state.expression,state.rotations,state.translation),g.positions);
applyPreset(solver,state.rotations,'wave');state.rotations=Float32Array.from(state.rotations,x=>x*.35);state.translation.set([.02,.01,0]);
const actualPose=solver.evaluate(state.identity,state.expression,state.rotations,state.translation).slice();assert(actualPose.some((x,i)=>Math.abs(x-g.positions[i])>.08));
const poseFit=fitImportedGarment(source,actualPose,g.indices,{neutral:g.positions,mode:'pose'});assert(poseFit.stats.after<=12);assert(poseFit.positions.some((x,i)=>Math.abs(x-source.positions[i])>.005));console.log('PASS exact GNM FK partial wave imported garment transfer',poseFit.stats);

const tri=triangulatedView(source),grab=localGrab(tri,tree,24*5+6,{radius:.10});const target=grab.origin.map((x,i)=>x+[.004,.015,.027][i]);for(let i=0;i<8;i++)grab.step(target);for(let i=0;i<10;i++)grab.step();grab.finalize();const edited={...source,positions:grab.positions.slice()};assert.notDeepEqual(edited.positions,source.positions);assert.deepEqual(parseOwnNOM(garmentExports(edited).nom).faceOffsets,source.faceOffsets);
if(process.env.CLOTHLAB_NOM_DIR){const dir=process.env.CLOTHLAB_NOM_DIR;fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/actual-po.json',JSON.stringify(Array.from(actualPose)));fs.writeFileSync(dir+'/imported.obj',skirt());fs.writeFileSync(dir+'/imported.glb',garmentExports(source).glb);fs.writeFileSync(dir+'/imported-clipped.obj',garmentExports(clipped).obj);fs.writeFileSync(dir+'/imported-fitted.nom',garmentExports(fitted).nom);fs.writeFileSync(dir+'/imported-fitted.positions.f32',Buffer.from(fitted.positions.buffer));fs.writeFileSync(dir+'/imported-fitted.faces.u32',Buffer.from(fitted.faceIndices.buffer));fs.writeFileSync(dir+'/imported-fitted.uvs.f32',Buffer.from(fitted.uvs.buffer));fs.writeFileSync(dir+'/imported-fitted.uvfaces.u32',Buffer.from(fitted.uvIndices.buffer));}
console.log('PASS OBJ/GLB garment import, exact quad NOM and OBJ, source units, placement, UV corners, limits, local triangle-only grab, guarded body fit');
