import * as T from './vendor/three.module.js';
import {zoneValue,applyZone} from './face-zones.js?v=P38.1';
import {faceTargets,hitFaceTarget} from './face-targets.js?v=P38.1';
const clamp=n=>Math.max(0,Math.min(1,n));
const pct=(z,a)=>Math.round(clamp(zoneValue(z,a))*100);
const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
// One direct manipulation owner, shared by the two studios. Hover and touch
// use the real mesh ray and local anatomical anchors, never a screen image.
export function installFaceZoneUI({canvas,camera,scene,orbit,getMesh,getZones,enabled,getValues,begin,preview,finish,notify}){
 const ray=new T.Raycaster(),point=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),bary=new T.Vector3(),ndc=new T.Vector2();
 const legend=el('div');legend.className='face-zone-legend';legend.hidden=true;legend.setAttribute('aria-live','polite');canvas.parentElement.append(legend);
 let highlight=null,highlightMesh=null,hover=null,stroke=null,selected=null,forced='',controls=null,slider=null,targets=null,mapVisible=true,mapButton=null,paintKey=null;
 function targetData(){const mesh=getMesh();if(!mesh)return null;if(!targets||targets.owner.length!==mesh.geometry.attributes.position.count)targets=faceTargets(getZones(),mesh.geometry.attributes.position.count);return targets}
 function colorOf(z){const t=targetData();return t?.colors[t.zones.indexOf(z)]||'#efb36b'}
 function updateLegend(z){if(!z){legend.hidden=true;return}legend.textContent=z.label+' · '+pct(z,getValues())+'%';legend.style.borderColor=colorOf(z);legend.style.color=colorOf(z);legend.hidden=false}
 function clear(){if(highlight){scene.remove(highlight);highlight.geometry.dispose();highlight.material.dispose();highlight=null;highlightMesh=null}hover=null;paintKey=null;legend.hidden=true}
 function show(z){
  if(!enabled()){clear();return}
  const mesh=getMesh(),t=targetData();if(!mesh||!t)return;
  hover=z;
  if(!highlight||highlightMesh!==mesh){
   clear();hover=z;const g=new T.BufferGeometry();g.setAttribute('position',mesh.geometry.attributes.position.clone());g.setAttribute('color',new T.BufferAttribute(new Float32Array(t.owner.length*4),4));g.setIndex(mesh.geometry.index.clone());
   highlight=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:T.DoubleSide}));highlight.frustumCulled=false;highlight.renderOrder=8;scene.add(highlight);highlightMesh=mesh;
  }
  const active=z?t.zones.indexOf(z)+1:0,key=active+':'+mapVisible;
  if(key!==paintKey){
   const color=highlight.geometry.attributes.color,rgba=color.array,palette=t.colors.map(hex=>new T.Color(hex));
   for(let i=0;i<t.owner.length;i++){const id=t.owner[i],v=t.visible[i];if(!id||!v){rgba[i*4+3]=0;continue}const col=palette[id-1],alpha=id===active?.92:mapVisible?(active?.24:.62):0;rgba.set([col.r,col.g,col.b,v*alpha],i*4)}
   color.needsUpdate=true;paintKey=key;
  }
  highlight.geometry.attributes.position.array.set(mesh.geometry.attributes.position.array);highlight.geometry.attributes.position.needsUpdate=true;
  highlight.visible=mapVisible||!!z;updateLegend(z);notify();
 }
 function pick(e){
  const mesh=getMesh(),r=canvas.getBoundingClientRect(),t=targetData();if(!mesh||!t||!r.width||!r.height)return null;
  camera.updateMatrixWorld();mesh.updateMatrixWorld();ndc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(ndc,camera);
  const hit=ray.intersectObject(mesh,false)[0];if(!hit?.face)return null;
  point.copy(hit.point);mesh.worldToLocal(point);const positions=mesh.geometry.attributes.position;
  const ids=[hit.face.a,hit.face.b,hit.face.c];a.fromBufferAttribute(positions,ids[0]);b.fromBufferAttribute(positions,ids[1]);c.fromBufferAttribute(positions,ids[2]);
  if(!T.Triangle.getBarycoord(point,a,b,c,bary))return null;
  return hitFaceTarget(t,ids,[bary.x,bary.y,bary.z],forced);
 }
 function sync(){if(!controls)return;for(const [z,row] of controls){const p=pct(z,getValues());row.input.value=String(p);row.out.textContent=p+'%';row.input.disabled=!enabled();row.row.classList.toggle('face-zone-active',z===selected)}if(mapButton){mapButton.disabled=!enabled();mapButton.setAttribute('aria-pressed',String(mapVisible));mapButton.textContent='Show facial zones · '+(mapVisible?'ON':'OFF')}if(enabled())show(hover);else clear()}
 function start(z){selected=z;return {before:begin(),values:Float32Array.from(getValues()),start:clamp(zoneValue(z,getValues())),zone:z}}
 function apply(s,target){preview(applyZone(s.zone,s.values,target));sync();show(s.zone)}
 function stop(cancel=false){if(!stroke)return;const s=stroke;stroke=null;orbit.enabled=true;try{if(canvas.hasPointerCapture(s.id))canvas.releasePointerCapture(s.id)}catch{}finish(s.before,cancel);sync();if(!enabled())clear();else show(s.zone)}
 function cancelSlider(cancel=false){if(!slider)return;const s=slider;slider=null;finish(s.before,cancel);sync()}
 function release(cancel=false){stop(cancel);cancelSlider(cancel);clear();notify()}
 function swallow(e){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation()}
 function down(e){
  if(stroke){if(e.isPrimary)stop(true);else{stop(true);return}}
  if(!enabled()||!e.isPrimary||e.button!==0)return;
  const z=pick(e);if(!z)return;swallow(e);orbit.cancelInteraction?.();orbit.enabled=false;stroke={...start(z),id:e.pointerId,x:e.clientX,type:e.pointerType};try{canvas.setPointerCapture(e.pointerId)}catch{}show(z);sync();
 }
 function move(e){if(stroke){if(e.pointerId!==stroke.id)return;swallow(e);if(Math.abs(e.clientX-stroke.x)>=2)apply(stroke,stroke.start+(e.clientX-stroke.x)/180);return}if(enabled()&&e.buttons===0&&e.pointerType!=='touch'){const z=pick(e);if(z)show(z);else if(hover){show(null)}}}
 function up(e){if(stroke?.id!==e.pointerId)return;swallow(e);stop(e.type!=='pointerup')}
 function leave(){if(!stroke)show(null)}
 const listeners=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['lostpointercapture',up],['pointerleave',leave]];
 for(const [n,f] of listeners)canvas.addEventListener(n,f,true);
 window.addEventListener('blur',()=>release(true));window.addEventListener('pagehide',()=>release(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)release(true)});
 function mount(container,{toggle,onToggle,description}={}){
  controls=new Map();const wrap=el('section');wrap.className='face-zone-panel';const title=el('h3','Direct facial posing');wrap.append(title);
  if(toggle){const b=el('button','Face drag · '+(enabled()?'ON':'OFF'));b.type='button';b.setAttribute('aria-pressed',String(enabled()));b.onclick=()=>{release();onToggle();b.textContent='Face drag · '+(enabled()?'ON':'OFF');b.setAttribute('aria-pressed',String(enabled()));sync()};wrap.append(b)}
  wrap.append(el('p',description||'Colour marks the compact facial grab point, not the wider morph influence. Hover or touch a coloured feature and drag left/right. Drag background to orbit; switch off for unrestricted view gestures. Each gesture is one edit. Choose a zone to disambiguate nearby features.'));
  mapButton=el('button');mapButton.type='button';mapButton.onclick=()=>{mapVisible=!mapVisible;sync()};wrap.append(mapButton);
  const select=el('select');select.setAttribute('aria-label','Facial zone picker');select.append(new Option('Auto pick facial zone',''));for(const z of getZones())select.append(new Option(z.label,z.key));select.value=forced;select.onchange=()=>{forced=select.value;const z=getZones().find(z=>z.key===forced);if(z)show(z);else show(null)};wrap.append(select);
  const details=el('details');details.append(el('summary','Facial zone sliders'));for(const z of getZones()){
   const row=el('label');row.className='face-zone-row';const label=el('span',z.label),out=el('output'),input=el('input');input.type='range';input.min='0';input.max='100';input.step='1';input.setAttribute('aria-label',z.label);const swatch=el('span');swatch.className='face-zone-swatch';swatch.style.backgroundColor=colorOf(z);label.prepend(swatch);row.append(label,out,input);details.append(row);controls.set(z,{row,input,out});
   row.addEventListener('pointerenter',()=>show(z));row.addEventListener('pointerleave',()=>{if(!slider)show(null)});
   input.addEventListener('pointerdown',()=>{cancelSlider();slider=start(z);show(z)});input.addEventListener('keydown',()=>{if(!slider)slider=start(z)});
   input.addEventListener('input',()=>{if(!slider)slider=start(z);apply(slider,+input.value/100)});
   input.addEventListener('change',()=>cancelSlider());input.addEventListener('pointerup',()=>cancelSlider());input.addEventListener('pointercancel',()=>cancelSlider(true));input.addEventListener('blur',()=>cancelSlider());
  }wrap.append(details);container.append(wrap);sync();return wrap
 }
 return {mount,sync,release,active:()=>!!stroke||!!slider};
}
