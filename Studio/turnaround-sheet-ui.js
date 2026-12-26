import {cropRect,cropPixels} from './turnaround-sheet.js?v=P20.0';
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
const defaultNames=['Front','Side','View 3','View 4'],colors=['#67cdfa','#f4bb69','#d7a0ff','#86e4ac','#ff8ca8'];
export function openTurnaroundSheet({pixels,onApply,onClose,names=defaultNames,maxSize=768,heading='Split turnaround sheet',instructions='Drag around each full figure using finger or Pencil. Assign Front, Side and optional other views. Leave a little background or use an already transparent crop; only assigned slots will change.'}){
 if(!Array.isArray(names)||!names.length||names.length>5)throw Error('Choose one to five reference slots.');
 const d=el('dialog',null,'turnaround-sheet-dialog'),c=el('canvas'),source=el('canvas');c.width=source.width=pixels.width;c.height=source.height=pixels.height;
 source.getContext('2d').putImageData(pixels,0,0);c.setAttribute('aria-label','Draw a reference crop on the turnaround sheet');
 const selection=el('select');selection.setAttribute('aria-label','Assign crop to reference');for(let i=0;i<names.length;i++)selection.append(new Option(names[i],i));
 const tools=el('div',null,'turnaround-sheet-controls'),assign=el('button','Assign crop','accent'),remove=el('button','Remove selected crop'),apply=el('button','Use selected references','accent'),cancel=el('button','Cancel'),info=el('p','Draw a rectangle around one complete view, then Assign crop.','sheet-info'),counter=el('p',null,'sheet-info'),stage=el('div',null,'sheet-stage');
 const slots=new Map();let draft=null,start=null,pointer=null,closed=false;
 const ctx=c.getContext('2d'),slot=()=>+selection.value;
 function render(){
  ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#121a22';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,0,0);
  const sc=Math.max(1,pixels.width/Math.max(1,c.clientWidth));ctx.lineWidth=2.5*sc;ctx.font='bold '+Math.round(15*sc)+'px sans-serif';
  function rectangle(r,color,label,dashed=false){ctx.strokeStyle=color;ctx.setLineDash(dashed?[8*sc,5*sc]:[]);ctx.strokeRect(r.x+sc,r.y+sc,r.w-2*sc,r.h-2*sc);ctx.setLineDash([]);const tw=ctx.measureText(label).width+12*sc;ctx.fillStyle=color;ctx.fillRect(r.x,r.y,tw,24*sc);ctx.fillStyle='#121a22';ctx.fillText(label,r.x+6*sc,r.y+17*sc)}
  for(const [i,r] of slots)rectangle(r,colors[i],names[i]);
  if(draft)rectangle(draft,'#ffffff','Crop',true);
  assign.disabled=!draft;remove.disabled=!slots.has(slot());apply.disabled=!slots.size;counter.textContent=slots.size?Array.from(slots.keys()).sort().map(i=>names[i]).join(' · ')+' ready':'No reference crops assigned';
 }
 function point(e){const r=c.getBoundingClientRect();return {x:Math.min(c.width,Math.max(0,(e.clientX-r.left)*c.width/r.width)),y:Math.min(c.height,Math.max(0,(e.clientY-r.top)*c.height/r.height))}}
 c.addEventListener('pointerdown',e=>{if(pointer!==null)return;e.preventDefault();pointer=e.pointerId;start=point(e);draft=null;c.setPointerCapture?.(pointer);render()});
 c.addEventListener('pointermove',e=>{if(pointer!==e.pointerId||!start)return;e.preventDefault();draft=cropRect(start,point(e),c.width,c.height);render()});
 c.addEventListener('pointerup',e=>{if(pointer!==e.pointerId)return;draft=cropRect(start,point(e),c.width,c.height);start=null;pointer=null;render()});
 for(const event of ['pointercancel','lostpointercapture'])c.addEventListener(event,e=>{if(pointer===e.pointerId){start=null;pointer=null;draft=null;render()}});
 assign.onclick=()=>{if(!draft)return;slots.set(slot(),draft);draft=null;info.textContent=names[slot()]+' assigned. Draw another complete view or use selected references.';const next=names.findIndex((_,i)=>!slots.has(i));if(next>=0)selection.value=next;render()};
 selection.onchange=()=>{draft=null;render()};remove.onclick=()=>{slots.delete(slot());draft=null;render()};
 function finish(){if(closed)return;closed=true;observer.disconnect();d.remove();onClose?.()}
 cancel.onclick=finish;d.addEventListener('cancel',e=>{e.preventDefault();finish()});
 apply.onclick=()=>{if(!slots.size)return;try{const out=Array.from(slots.entries()).map(([index,r])=>{const crop=cropPixels(pixels,r),raw=el('canvas');raw.width=crop.width;raw.height=crop.height;raw.getContext('2d').putImageData(new ImageData(crop.data,crop.width,crop.height),0,0);const scale=Math.min(1,maxSize/Math.max(crop.width,crop.height)),final=el('canvas');final.width=Math.round(crop.width*scale);final.height=Math.round(crop.height*scale);const fc=final.getContext('2d');fc.drawImage(raw,0,0,final.width,final.height);return {index,pixels:fc.getImageData(0,0,final.width,final.height)}});onApply(out);finish()}catch(e){info.textContent=e.message}};
 tools.append(selection,assign,remove,cancel,apply);stage.append(c);d.append(el('h2',heading),el('p',instructions),tools,info,stage,counter);document.body.append(d);const observer=new ResizeObserver(render);observer.observe(c);d.showModal();render();return finish;
}
