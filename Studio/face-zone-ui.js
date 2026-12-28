import {featherZoneMap} from './zone-feather.js?v=P40.0';
import * as T from './vendor/three.module.js';
import {zoneValue,applyZone,faceZoneLimits} from './face-zones.js?v=P40.3';
import {faceTargets,hitFaceTarget} from './face-targets.js?v=P38.1';
const clamp=n=>Math.max(0,Math.min(1,n));
const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
// One direct manipulation owner, shared by the two studios. Hover and touch
// use the real mesh ray and local anatomical anchors, never a screen image.
export function installFaceZoneUI({canvas,camera,scene,orbit,getMesh,getZones,enabled,getValues,copyValues=values=>Float32Array.from(values),begin,preview,finish,notify,targetBuilder=faceTargets,readValue=zoneValue,applyValue=applyZone,formatValue=null,ui={},presentation=null,pickSurface=null}){
 const names={title:'Direct facial posing',toggle:'Face drag',map:'Show facial zones',picker:'Facial zone picker',auto:'Auto pick facial zone',sliders:'Facial zone sliders',...ui};
 // The shared Body/Skeleton editor supplies its own value/adjustment
 // functions and keeps its accepted unsigned slider semantics.
 const facial=readValue===zoneValue&&applyValue===applyZone;
 let opposite=false,oppositeButton=null;
 const read=(z,a)=>facial?readValue(z,a):clamp(readValue(z,a));
 const percent=(z,a)=>Math.round(read(z,a)*100),display=(z,a)=>formatValue?formatValue(z,a):percent(z,a)+'%';
 const limits=(z,v)=>facial?faceZoneLimits(z,v,opposite):{min:0,max:1};
 const ray=new T.Raycaster(),point=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),bary=new T.Vector3(),ndc=new T.Vector2();
 const legend=el('div');legend.className=ui.legendClass||'face-zone-legend';legend.hidden=true;legend.setAttribute('aria-live','polite');canvas.parentElement.append(legend);
 let highlight=null,highlightMesh=null,hover=null,stroke=null,selected=null,forced='',controls=null,slider=null,targets=null,mapVisible=true,mapButton=null,paintKey=null,single=null,highlightVersion=-1;
 // Keep a tiny LRU of recently visited influence maps. Geometry/highlight mesh
 // is retained across same-model selection changes; only repaint its colours.
 const targetCache=new Map();
 function targetData(){
  const mesh=getMesh();if(!mesh)return null;
  const zones=getZones(),count=mesh.geometry.attributes.position.count,index=mesh.geometry.index.array;
  if(!targets||targets.owner.length!==count||targets.zones!==zones||targetCache.get(zones)?.index!==index){
   paintKey=null;const saved=targetCache.get(zones);targetCache.delete(zones);
   if(saved?.index===index)targets=saved.targets;
   else{targets=targetBuilder(zones,count);targets.feather=featherZoneMap(targets,index);}
   targetCache.set(zones,{index,targets});while(targetCache.size>4)targetCache.delete(targetCache.keys().next().value);
  }
  return targets;
 }
 function colorOf(z){if(z?.color)return z.color;const t=targetData();return t?.colors[t.zones.indexOf(z)]||'#efb36b'}
 function updateLegend(z){if(!z){legend.hidden=true;return}legend.textContent=z.label+' · '+display(z,getValues());legend.style.borderColor=colorOf(z);legend.style.color=colorOf(z);legend.hidden=false}
 function clearSurface(){if(highlight){scene.remove(highlight);highlight.geometry.dispose();highlight.material.dispose();highlight=null;highlightMesh=null}paintKey=null;highlightVersion=-1}
 function clear(){clearSurface();presentation?.clear();hover=null;legend.hidden=true}
 function show(z){
  if(!enabled()){clear();return}
  if(presentation?.active()){clearSurface();hover=z;presentation.show(z,mapVisible);updateLegend(z);notify();return}
  presentation?.clear();const mesh=getMesh(),t=targetData();if(!mesh||!t)return;
  hover=z;
  if(!highlight||highlightMesh!==mesh){
   clear();hover=z;const g=new T.BufferGeometry();g.setAttribute('position',mesh.geometry.attributes.position.clone());g.setAttribute('color',new T.BufferAttribute(new Float32Array(t.owner.length*4),4));g.setIndex(mesh.geometry.index.clone());
   highlight=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:T.DoubleSide}));highlight.frustumCulled=false;highlight.renderOrder=8;scene.add(highlight);highlightMesh=mesh;
  }
  const active=z?t.zones.indexOf(z)+1:0,key=active+':'+mapVisible;
  if(key!==paintKey){
   const color=highlight.geometry.attributes.color,rgba=color.array,palette=t.colors.map(hex=>new T.Color(hex));
   for(let i=0;i<t.owner.length;i++){const id=t.owner[i],v=t.feather[i];if(!id||!v){rgba[i*4+3]=0;continue}const col=palette[id-1],alpha=id===active?.92:mapVisible?(active?.24:.62):0;rgba.set([col.r,col.g,col.b,v*alpha],i*4)}
   color.needsUpdate=true;paintKey=key;
  }
  if(highlightVersion!==mesh.geometry.attributes.position.version){highlight.geometry.attributes.position.array.set(mesh.geometry.attributes.position.array);highlight.geometry.attributes.position.needsUpdate=true;highlightVersion=mesh.geometry.attributes.position.version}
  highlight.visible=mapVisible||!!z;updateLegend(z);notify();
 }
 function pick(e){
  if(presentation?.active())return presentation.pick(e,forced);
  const mesh=getMesh(),r=canvas.getBoundingClientRect(),t=targetData();if(!mesh||!t||!r.width||!r.height)return null;
  camera.updateMatrixWorld();mesh.updateMatrixWorld();ndc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(ndc,camera);
  const hit=ray.intersectObject(mesh,false)[0];if(!hit?.face)return null;
  point.copy(hit.point);mesh.worldToLocal(point);const positions=mesh.geometry.attributes.position;
  const ids=[hit.face.a,hit.face.b,hit.face.c];a.fromBufferAttribute(positions,ids[0]);b.fromBufferAttribute(positions,ids[1]);c.fromBufferAttribute(positions,ids[2]);
  if(!T.Triangle.getBarycoord(point,a,b,c,bary))return null;
  return pickSurface?pickSurface(t,ids,[bary.x,bary.y,bary.z],forced):hitFaceTarget(t,ids,[bary.x,bary.y,bary.z],forced);
 }
 function sync(){if(!controls)return;for(const [z,row] of controls){const p=percent(z,getValues());if(facial){
   const active=stroke?.zone===z?stroke:slider?.zone===z?slider:null,r=active?.limits||limits(z,read(z,getValues()));
   row.input.min=String(Math.floor(r.min*100+1e-6));row.input.max=String(Math.ceil(r.max*100-1e-6));
   row.input.setAttribute('aria-valuetext',p===0?'Neutral':Math.abs(p)+'% '+(p<0?(z.oppositeLabel||'opposite'):'positive'));
  }row.input.value=String(p);row.out.textContent=display(z,getValues());row.input.disabled=!enabled();row.row.classList.toggle('face-zone-active',z===selected)}if(oppositeButton){oppositeButton.disabled=!enabled();oppositeButton.setAttribute('aria-pressed',String(opposite));oppositeButton.textContent='Opposite direction · '+(opposite?'ON':'OFF')}if(mapButton){mapButton.disabled=!enabled();mapButton.setAttribute('aria-pressed',String(mapVisible));mapButton.textContent=names.map+' · '+(mapVisible?'ON':'OFF')}if(single){const z=selected||getZones()[0];single.input.disabled=!enabled()||!z;single.label.textContent=z?z.label:'Select a zone';if(z){single.input.value=String(percent(z,getValues()));single.out.textContent=display(z,getValues());ui.selectionChanged?.(z)}}if(enabled())show(hover);else clear()}
 function start(z){selected=z;const before=begin(),values=copyValues(getValues()),v=read(z,values);return {before,values,start:v,limits:limits(z,v),opposite,zone:z}}
 function apply(s,target){preview(facial?applyValue(s.zone,s.values,target,{opposite:s.opposite}):applyValue(s.zone,s.values,target));sync();show(s.zone)}
 function stop(cancel=false){if(!stroke)return;const s=stroke;stroke=null;orbit.enabled=true;try{if(canvas.hasPointerCapture(s.id))canvas.releasePointerCapture(s.id)}catch{}finish(s.before,cancel);sync();if(!enabled())clear();else show(s.zone)}
 function cancelSlider(cancel=false){if(!slider)return;const s=slider;slider=null;finish(s.before,cancel);sync()}
 function release(cancel=false){stop(cancel);cancelSlider(cancel);clear();notify()}
 function swallow(e){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation()}
 function down(e){
  if(stroke){if(e.isPrimary)stop(true);else{stop(true);return}}
  if(!enabled()||!e.isPrimary||e.button!==0)return;
  const z=pick(e);if(!z)return;swallow(e);orbit.cancelInteraction?.();orbit.enabled=false;stroke={...start(z),id:e.pointerId,x:e.clientX,type:e.pointerType};try{canvas.setPointerCapture(e.pointerId)}catch{}show(z);sync();
 }
 function move(e){if(stroke){if(e.pointerId!==stroke.id)return;swallow(e);if(Math.abs(e.clientX-stroke.x)>=2||(facial&&stroke.moved)){stroke.moved=true;apply(stroke,stroke.start+(e.clientX-stroke.x)/180)}return}if(enabled()&&e.buttons===0&&e.pointerType!=='touch'){const z=pick(e);if(z){if(selected!==z){selected=z;if(single){single.label.textContent=z.label;single.input.value=String(percent(z,getValues()));single.out.textContent=display(z,getValues());ui.selectionChanged?.(z)}}show(z)}else if(hover){show(null)}}}
 function up(e){if(stroke?.id!==e.pointerId)return;swallow(e);stop(e.type!=='pointerup')}
 function leave(){if(!stroke)show(null)}
 const listeners=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['lostpointercapture',up],['pointerleave',leave]];
 for(const [n,f] of listeners)canvas.addEventListener(n,f,true);
 window.addEventListener('blur',()=>release(true));window.addEventListener('pagehide',()=>release(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)release(true)});
 function mount(container,{toggle,onToggle,description}={}){
  controls=new Map();single=null;if(selected&&!getZones().includes(selected))selected=null;if(forced&&!getZones().some(z=>z.key===forced))forced='';const wrap=el('section');wrap.className=ui.panelClass||'face-zone-panel';const title=el('h3',names.title);wrap.append(title);
  if(toggle){const b=el('button',names.toggle+' · '+(enabled()?'ON':'OFF'));b.type='button';b.setAttribute('aria-pressed',String(enabled()));b.onclick=()=>{release();onToggle();b.textContent=names.toggle+' · '+(enabled()?'ON':'OFF');b.setAttribute('aria-pressed',String(enabled()));sync()};wrap.append(b)}
  wrap.append(el('p',description||'Colour marks the compact facial grab point, not the wider morph influence. Hover or touch a coloured feature and drag left/right. Drag background to orbit; switch off for unrestricted view gestures. Each gesture is one edit. Choose a zone to disambiguate nearby features.'));
  mapButton=el('button');mapButton.type='button';mapButton.onclick=()=>{mapVisible=!mapVisible;sync()};wrap.append(mapButton);
  oppositeButton=null;if(facial){oppositeButton=el('button');oppositeButton.type='button';oppositeButton.onclick=()=>{release();opposite=!opposite;sync()};wrap.append(oppositeButton);wrap.append(el('p','Negative values lower brows and mouth corners, open eyelids and more. Existing negative values can recover toward neutral even when OFF. Mouth opening cannot extend below neutral.'))}
  const select=el('select');select.setAttribute('aria-label',names.picker);select.append(new Option(names.auto,''));for(const z of getZones())select.append(new Option(z.label,z.key));select.value=forced;select.onchange=()=>{forced=select.value;const z=getZones().find(z=>z.key===forced);if(z){selected=z;sync();show(z)}else show(null)};wrap.append(select);
  if(ui.singleSlider){const row=el('label');row.className='face-zone-row';const label=el('span'),out=el('output'),input=el('input');input.type='range';input.min='0';input.max='100';input.step='1';input.setAttribute('aria-label','Direct shape strength');row.append(label,out,input);wrap.append(row);single={label,out,input};
   const get=()=>selected||getZones()[0];
   row.addEventListener('pointerenter',()=>{if(get())show(get())});row.addEventListener('pointerleave',()=>{if(!slider)show(null)});
   input.addEventListener('pointerdown',()=>{cancelSlider();slider=start(get());show(get())});input.addEventListener('keydown',()=>{if(!slider)slider=start(get())});input.addEventListener('input',()=>{if(!slider)slider=start(get());apply(slider,+input.value/100)});input.addEventListener('change',()=>cancelSlider());input.addEventListener('pointerup',()=>cancelSlider());input.addEventListener('pointercancel',()=>cancelSlider(true));input.addEventListener('blur',()=>cancelSlider());
   container.append(wrap);sync();return wrap;
  }
  const details=el('details');details.append(el('summary',names.sliders));for(const z of getZones()){
   const row=el('label');row.className='face-zone-row';const label=el('span',z.label),out=el('output'),input=el('input');input.type='range';input.min='0';input.max='100';input.step='1';input.setAttribute('aria-label',z.label);const swatch=el('span');swatch.className='face-zone-swatch';swatch.style.backgroundColor=colorOf(z);label.prepend(swatch);row.append(label,out,input);details.append(row);controls.set(z,{row,input,out});
   row.addEventListener('pointerenter',()=>show(z));row.addEventListener('pointerleave',()=>{if(!slider)show(null)});
   input.addEventListener('pointerdown',()=>{cancelSlider();slider=start(z);show(z)});input.addEventListener('keydown',()=>{if(!slider)slider=start(z)});
   input.addEventListener('input',()=>{if(!slider)slider=start(z);apply(slider,+input.value/100)});
   input.addEventListener('change',()=>cancelSlider());input.addEventListener('pointerup',()=>cancelSlider());input.addEventListener('pointercancel',()=>cancelSlider(true));input.addEventListener('blur',()=>cancelSlider());
  }wrap.append(details);container.append(wrap);sync();return wrap
 }
 return {mount,sync,release,selectedZone:()=>selected||getZones()[0],highlightZone:z=>{if(!stroke&&!slider&&enabled())show(z)},active:()=>!!stroke||!!slider};
}
