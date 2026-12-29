import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,validateGuide,ribbon,collectCards} from '../Studio/hair-cards.js';
import {guideArcLength} from '../HairLab/scalp-masks.js';
import {evaluateModifierStacks,validateModifierStacks,readModifierProject,MODIFIERS,MAX_MODIFIERS} from '../HairLab/modifier-stack.js';
import {bakeFibres} from '../HairLab/fibre-bake.js';
import {buildFibreNOM} from '../HairLab/fibre-export.js';
import {buildStarterStyle} from '../HairLab/starter-styles.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
const m=(kind,value,enabled=true,seed=12)=>({kind,value,enabled,seed});
const a=makeGuide(1,'Crown',[[0,1.7,0],[.005,1.73,.025],[.014,1.72,.06],[.02,1.685,.098]],[0,1,0]),b=makeGuide(2,'Crown',[[.02,1.7,0],[.024,1.74,.025],[.035,1.724,.061],[.046,1.68,.10]],[0,1,0]);
const other=makeGuide(3,'Back',[[0,1.7,-.05],[.01,1.69,-.09],[.025,1.66,-.11]],[0,0,-1]);
const source=[a,b,other],saved=structuredClone(source);
assert.equal(evaluateModifierStacks(source),source);
assert.equal(evaluateModifierStacks(source,{Crown:[m('length',100)]}),source);
assert.equal(evaluateModifierStacks(source,{Crown:[m('frizz',60,false)]}),source);
const long=evaluateModifierStacks(source,{Crown:[m('length',150)]});
assert(Math.abs(guideArcLength(long[0])/guideArcLength(a)-1.5)<1e-9);
for(const kind of Object.keys(MODIFIERS)){const setting=MODIFIERS[kind].value,res=evaluateModifierStacks(source,{Crown:[m(kind,setting)]});
 assert(res[0]!==a&&res[2]===other,kind);
 assert.notDeepEqual(res[0].points,a.points,kind);
 assert.deepEqual(res[0].points[0],a.points[0]);
}
const opts={Crown:[m('length',70),m('frizz',65),m('lift',35),m('smooth',50)],Back:[m('gravity',-50)]};
const result=evaluateModifierStacks(source,opts);
assert.deepEqual(result,evaluateModifierStacks(source,JSON.parse(JSON.stringify(opts))));
assert.notDeepEqual(result,evaluateModifierStacks(source,{...opts,Crown:[...opts.Crown].reverse()}));
assert.deepEqual(source,saved);
const portable={format:'PoseLab HairLab',version:2,head:null,guides:result,hidden:[],appearance:defaultAppearance(),modifierStacks:opts,modifierSourceGuides:source};
assert.deepEqual(readModifierProject(JSON.parse(JSON.stringify(portable))),{stacks:opts,source:saved});
assert.throws(()=>readModifierProject({...portable,guides:source}),/does not match/);
assert.throws(()=>readModifierProject({...portable,modifierSourceGuides:[b,a,other]}),/identities/);

for(const bad of [{Unknown:[]},{Crown:[m('bad',10)]},{Crown:[m('length',0)]},{Crown:[m('clump',10,true,0)]},{Crown:Array(MAX_MODIFIERS+1).fill(m('smooth',20))},[]])assert.throws(()=>validateModifierStacks(bad));
for(let i=0;i<result.length;i++){assert.deepEqual(result[i].points[0],source[i].points[0]);assert.equal(result[i].id,source[i].id);validateGuide(result[i]);assert(ribbon(result[i]).positions.every(Number.isFinite))}
assert.notDeepEqual(collectCards(source).positions,collectCards(result).positions);
const fibres=bakeFibres(result,{density:2},{quality:'draft',segments:8,appearance:defaultAppearance(),compact:true});
assert.equal(fibres.plan.count,18);
assert(buildFibreNOM(fibres).length>1000);
// Authentic canonical 17,821-vertex scalp and actual starter style rooted
// by the existing scalp ray generator; unrelated layers must keep exact refs.
const bytes=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz'));
const positions=new Float32Array(bytes.buffer,bytes.byteOffset,17821*3),quads=new Uint16Array(bytes.buffer,bytes.byteOffset+17821*12,17662*4),tri=new Uint32Array(quads.length/4*6);
for(let i=0,j=0;i<quads.length;i+=4,j+=6)tri.set([quads[i],quads[i+1],quads[i+2],quads[i],quads[i+2],quads[i+3]],j);
const geo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(positions,3)).setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();
const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());center.y=box.max.y-size.y*.28;center.z-=size.z*.1;
const head=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster();
function scalpRay(d,offset){const n=new T.Vector3(...d).normalize();ray.set(center.clone().addScaledVector(n,1),n.clone().negate());const hit=ray.intersectObject(head,false)[0];if(!hit)return null;const normal=hit.face.normal.clone().normalize();if(normal.dot(hit.point.clone().sub(center))<0)normal.negate();return {point:hit.point.clone().addScaledVector(normal,offset).toArray(),normal:normal.toArray()}}
const real=buildStarterStyle('sidepart',{scalpRay,scale:size.y/.345}),original=structuredClone(real),stack={Crown:[m('length',145),m('clump',48),m('frizz',65),m('gravity',-35),m('smooth',20)]},t=performance.now(),out=evaluateModifierStacks(real,stack),time=performance.now()-t;
let changed=0;for(let i=0;i<out.length;i++){const before=real[i],after=out[i];assert.deepEqual(before.points[0],after.points[0]);if(before.group!=='Crown')assert.equal(before,after);else if(JSON.stringify(before.points)!==JSON.stringify(after.points))changed++;assert(ribbon(after).positions.every(Number.isFinite))}
assert(changed>30);assert.deepEqual(real,original);
console.log('PASS modifier stack: all six actual grooming operations, ordered and reversible with exact roots/untouched layers; actual '+real.length+' GNM guides, '+changed+' changed in '+time.toFixed(1)+'ms cloud; NOM fibre geometry');
