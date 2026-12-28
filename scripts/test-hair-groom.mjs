import assert from 'node:assert/strict';
import {shapeGroom} from '../HairLab/groom-shape.js';
import {makeGuide,validateGuide,ribbon,collectCards,defaultStyle,mirrorGuide,validateProject} from '../Studio/hair-cards.js';
const norm=a=>Math.hypot(...a);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const seg=(g,i)=>norm(sub(g.points[i],g.points[i-1]));
const end=g=>g.points.at(-1);
const d=(a,b)=>norm(sub(a,b));
const root=[.02,1.72,.055],points=[root,[.037,1.745,.058],[.063,1.74,.064],[.095,1.726,.065],[.136,1.71,.065]];
const style={...defaultStyle(),tile:2};
const guide=makeGuide(1,'Crown',points,[0,1,0],style);
const other=mirrorGuide(guide,2);
const original=structuredClone([guide,other]);
assert.deepEqual(shapeGroom([guide,other]),original);
assert.notEqual(shapeGroom([guide])[0],guide);
assert.deepEqual(shapeGroom([guide],{stiffness:1}),[guide]);
const down=shapeGroom([guide],{gravity:1,stiffness:0})[0],up=shapeGroom([guide],{gravity:-1,stiffness:0})[0];
assert(end(down)[1]<end(guide)[1]-.02,'gravity lowers actual tip');
assert(end(up)[1]>end(guide)[1]+.02,'anti-gravity lifts actual tip');
const stiff=shapeGroom([guide],{gravity:1,stiffness:1})[0];
assert(d(end(stiff),end(guide))<d(end(down),end(guide))*.3,'stiffness resists bending');
const lift=shapeGroom([guide],{rootLift:1})[0];
assert(lift.points[1][1]>guide.points[1][1],'root lift raises first control point');
const left=shapeGroom([guide],{combX:-1,stiffness:0})[0],right=shapeGroom([guide],{combX:1,stiffness:0})[0];
assert(end(left)[0]<end(right)[0]-.025,'comb direction moves the actual 3D tip');
const front=shapeGroom([guide],{combZ:1,stiffness:0})[0];
const back=shapeGroom([guide],{combZ:-1,stiffness:0})[0];
assert(end(front)[2]>end(back)[2]+.04,'forward/back comb moves the actual 3D tip');
let maxError=0,checks=0;
function check(base,result){
 validateGuide(result);assert.deepEqual(result.points[0],base.points[0]);
 assert.deepEqual({...result,points:null},{...base,points:null});
 for(let i=1;i<base.points.length;i++){const e=Math.abs(seg(base,i)-seg(result,i));maxError=Math.max(maxError,e);assert(e<2e-13,'length changed');}
 const mesh=ribbon(result);assert(mesh.positions.every(Number.isFinite));assert(mesh.uvs.every(Number.isFinite));assert(mesh.quads.length===base.segments*8);
 const a=mesh.positions;
 for(let i=0;i<mesh.triangles.length;i+=3){const at=j=>Array.from(a.subarray(j*3,j*3+3));const u=sub(at(mesh.triangles[i+1]),at(mesh.triangles[i])),v=sub(at(mesh.triangles[i+2]),at(mesh.triangles[i]));const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];assert(norm(cross)>1e-12,'collapsed ribbon triangle')}
 checks++;
}
// Genuine guide structures in all control extremes, inc. exact anti-parallel
// direction and tiny two-point strokes, shared normal and mirrored shapes.
const vertical=makeGuide(3,'Crown',[[0,1.7,0],[0,1.73,0],[0,1.78,0],[0,1.81,0]],[0,1,0],style);
const small=makeGuide(4,'Fringe',[[.1,1.6,0],[.1001,1.6,0]],[1,0,0],style);
for(const gravity of [-1,0,1])for(const stiffness of [0,.45,1])for(const rootLift of [0,1])for(const combX of [-1,0,1])for(const combZ of [-1,0,1]){
 const src=[guide,other,vertical,small],options={gravity,stiffness,rootLift,combX,combZ},g=shapeGroom(src,options);
 assert.deepEqual(g,shapeGroom(src,options),'preview must not change with repeated evaluation');
 g.forEach((result,i)=>check(src[i],result));
}
assert.deepEqual([guide,other],original,'source guides mutated');
const shaped=shapeGroom([guide,other],{gravity:1,rootLift:.6,combZ:.7});
const pack=validateProject({format:'PoseLab HairLab',version:1,head:null,guides:shaped,hidden:[]});
assert.deepEqual(pack.guides,shaped,'existing portable project validator must preserve shaped controls');
const mesh=collectCards(shaped,[],{atlas:true});
assert(mesh.completeUV&&mesh.positions.every(Number.isFinite));
assert.equal(mesh.faceOffsets.length,1+guide.segments*4);
const mirrored=mirrorGuide(shapeGroom([guide],{gravity:1,combX:.7,combZ:.4})[0],2);
const symResult=shapeGroom([other],{gravity:1,combX:-.7,combZ:.4})[0];
assert(mirrored.points.every((p,i)=>d(p,symResult.points[i])<1e-12),'world-space signed comb should mirror');
const extreme=makeGuide(5,'Back',[[9.99,0,0],[9.99,.1,0],[9.99,.2,0]],[0,1,0],style);
check(extreme,shapeGroom([extreme],{combX:1,stiffness:0})[0]);
console.log('PASS H5 pinned roots, gravity/anti-gravity and stiffness, lift, X/Z comb, deterministic previews, mirror and exact existing project/UV/ribbon export:',checks,'guides; max segment length error',maxError,'m; tip gravity change',(end(down)[1]-end(up)[1]).toFixed(4),'m');
