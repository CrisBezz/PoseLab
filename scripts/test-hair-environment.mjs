import assert from 'node:assert/strict';
import * as T from '../Studio/vendor/three.module.js';
import {STUDIO_DEFAULTS} from '../HairLab/studio-look.js';
import {STUDIO_ENVIRONMENTS,makeStudioHDR,environmentRadiance,environmentProfile} from '../HairLab/studio-environment.js';
import {makeFibreRender,updateFibreRender,DEFAULT_RENDER_SETTINGS} from '../HairLab/fibre-render.js';
import {makeGuide} from '../Studio/hair-cards.js';
import {defaultAppearance} from '../Studio/hair-appearance.js';
assert.equal(STUDIO_DEFAULTS.environment,'off');
assert.equal(environmentProfile('off'),null);
assert.throws(()=>environmentProfile('__proto__'));assert.throws(()=>environmentProfile('from photo'));
const profiles=Object.keys(STUDIO_ENVIRONMENTS);
assert.deepEqual(profiles,['softbox','warm','cool']);
for(const n of profiles){
 const t=makeStudioHDR(n),p=environmentProfile(n);
 assert.equal(t.type,T.HalfFloatType);assert.equal(t.colorSpace,T.LinearSRGBColorSpace);
 assert.equal(t.image.width,256);assert.equal(t.image.height,128);
 assert.equal(t.image.data.byteLength,262144);
 const rgb=[];
 for(let y=0;y<128;y+=5)for(let x=0;x<256;x+=5){
  const phi=((y+.5)/128-.5)*Math.PI,theta=((x+.5)/256-.5)*2*Math.PI;
  const ref=environmentRadiance(p,[Math.cos(phi)*Math.cos(theta),Math.sin(phi),Math.cos(phi)*Math.sin(theta)]);
  const got=[0,1,2].map(c=>T.DataUtils.fromHalfFloat(t.image.data[(y*256+x)*4+c]));
  for(let c=0;c<3;c++)assert(Math.abs(got[c]-ref[c])<.006);
  rgb.push(...got)
 }
 assert(Math.max(...rgb)>2); // real HDR peaks, not 8-bit tinted gradients
 assert(p.lights.every(l=>Math.abs(Math.hypot(...l.direction)-1)<1e-9));
 t.dispose();
}
const a=environmentRadiance(environmentProfile('warm'),[0,1,0]);
const b=environmentRadiance(environmentProfile('cool'),[0,1,0]);
assert(a[0]>a[2]&&b[2]>b[0]);
const guides=[makeGuide(1,'Crown',[[0,0,0],[0,.02,0],[0,.04,.02]],[0,1,0],{width:.018,segments:12,taper:.4,arch:.16,twist:0})];
const appearance=defaultAppearance(),render=makeFibreRender(guides,{density:2},appearance,STUDIO_DEFAULTS,DEFAULT_RENDER_SETTINGS,600);
const old=render.geometry,u=render.material.uniforms;
assert.equal(u.environmentPower.value,0);
for(const n of profiles){
 updateFibreRender(render,appearance,{...STUDIO_DEFAULTS,environment:n,environmentStrength:45},DEFAULT_RENDER_SETTINGS,600,true);
 assert.equal(u.environmentPower.value,.45);
 const p=environmentProfile(n);
 assert.deepEqual(u.environmentSky.value.toArray(),p.sky);
 for(let i=0;i<3;i++){
  assert.deepEqual(u.environmentDirs.value[i].toArray(),p.lights[i].direction);
  const l=p.lights[i],factor=(1-Math.exp(-2*l.k))/l.k;
  assert(u.environmentEnergy.value[i].toArray().every((v,c)=>Math.abs(v-l.rgb[c]*factor)<1e-9));
 }
}
updateFibreRender(render,appearance,{...STUDIO_DEFAULTS,environment:'warm'},DEFAULT_RENDER_SETTINGS,600,false);
assert.equal(u.environmentPower.value,0);
assert.equal(render.geometry,old);
updateFibreRender(render,appearance,STUDIO_DEFAULTS,DEFAULT_RENDER_SETTINGS,600,true);
assert.equal(u.environmentPower.value,0);assert(render.castShadow);
console.log('PASS H18 finite original half-float maps with genuine HDR peaks; three distinct profiles; matched analytical fibre irradiance and strength, no geometry rebuild; Off preserves H13 path');
