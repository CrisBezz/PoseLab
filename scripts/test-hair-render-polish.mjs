import assert from 'node:assert/strict';
import {buildFibreGeometry,DEFAULT_RENDER_SETTINGS,validateRenderSettings,makeFibreRender,updateFibreRender} from '../HairLab/fibre-render.js';
import {makeGuide} from '../Studio/hair-cards.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';

const sample=(rootAnchored,points)=>({guideId:1,index:1,colorFactor:.2,rootAnchored,points});
const short=[[0,0,0],[0,.003,0],[0,.006,0],[0,.017,0]];
const long=[...short,[.2,.25,0]];
const data=buildFibreGeometry([sample(true,short),sample(true,long),sample(false,long)]);
const a=data.geo.attributes.strandRoot;
assert(a.normalized&&a.itemSize===2);assert.deepEqual([...a.array.slice(0,4)],[255,255,255,255]);
assert(a.array[4]>0&&a.array[4]<100);assert(a.array[5]>100); // at 3 mm
assert.equal(a.array[8],0);assert(a.array[9]>0); // root blend ends by 6 mm
assert.deepEqual([...a.array.slice(12,16)],[0,0,0,0]); // contact ends by 17 mm
assert.deepEqual(a.array.slice(0,16),a.array.slice(16,32)); // arc length, not total hair length
assert(a.array.slice(36).every(x=>x===0)); // floating roots untouched
for(const key of ['rootBlend','contact','scatter']){
 assert.equal(validateRenderSettings({[key]:0})[key],0);
 assert.equal(validateRenderSettings({[key]:1})[key],1);
 for(const bad of [-.01,1.01,NaN,'1',null])assert.throws(()=>validateRenderSettings({[key]:bad}));
}
assert.throws(()=>validateRenderSettings({adaptive:'true'}));
assert.equal(validateRenderSettings({quality:'fine'}).adaptive,true);
const guides=[makeGuide(1,'Crown',[[0,0,0],[0,.02,0],[0,.04,.02]],[0,1,0],{width:.018,segments:12,taper:.4,arch:.16,twist:0})];
const source=JSON.stringify(guides);
const lights={angle:0,elevation:52,key:100,fill:100,rim:100};
const old=makeFibreRender(guides,{density:2},defaultAppearance(),lights,DEFAULT_RENDER_SETTINGS,600);
const geometry=old.geometry;
const next=validateRenderSettings({rootBlend:0,scatter:1,contact:.2,adaptive:false});
updateFibreRender(old,defaultAppearance(),lights,next,600,true);
const u=old.material.uniforms;
assert.deepEqual([u.rootBlend.value,u.scatter.value,u.contact.value,u.adaptive.value],[0,1,.2,false]);
assert.equal(old.geometry,geometry);assert.equal(JSON.stringify(guides),source);
assert(old.customDepthMaterial);assert(old.castShadow&&old.receiveShadow);
console.log('PASS H13 root fade and contact in metres; short/long fibres share identical root profiles, floating roots unaffected; validated independent live shader controls update without rebuilding or mutating original groom');
