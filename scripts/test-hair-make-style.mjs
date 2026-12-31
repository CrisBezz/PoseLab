import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {validateGuide,collectCards,validateProject} from '../Studio/hair-cards.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
import {generateStrands,validateStrandOptions} from '../HairLab/strands.js';
import {createStyleComposer,defaultComposition,STYLE_ZONES,STYLE_COMBINATIONS,validateCompositionRecipe,validateSavedComposition,createComposerRay} from '../HairLab/make-style.js';
import {createHairSurface} from '../HairLab/card-shape.js';
import {TriangleNearest} from '../Studio/own-rig.js';

const raw=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz'));
const positions=new Float32Array(raw.buffer,raw.byteOffset,17821*3),quads=new Uint16Array(raw.buffer,raw.byteOffset+17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),near=new TriangleNearest(positions,tri);
const scale=size.y/.345;
function scalpRay(d,offset){
 const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;
 const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray()}
}

const surface=createHairSurface(positions,tri);
const fastRay=createComposerRay(positions,tri,center.toArray());
for(let i=0;i<120;i++){const phi=i*2.399963,theta=.02+1.85*(i+.5)/120,d=[Math.sin(theta)*Math.sin(phi),Math.cos(theta),Math.sin(theta)*Math.cos(phi)];const a=scalpRay(d,.0025),b=fastRay(d,.0025);assert.equal(!!a,!!b);if(a)assert(Math.hypot(...a.point.map((x,k)=>x-b.point[k]))<1e-7)}
const engine=createStyleComposer({scalpRay:fastRay,scale,center:center.toArray(),surface});
let recipe=defaultComposition();
const start=performance.now(),base=engine.build(recipe,0);
console.log('base',base.length,'ms',Math.round(performance.now()-start));
assert(base.length>300&&base.length<=720);
assert.deepEqual(base,engine.build(recipe,0));
let modified=structuredClone(recipe);modified.left={choice:'long',length:1.3,volume:.3,curl:.25};
const side=engine.build(modified,0),byId=new Map(base.map(g=>[g.id,g]));
let changed=0;
for(const g of side){validateGuide(g);const b=byId.get(g.id);assert.deepEqual(g.points[0],b.points[0]);
 if(JSON.stringify(g)!==JSON.stringify(b)){assert.equal(g.group,'Sides');assert(g.points[0][0]>center.x);changed++}
 assert(near.query(...g.points[0]).distance<.0035);
}
assert(changed>20);console.log('Left-only changed',changed);
const blend=engine.build(modified,1);assert.notDeepEqual(side,blend);assert.deepEqual(side.map(g=>g.points[0]),blend.map(g=>g.points[0]));
modified.right.choice='shaved';const shaved=engine.build(modified,.65);
assert(shaved.length<side.length&&shaved.every(g=>g.group!=='Sides'||g.points[0][0]>center.x));
assert(shaved.every(g=>g.points.every(p=>p.every(Number.isFinite))));
const data=collectCards(shaved,[],{atlas:true});assert(data.completeUV&&data.faceOffsets.length>1000);
assert.deepEqual(validateProject({format:'PoseLab HairLab',version:2,head:null,guides:shaved,hidden:[],appearance:defaultAppearance()}).guides,shaved);
const strands=generateStrands(shaved,validateStrandOptions({density:24}));assert(strands.length>1000);
assert.throws(()=>engine.build({...recipe,left:{choice:'bad'}},.6));
for(const zone of STYLE_ZONES){for(const c of zone.choices){const r=defaultComposition();r[zone.id].choice=c.id;const result=engine.build(r,.65);assert(result.length>0&&result.length<=720);assert(result.every(g=>g.points.length>=2));}}
console.log('PASS H51 actual GNM, deterministic fixed scalp roots, independent left/right, blend, shaved regions, all 26 choices, editable UV quads and generated strands.');

// H52: portable recipe is bounded metadata; all starters are genuine, unique editor recipes.
const unique=new Set();
for(const combo of STYLE_COMBINATIONS){
 const saved=validateSavedComposition({version:1,recipe:combo.recipe,blend:combo.blend});
 assert.deepEqual(saved,JSON.parse(JSON.stringify(saved)));
 const result=engine.build(saved.recipe,saved.blend);
 assert.deepEqual(result,engine.build(combo.recipe,combo.blend));
 for(const g of result){validateGuide(g);assert.deepEqual(g.points[0],byId.get(g.id).points[0])}
 unique.add(JSON.stringify(result));
}
assert.equal(unique.size,6);
const metadata={version:1,recipe:defaultComposition(),blend:.65};
for(const invalid of [null,{}, {...metadata,version:2},{...metadata,blend:-1},{...metadata,blend:Infinity},{...metadata,recipe:{...recipe,left:{choice:'shaved',length:2,volume:0,curl:0}}}]){
 assert.throws(()=>validateSavedComposition(invalid));
}
assert.deepEqual(validateCompositionRecipe({...recipe,fringe:{...recipe.fringe,source:'arbitrary',custom:'discard'}}),recipe);
console.log('PASS H52 six distinct genuine recipes, stable roots, deterministic regeneration and strict portable metadata validation.');
