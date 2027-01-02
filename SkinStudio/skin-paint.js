// Non-destructive UV paint layer for Skin Studio. The immutable source image remains
// authoritative; strokes are normalized UV dabs, never edits to GNM geometry.
export const PAINT_LIMITS=Object.freeze({strokes:100,points:15000,minRadius:.001,maxRadius:.075});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function canvas(n){const c=document.createElement('canvas');c.width=c.height=n;return c}
function paintDab(c,s,x,y,r){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,s.color);g.addColorStop(.25,s.color);g.addColorStop(1,s.color+'00');c.globalAlpha=s.opacity;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=1}
function validColor(s){return /^#[0-9a-f]{6}$/i.test(s)}
export function validateStroke(s){
 if(!s||!validColor(s.color)||!Number.isFinite(s.radius)||s.radius<PAINT_LIMITS.minRadius||s.radius>PAINT_LIMITS.maxRadius||!Number.isFinite(s.opacity)||s.opacity<.01||s.opacity>1||!Array.isArray(s.points)||s.points.length<1||s.points.length>PAINT_LIMITS.points||s.points.some(p=>!Array.isArray(p)||p.length!==2||p.some(x=>!Number.isFinite(x)||x<0||x>1)))throw Error('Invalid skin paint stroke.');
 return {color:s.color,radius:s.radius,opacity:s.opacity,points:s.points.map(p=>p.slice())}
}
// S2.1/S2.2 correct source pixels, not the canonical UV atlas. These exact
// S2.0/S2.1 hashes are the only prior sources that may migrate by replaying their UV
// strokes on the repaired SAME variant/preset; unrelated maps still refuse.
const PREVIOUS_VITRUVIAN=Object.freeze({
 'body:vitruvian:':Object.freeze(['f3936d76ba7a67fcf3da847d22e0741f4ea2e67284031548b488befc348c4e54','a4ae3d83c9404e31388739ba5ec18d2e0ce8764326064277b89237c515c50b0f']),
 'head:vitruvian:':Object.freeze(['06d2bf2601b09ec429c6d79db1829f7b136852c7ffe040c8868bebce60961d5c','df9f21e4d0d348ab0d3e1b454ffd859a0e50f7f416624a0018d5ff0537161de0'])
});
export function parsePaintFile(value,sourceKey,size){
 const prefix=typeof sourceKey==='string'?Object.keys(PREVIOUS_VITRUVIAN).find(k=>sourceKey.startsWith(k)&&/^[0-9a-f]{64}$/.test(sourceKey.slice(k.length))):null;
 const migrated=!!(value&&prefix&&size===4096&&value.source!==sourceKey&&PREVIOUS_VITRUVIAN[prefix].some(sha=>value.source===prefix+sha));
 if(!value||value.format!=='PoseLab skin paint layer'||value.version!==1||(value.source!==sourceKey&&!migrated)||value.size!==size||!Number.isFinite(value.opacity)||value.opacity<0||value.opacity>1||!Array.isArray(value.strokes)||value.strokes.length>PAINT_LIMITS.strokes)throw Error('Paint file does not match this skin atlas.');
 const strokes=value.strokes.map(validateStroke);
 if(strokes.reduce((n,s)=>n+s.points.length,0)>PAINT_LIMITS.points)throw Error('Paint file exceeds the supported stroke budget.');
 const tone=value.tone??{color:'#d9ac8c',strength:0};
 if(!validColor(tone.color)||!Number.isFinite(tone.strength)||tone.strength<0||tone.strength>1)throw Error('Invalid skin tone adjustment.');
 return {strokes,opacity:value.opacity,tone:{...tone},migrated};
}
// Material archives carry source-bound stroke journals, not composited copies.
// The current variant and each exact embedded map's hash determine binding.
export function validateMaterialEdits(edits,keys,size){
 if(!edits)return null;
 if(edits.format!=='PoseLab editable skin material'||edits.version!==1||!edits.layers||Object.keys(edits.layers).some(k=>!['color','roughness'].includes(k)))throw Error('Invalid editable material journal.');
 const result={};for(const [k,value] of Object.entries(edits.layers)){const x=parsePaintFile(value,keys[k],size);if(k==='roughness'&&(x.tone.strength||x.strokes.some(s=>s.color.slice(1,3)!==s.color.slice(3,5)||s.color.slice(1,3)!==s.color.slice(5,7))))throw Error('Invalid greyscale roughness layer.');result[k]=x}return result
}
export class SkinPaintLayer{
 constructor(source,previewMax=8192){
  const n=source.naturalWidth||source.width;
  if(![2048,4096,8192].includes(n)||(source.naturalHeight||source.height)!==n)throw Error('Unsupported skin atlas size.');
  this.source=source;this.cachedBytes=null;this.fullSize=n;this.size=Math.min(n,previewMax);this.strokes=[];this.redoStack=[];this.active=null;this.opacity=1;this.tone={color:'#d9ac8c',strength:0};
  // One overlay and one composed canvas. No full-resolution copies per Undo.
  // The actual baked resolution is preserved, not a scaled-up preview.
  this.overlay=canvas(this.size);this.output=canvas(this.size);this.ctx=this.overlay.getContext('2d');this.out=this.output.getContext('2d');this.compose();
 }
 get hasEdits(){return this.strokes.length>0||!!this.active||this.tone.strength>0}
 get count(){return this.strokes.length}
 get pointCount(){return this.strokes.reduce((a,s)=>a+s.points.length,0)+(this.active?.points.length||0)}
 begin({color,radius,opacity},uv){
  if(this.active)throw Error('A stroke is already active.');
  if(this.strokes.length>=PAINT_LIMITS.strokes||this.pointCount>=PAINT_LIMITS.points)throw Error('Paint layer limit reached. Save the maps or undo a stroke.');
  this.active=validateStroke({color,radius,opacity,points:[uv]});
  this.dab(this.active,uv);this.compose();
 }
 dab(s,[u,v]){
  const n=this.size;paintDab(this.ctx,s,u*n,(1-v)*n,s.radius*n);
 }
 extend(uv){
  const s=this.active;if(!s||!uv||uv.length!==2||uv.some(x=>!Number.isFinite(x)||x<0||x>1))return false;
  const old=s.points.at(-1),d=Math.hypot(uv[0]-old[0],uv[1]-old[1]);if(d<s.radius*.25)return false;
  // Never draw an interpolated stripe over a UV seam or a distant island.
  let k=d>s.radius*4?1:Math.max(1,Math.ceil(d/(s.radius*.5)));
  k=Math.min(k,PAINT_LIMITS.points-this.pointCount);if(k<=0)return false;
  for(let i=1;i<=k;i++){const p=k===1?uv:[old[0]+(uv[0]-old[0])*i/k,old[1]+(uv[1]-old[1])*i/k];s.points.push(p.slice());this.dab(s,p)}
  this.compose();return true;
 }
 end(){if(!this.active)return false;this.strokes.push(this.active);this.active=null;this.redoStack.length=0;return true}
 cancel(){if(!this.active)return false;this.active=null;this.rebuild();return true}
 rebuild(){this.ctx.clearRect(0,0,this.size,this.size);for(const s of this.strokes)for(const p of s.points)this.dab(s,p);this.compose()}
 compose(){this.cachedBytes=null;this.out.clearRect(0,0,this.size,this.size);this.out.globalAlpha=1;this.out.drawImage(this.source,0,0,this.size,this.size);if(this.tone.strength>0){this.out.globalCompositeOperation='multiply';this.out.globalAlpha=this.tone.strength;this.out.fillStyle=this.tone.color;this.out.fillRect(0,0,this.size,this.size);this.out.globalCompositeOperation='source-over'}this.out.globalAlpha=this.opacity;this.out.drawImage(this.overlay,0,0);this.out.globalAlpha=1}
 setTone(color,strength){if(!validColor(color)||!Number.isFinite(strength))throw Error('Invalid skin tone adjustment.');this.tone={color,strength:clamp(strength,0,1)};this.compose()}
 setOpacity(value){if(!Number.isFinite(value))throw Error('Invalid layer opacity.');this.opacity=clamp(value,0,1);this.compose()}
 undo(){if(this.active||!this.strokes.length)return false;this.redoStack.push(this.strokes.pop());this.rebuild();return true}
 redo(){if(this.active||!this.redoStack.length)return false;this.strokes.push(this.redoStack.pop());this.rebuild();return true}
 async bytes(){
  if(this.active)throw Error('Finish the current paint stroke before export.');
  if(this.cachedBytes)return this.cachedBytes;
  const encode=async c=>new Uint8Array(await new Promise((resolve,reject)=>c.toBlob(async b=>{if(!b)return reject(Error('Could not bake the paint layer.'));try{resolve(await b.arrayBuffer())}catch(e){reject(e)}},'image/png')));
  if(this.size===this.fullSize)return this.cachedBytes=await encode(this.output);
  // 4K roughness: exact-resolution redraw in 512-row stripes, one full output
  // plus a small overlay rather than two additional full-size 4K canvases.
  const n=this.fullSize,output=canvas(n),out=output.getContext('2d'),overlay=document.createElement('canvas');overlay.width=n;overlay.height=512;const c=overlay.getContext('2d');
  try{out.drawImage(this.source,0,0,n,n);out.globalAlpha=this.opacity;
   for(let top=0;top<n;top+=512){c.clearRect(0,0,n,512);
    for(const s of this.strokes){const r=s.radius*n;
     for(const [u,v] of s.points){const x=u*n,y=(1-v)*n-top;if(y+r<0||y-r>512)continue;
      paintDab(c,s,x,y,r);
     }c.globalAlpha=1;
    }out.drawImage(overlay,0,top);
   }return this.cachedBytes=await encode(output)
  }finally{overlay.width=overlay.height=output.width=output.height=1}
 }
 release(){this.overlay.width=this.overlay.height=this.output.width=this.output.height=1;this.source=null;this.cachedBytes=null;this.active=null;this.strokes=[];this.redoStack=[]}
}

// The application supplies its existing renderer, raycastable mesh and PBR
// material. Finger navigation is untouched. Pencil/mouse owns only a hit on
// the Skin material (not eyes, corneas, tongue or oral regions).
export function mountSkinPaint({T,element,getMesh,getCamera,getMaterial,getImage,getBaseTexture,getRoughnessSourceKey,isRelief,getSourceKey,isReady,draw,status,mount}){
 let layer=null,texture=null,original=null,pointer=null,enabled=false,scheduled=false,channel='color';
 const stored={color:{layer:null,texture:null,original:null},roughness:{layer:null,texture:null,original:null}};
 const slot=()=>channel==='color'?'map':'roughnessMap';
 const allEdited=()=>!!layer?.hasEdits||Object.values(stored).some(s=>s.layer?.hasEdits);
 const sourceKey=()=>channel==='color'?getSourceKey():getRoughnessSourceKey();
 const stash=()=>{stored[channel]={layer,texture,original}};
 const take=()=>{({layer,texture,original}=stored[channel])};
 const gray=v=>{const h=Math.round(v*255).toString(16).padStart(2,'0');return '#'+h.repeat(3)};
 const ray=new T.Raycaster(),ndc=new T.Vector2();
 const section=document.createElement('section');section.id='skinPaint';section.innerHTML=`
 <h2>04 · Skin colour & paint</h2><label class="inline">Paint channel <select id="skinPaintChannel"><option value="color">Colour</option><option value="roughness">Roughness</option></select></label><div id="skinToneControls"><label class="inline">Skin tone tint <input id="skinToneColor" type="color" value="#d9ac8c" aria-label="Skin tone tint"></label>
 <label class="slider">Tint strength <output id="skinToneStrengthOut">0%</output><input id="skinToneStrength" type="range" min="0" max="1" step=".05" value="0"></label></div><button id="skinPaintMode" aria-pressed="false">Paint on model</button>
 <p class="muted">Pencil or mouse paints; finger rotates. Independent editable colour and roughness layers preserve source maps. Roughness 4K uses a 2K live preview and exact-resolution bake. Avoid painting across UV seams.</p>
 <label id="skinColorControl" class="inline">Colour <input id="skinPaintColor" type="color" value="#a95747" aria-label="Paint colour"></label><label id="skinRoughControl" class="slider" hidden>Brush roughness <output id="skinRoughOut">60%</output><input id="skinRoughValue" type="range" min="0" max="1" step=".01" value=".6"></label>
 <label class="slider">Brush size <output id="skinPaintRadiusOut">2%</output><input id="skinPaintRadius" type="range" min=".003" max=".06" step=".001" value=".02"></label>
 <label class="slider">Brush opacity <output id="skinPaintFlowOut">45%</output><input id="skinPaintFlow" type="range" min=".05" max="1" step=".05" value=".45"></label>
 <label class="slider">Layer opacity <output id="skinPaintOpacityOut">100%</output><input id="skinPaintOpacity" type="range" min="0" max="1" step=".05" value="1"></label>
 <div class="row"><button id="skinPaintUndo" disabled>Undo paint</button><button id="skinPaintRedo" disabled>Redo paint</button></div>
 <button id="skinPaintClear" disabled>Clear paint layer</button><div class="row"><button id="skinPaintSave" disabled>Save layer</button><button id="skinPaintOpen">Open layer</button><input id="skinPaintFile" type="file" hidden></div><canvas id="skinPaintPreview" width="256" height="256" hidden aria-label="Edited skin atlas preview"></canvas>
 <p class="muted" id="skinPaintCount">No painted strokes. Exports bake colour when edited.</p>`;
 mount.before(section);const $=id=>section.querySelector('#'+id),preview=$('skinPaintPreview');
 const sync=()=>{$('skinPaintUndo').disabled=!layer?.strokes.length||pointer!==null;$('skinPaintRedo').disabled=!layer?.redoStack.length||pointer!==null;$('skinPaintClear').disabled=!layer;$('skinPaintSave').disabled=!layer?.hasEdits||pointer!==null;$('skinPaintCount').textContent=layer?layer.count+' strokes · '+layer.fullSize+'px '+channel+' atlas · export bakes layer':'No painted strokes. Exports bake '+channel+' when edited.'};
 const update=()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;if(layer&&texture){texture.needsUpdate=true;preview.hidden=false;preview.getContext('2d').clearRect(0,0,256,256);preview.getContext('2d').drawImage(layer.output,0,0,256,256)}draw();sync()})};
 const setEnabled=on=>{enabled=on;$('skinPaintMode').setAttribute('aria-pressed',String(on));$('skinPaintMode').textContent=on?'Done painting':'Paint on model';element.style.cursor=on?'crosshair':'';if(on)status('Paint mode: use Pencil or mouse on skin. Finger still moves the view.');};
 function ensure(){
  if(layer)return layer;
  const mat=getMaterial(),image=getImage(channel);if(!mat||!image)throw Error('Choose a skin first.');
  layer=new SkinPaintLayer(image,channel==='roughness'?2048:8192);layer.setOpacity(+$('skinPaintOpacity').value);original=getBaseTexture(channel);
  texture=new T.CanvasTexture(layer.output);texture.colorSpace=channel==='color'?T.SRGBColorSpace:T.NoColorSpace;texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;texture.anisotropy=original?.anisotropy??1;
  if(channel!=='color'||!isRelief())mat[slot()]=texture;mat.needsUpdate=true;return layer
 }
 function clear(){
  if(pointer!==null)finish(true);
  const mat=getMaterial();if(mat&&texture&&mat[slot()]===texture){mat[slot()]=original;mat.needsUpdate=true}
  texture?.dispose();layer?.release();layer=texture=original=null;stash();preview.hidden=true;$('skinToneStrength').value=0;$('skinToneStrengthOut').textContent='0%';setEnabled(false);sync();draw();
 }
 function hit(e){
  const mesh=getMesh(),camera=getCamera();if(!mesh||!camera)return null;
  const r=element.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
  ray.setFromCamera(ndc,camera);const h=ray.intersectObject(mesh,false)[0];
  return h&&h.uv&&h.face?.materialIndex===0?[clamp(h.uv.x,0,1),clamp(h.uv.y,0,1)]:null;
 }
 function own(e){e.preventDefault();e.stopImmediatePropagation()}
 function finish(cancel){
  if(pointer===null)return;const id=pointer;pointer=null;if(cancel)layer?.cancel();else layer?.end();if(element.hasPointerCapture(id))element.releasePointerCapture(id);update();
 }
 element.addEventListener('pointerdown',e=>{
  if(!enabled||pointer!==null||!isReady()||e.pointerType==='touch'||e.button!==0)return;
  const m=getMesh(),mat=getMaterial();
  if(!m||!mat||m.material[0]!==mat||!mat[slot()]||isRelief()&&channel==='color'){status('Return to the regular skin preview before painting.');return}
  const uv=hit(e);if(!uv)return;
  try{ensure().begin({color:channel==='roughness'?gray(+$('skinRoughValue').value):$('skinPaintColor').value,radius:+$('skinPaintRadius').value,opacity:+$('skinPaintFlow').value},uv);pointer=e.pointerId;own(e);element.setPointerCapture(pointer);update()}
  catch(error){status(error.message)}
 },true);
 element.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;own(e);const uv=hit(e);if(uv&&layer.extend(uv))update()},true);
 element.addEventListener('pointerup',e=>{if(e.pointerId!==pointer)return;own(e);finish(false)},true);
 element.addEventListener('pointercancel',e=>{if(e.pointerId!==pointer)return;own(e);finish(true)},true);
 element.addEventListener('lostpointercapture',e=>{if(e.pointerId===pointer)finish(true)},true);
 $('skinPaintMode').onclick=()=>{if(pointer!==null)finish(false);if(!isReady())return;setEnabled(!enabled)};
 for(const [id,out] of [['skinPaintRadius','skinPaintRadiusOut'],['skinPaintFlow','skinPaintFlowOut'],['skinPaintOpacity','skinPaintOpacityOut']])$(id).oninput=e=>{if(!isReady())return;$(out).textContent=Math.round(+e.target.value*100)+'%';if(id==='skinPaintOpacity'&&layer){layer.setOpacity(+e.target.value);update()}};
 const changeTone=()=>{if(!isReady()||channel!=='color')return;const strength=+$('skinToneStrength').value;$('skinToneStrengthOut').textContent=Math.round(strength*100)+'%';if(!layer&&!strength)return;try{ensure().setTone($('skinToneColor').value,strength);update()}catch(err){status(err.message)}};$('skinToneColor').oninput=changeTone;$('skinToneStrength').oninput=changeTone;
 $('skinPaintUndo').onclick=()=>{if(isReady()&&layer?.undo())update()};$('skinPaintRedo').onclick=()=>{if(isReady()&&layer?.redo())update()};
 $('skinPaintClear').onclick=()=>{if(!isReady())return;clear();status('Original skin '+channel+' restored.')};
 $('skinPaintSave').onclick=()=>{
  if(!isReady()||!layer?.hasEdits||layer.active)return;
  const value={format:'PoseLab skin paint layer',version:1,source:sourceKey(),size:layer.fullSize,opacity:layer.opacity,tone:layer.tone,strokes:layer.strokes};
  const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=channel==='color'?'SkinStudio.poseskin-paint':'SkinStudio-roughness.poseskin-paint';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  status('Editable paint layer saved. Original skin is unchanged.');
 };
 $('skinPaintOpen').onclick=()=>{if(!isReady())return;if(layer?.hasEdits){status('Save and clear the current paint layer before opening another.');return}$('skinPaintFile').click()};
 $('skinPaintFile').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file||!isReady())return;
  const key=sourceKey(),image=getImage(channel),size=image?.naturalWidth||image?.width;
  try{
   if(file.size>2_000_000)throw Error('Paint layer file exceeds 2 MB.');
   const next=parsePaintFile(JSON.parse(await file.text()),key,size);
   if(channel==='roughness'&&(next.tone.strength||next.strokes.some(s=>s.color.slice(1,3)!==s.color.slice(3,5)||s.color.slice(1,3)!==s.color.slice(5,7))))throw Error('Roughness layer strokes must be greyscale.');
   if(!isReady()||sourceKey()!==key||layer?.hasEdits)throw Error('Current skin or paint layer changed while opening.');
   ensure();layer.strokes=next.strokes;layer.redoStack=[];layer.opacity=next.opacity;layer.tone=next.tone;layer.rebuild();
   $('skinToneColor').value=next.tone.color;$('skinToneStrength').value=next.tone.strength;$('skinToneStrengthOut').textContent=Math.round(next.tone.strength*100)+'%';
   $('skinPaintOpacity').value=next.opacity;$('skinPaintOpacityOut').textContent=Math.round(next.opacity*100)+'%';update();status(next.migrated?'Editable paint layer restored on corrected Vitruvian base. Save again to update its source.':'Editable paint layer restored.');
  }catch(err){status(err.message)}
 };
 $('skinPaintChannel').onchange=()=>{
  if(!isReady()){$('skinPaintChannel').value=channel;return}
  if(pointer!==null)finish(false);setEnabled(false);stash();channel=$('skinPaintChannel').value;take();
  $('skinToneControls').hidden=channel!=='color';$('skinColorControl').hidden=channel!=='color';$('skinRoughControl').hidden=channel!=='roughness';$('skinPaintOpacity').value=layer?.opacity??1;$('skinPaintOpacityOut').textContent=Math.round(+(layer?.opacity??1)*100)+'%';
  if(channel==='color'){$('skinToneStrength').value=layer?.tone.strength??0;$('skinToneStrengthOut').textContent=Math.round((layer?.tone.strength??0)*100)+'%';if(layer)$('skinToneColor').value=layer.tone.color}
  preview.hidden=!layer;update();sync();status(channel==='roughness'?'Roughness edits control local shine: black is glossy, white is matte.':'Colour paint layer selected.');
 };
 $('skinRoughValue').oninput=e=>$('skinRoughOut').textContent=Math.round(+e.target.value*100)+'%';
 function clearAll(){const previous=channel;stash();for(const k of ['color','roughness']){channel=k;take();clear()}channel=previous;take();sync()}
 return {guardSwitch:()=>{stash();if(allEdited()){status('Save your edited maps first, then Clear paint layer before changing skin or body/head. Clear both channels if edited.');return false}clearAll();return true},
 async bakedMaps(maps){stash();let result=maps;for(const k of ['color','roughness']){const l=stored[k].layer;if(l?.hasEdits&&(l.opacity>0||l.tone.strength>0))result={...result,[k]:await l.bytes()}}return result},
 reattach:()=>{stash();const mat=getMaterial();if(!mat)return;for(const k of ['color','roughness']){const s=stored[k];if(s.layer&&s.texture){s.original=getBaseTexture(k);mat[k==='color'?'map':'roughnessMap']=(k==='color'&&isRelief())?null:s.texture;mat.needsUpdate=true}}take();update()},
 snapshot(keys){stash();const layers={};for(const k of ['color','roughness']){const l=stored[k].layer;if(l?.active)throw Error('Finish paint stroke before saving.');if(l?.hasEdits)layers[k]={format:'PoseLab skin paint layer',version:1,source:keys[k],size:l.fullSize,opacity:l.opacity,tone:{...l.tone},strokes:l.strokes.map(validateStroke)}}return {format:'PoseLab editable skin material',version:1,layers}},
 prepareLayers(edits,textures){const prepared={};try{for(const [k,x] of Object.entries(edits||{})){const l=new SkinPaintLayer(textures[k].image,k==='roughness'?2048:8192);prepared[k]={layer:l,original:textures[k],texture:null};l.strokes=x.strokes;l.opacity=x.opacity;l.tone=x.tone;l.rebuild();const t=new T.CanvasTexture(l.output);prepared[k].texture=t;t.colorSpace=k==='color'?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=textures[k].anisotropy}return prepared}catch(e){for(const p of Object.values(prepared)){p.layer.release();p.texture?.dispose()}throw e}},
 installLayers(prepared){stash();for(const k of ['color','roughness'])if(prepared[k])stored[k]=prepared[k];take();const mat=getMaterial();for(const k of ['color','roughness'])if(stored[k].texture){mat[k==='color'?'map':'roughnessMap']=(k==='color'&&isRelief())?null:stored[k].texture;mat.needsUpdate=true}if(channel==='color'){$('skinToneColor').value=layer?.tone.color??'#d9ac8c';$('skinToneStrength').value=layer?.tone.strength??0;$('skinToneStrengthOut').textContent=Math.round((layer?.tone.strength??0)*100)+'%'}$('skinPaintOpacity').value=layer?.opacity??1;$('skinPaintOpacityOut').textContent=Math.round((layer?.opacity??1)*100)+'%';preview.hidden=!layer;update();sync()},
 colorTexture:()=>channel==='color'?texture:stored.color.texture,clear:clearAll,hasEdits:()=>{stash();return allEdited()}};
}
