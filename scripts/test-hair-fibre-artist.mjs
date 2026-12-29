import assert from 'node:assert/strict';
import {DEFAULT_RENDER_SETTINGS,validateRenderSettings,makeFibreRender,updateFibreRender,buildFibreGeometry} from '../HairLab/fibre-render.js';
import {makeGuide} from '../Studio/hair-cards.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
import {STUDIO_DEFAULTS} from '../HairLab/studio-look.js';

// Missing field must migrate to the accepted look. Every intermediate value
// is valid; unexpected input refuses rather than allowing invalid uniforms.
const {finish,...legacy}=DEFAULT_RENDER_SETTINGS;
assert.equal(finish,0);
assert.deepEqual(validateRenderSettings(legacy),DEFAULT_RENDER_SETTINGS);
for(const v of [0,.25,.5,1])assert.equal(validateRenderSettings({finish:v}).finish,v);
for(const v of [-.01,1.01,NaN,Infinity,'1',null,false])assert.throws(()=>validateRenderSettings({finish:v}));
const points=[[0,0,0],[0,.003,0],[0,.006,0],[0,.017,0],[0,.035,.02]];
const g=buildFibreGeometry([
 {points,guideId:1,index:0,colorFactor:.2,rootAnchored:true},
 {points,guideId:2,index:0,colorFactor:.2,rootAnchored:false}
]);
const params=g.geo.attributes.strandRoot.array;
const factor=(i,f)=>1+f*.45*params[i*4]/255;
assert.equal(factor(0,1),1.45);
assert(factor(1,1)>1&&factor(1,1)<1.2);
for(let i=2;i<10;i++)assert.equal(factor(i,1),1); // after 6mm, or floating
assert.equal(factor(0,0),1);
const guides=[makeGuide(1,'Crown',points,[0,1,0],{width:.018,segments:12,taper:.4,arch:.16,twist:0})];
const raw=JSON.stringify(guides);
const mesh=makeFibreRender(guides,{density:4},defaultAppearance(),STUDIO_DEFAULTS,DEFAULT_RENDER_SETTINGS,600);
const geo=mesh.geometry,depth=mesh.customDepthMaterial,indices=geo.index.array,uniform=mesh.material.uniforms;
const old=JSON.stringify([geo.attributes.strandRoot.array,geo.attributes.position.array,geo.attributes.fiber.array,indices]);
for(const finish of [1,.45,0]){
 updateFibreRender(mesh,defaultAppearance(),STUDIO_DEFAULTS,{...DEFAULT_RENDER_SETTINGS,finish},600,true);
 assert.equal(uniform.artistFinish.value,finish);
 assert.equal(mesh.geometry,geo);assert.equal(mesh.customDepthMaterial,depth);
 assert.equal(JSON.stringify([geo.attributes.strandRoot.array,geo.attributes.position.array,geo.attributes.fiber.array,indices]),old);
 assert.equal(JSON.stringify(guides),raw);
}
const shader={uniforms:{},vertexShader:'#include <common>\n#include <project_vertex>'};
depth.onBeforeCompile(shader);
assert.ok(!shader.vertexShader.includes('artistFinish'),'optical preview must not change shadow fibre thickness');
assert.ok(!Object.hasOwn(shader.uniforms,'artistFinish'));
console.log('PASS H49 validated opt-in finish, legacy migration, anchored root appearance fades within 6mm and floating roots unchanged; live uniform updates reuse exact source/geometry/indices and original physical depth pass');
