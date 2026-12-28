// Adapted from CrisBezz/BoxLab src/render-modes.js, studio-polish.js,
// studio-light-angle.js: 3-light cool fill/rim, warm key and actual shadow map.
// Head-scale shadow frustum and strand-oriented sheen are HairLab-specific.
import * as T from '../Studio/vendor/three.module.js';
import {environmentProfile,createStudioEnvironmentMap} from './studio-environment.js?v=H18.0';
export const STUDIO_DEFAULTS={angle:0,elevation:52,key:100,fill:100,rim:100,background:'dark',environment:'off',environmentStrength:70};
export const STUDIO_BACKDROPS={dark:0x131924,slate:0x414b57,light:0xc0c7cc,black:0x111318};
export function createHairStudio(renderer,scene,workingLights,dirty){
 const rig=new T.Group();rig.name='BoxLab studio adapted for HairLab';scene.add(rig);
 const hemi=new T.HemisphereLight(0xe9f1ff,0x756856,.85);rig.add(hemi);
 const key=new T.DirectionalLight(0xfff1df,2.35),fill=new T.DirectionalLight(0xa9caff,.82),rim=new T.DirectionalLight(0xe3ecff,.58);
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.0014;key.shadow.bias=-.00018;key.shadow.camera.near=.015;key.shadow.camera.far=2.5;
 rig.add(key,key.target,fill,fill.target,rim,rim.target);
 let enabled=true,look={...STUDIO_DEFAULTS},lastBounds=null,fibreShadows=false;
 const originalEnvironment=scene.environment,materialStrength=new WeakMap();
 let pmremTarget=null,pmremName='off';
 const supported=renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');
 function syncEnvironmentMaterials(){
  const active=enabled&&pmremTarget!==null&&look.environment!=='off';
  scene.environment=active?pmremTarget.texture:originalEnvironment;
  // Our Three revision stores environmental intensity on each PBR material.
  // Restore untouched values when disabled and cover rebuilt cards on layout.
  scene.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!m?.isMeshStandardMaterial||m.envMap)continue;
   if(active){if(!materialStrength.has(m))materialStrength.set(m,m.envMapIntensity);m.envMapIntensity=materialStrength.get(m)*look.environmentStrength/100}
   else if(materialStrength.has(m)){m.envMapIntensity=materialStrength.get(m);materialStrength.delete(m)}
  }});
 }
 function prepareEnvironment(name){
  if(name===pmremName)return;
  if(name!=='off'&&!supported)throw Error('HDR studio environment is unavailable on this device. Original studio lighting is unchanged.');
  // Generate successfully before replacing/disposal. No unbounded cache.
  const next=name==='off'?null:createStudioEnvironmentMap(renderer,name);
  const old=pmremTarget;pmremTarget=next;pmremName=name;old?.dispose();
 }
 function layout(bounds){
  if(!bounds||bounds.isEmpty())return;lastBounds=bounds.clone();const centre=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3()),radius=Math.max(.12,size.length()*.5),distance=Math.max(.65,radius*3.5),shadowHalf=Math.max(.22,radius*1.35);
  const yaw=look.angle*Math.PI/180,elev=look.elevation*Math.PI/180,h=Math.cos(elev),v=Math.sin(elev),length=Math.hypot(.55,.45),x=.55/length,z=.45/length,c=Math.cos(yaw),s=Math.sin(yaw);
  key.target.position.copy(centre);key.position.copy(centre).addScaledVector(new T.Vector3((x*c-z*s)*h,v,(x*s+z*c)*h),distance);key.intensity=2.35*look.key/100;
  fill.target.position.copy(centre);fill.position.copy(centre).addScaledVector(new T.Vector3(-5,3,2).normalize(),distance);fill.intensity=.82*look.fill/100;
  rim.target.position.copy(centre);rim.position.copy(centre).addScaledVector(new T.Vector3(1,5,-6).normalize(),distance);rim.intensity=.58*look.rim/100;
  const cam=key.shadow.camera;cam.left=cam.bottom=-shadowHalf;cam.right=cam.top=shadowHalf;cam.near=.015;cam.far=distance+radius*3+.2;cam.updateProjectionMatrix();key.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
  syncEnvironmentMaterials();dirty();
 }
 function apply(){
  rig.visible=enabled;for(const l of workingLights)l.visible=!enabled;
  renderer.shadowMap.enabled=enabled;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=enabled;
  renderer.toneMapping=enabled?T.ACESFilmicToneMapping:T.NoToneMapping;renderer.toneMappingExposure=enabled?1.15:1;
  scene.background.set(enabled?STUDIO_BACKDROPS[look.background]:0x2b323b);if(lastBounds)layout(lastBounds);else syncEnvironmentMaterials();dirty()
 }
 function set(next){const l={...look,...next};environmentProfile(l.environment);if(!Number.isFinite(l.environmentStrength)||!Number.isFinite(l.angle)||!Number.isFinite(l.elevation)||!['key','fill','rim'].every(k=>Number.isFinite(l[k]))||!(l.background in STUDIO_BACKDROPS))throw Error('Invalid studio light settings.');l.angle=T.MathUtils.clamp(l.angle,-180,180);l.elevation=T.MathUtils.clamp(l.elevation,15,80);for(const k of ['key','fill','rim'])l[k]=T.MathUtils.clamp(l[k],25,200);l.environmentStrength=T.MathUtils.clamp(l.environmentStrength,0,100);prepareEnvironment(l.environment);look=l;apply()}
 function setFibreShadows(on){
  on=!!on;if(fibreShadows===on)return;fibreShadows=on;
  const size=on?2048:1024;key.shadow.map?.dispose();key.shadow.map=null;key.shadow.mapSize.set(size,size);
  key.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;dirty();
 }
 apply();return {setFibreShadows,get environmentSupported(){return !!supported},get enabled(){return enabled},get settings(){return {...look}},set,layout,toggle(){enabled=!enabled;apply();return enabled},reset(){prepareEnvironment('off');look={...STUDIO_DEFAULTS};apply()}};
}
