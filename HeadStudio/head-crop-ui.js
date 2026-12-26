// Full-source, non-destructive head alignment. Existing square crop parameters
// remain authoritative for GLR; the large editor commits only on Apply.
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
export function cropDrag(crop,dx,dy,w,h){
 if(![crop.x,crop.y,crop.size,dx,dy,w,h].every(Number.isFinite)||w<=0||h<=0)throw Error('Invalid crop drag.');
 return {...crop,x:clamp(crop.x+dx/w,0,1),y:clamp(crop.y+dy/h,0,1)};
}
const el=(tag,text,cls)=>{let e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
export function openHeadCrop({view,onApply,onClose}){
 const dialog=el('dialog',null,'head-crop-dialog'),tools=el('div',null,'head-crop-tools'),label=el('label','Crop size '),size=el('input'),out=el('output'),apply=el('button','Use crop','accent'),cancel=el('button','Cancel'),stage=el('div',null,'head-crop-stage'),canvas=el('canvas');
 canvas.width=view.image.width;canvas.height=view.image.height;canvas.setAttribute('aria-label','Drag the head crop square');
 size.type='range';size.min='.28';size.max='1.3';size.step='.005';size.value=view.size;size.setAttribute('aria-label','Large head crop size');label.append(size,out);tools.append(label,apply,cancel);stage.append(canvas);dialog.append(el('h2','Align face crop'),el('p','Drag the square over the entire face, including forehead and chin. Adjust its size. Cancel keeps the previous fitted head and crop.'),tools,stage);
 document.body.append(dialog);let draft={x:view.x,y:view.y,size:view.size},pointer=null,last=null,closed=false;
 const ctx=canvas.getContext('2d');
 function draw(){
  const w=canvas.width,h=canvas.height,side=draft.size*Math.max(w,h),x=draft.x*w-side/2,y=draft.y*h-side/2,scale=Math.max(1,w/Math.max(1,canvas.clientWidth));
  ctx.fillStyle='#777';ctx.fillRect(0,0,w,h);ctx.drawImage(view.image,0,0);ctx.fillStyle='#10161ba8';ctx.fillRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(x,y,side,side);ctx.clip();ctx.fillStyle='#777';ctx.fillRect(0,0,w,h);ctx.drawImage(view.image,0,0);ctx.restore();ctx.lineWidth=2.5*scale;ctx.strokeStyle='#74e3a8';ctx.strokeRect(x,y,side,side);ctx.beginPath();ctx.moveTo(draft.x*w-8*scale,draft.y*h);ctx.lineTo(draft.x*w+8*scale,draft.y*h);ctx.moveTo(draft.x*w,draft.y*h-8*scale);ctx.lineTo(draft.x*w,draft.y*h+8*scale);ctx.stroke();out.value=Math.round(draft.size*100)+'%';
 }
 function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}}
 canvas.addEventListener('pointerdown',e=>{if(pointer!==null)return;e.preventDefault();pointer=e.pointerId;last=point(e);canvas.setPointerCapture?.(pointer)});
 canvas.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;e.preventDefault();const p=point(e);draft=cropDrag(draft,p.x-last.x,p.y-last.y,canvas.width,canvas.height);last=p;draw()});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(e.pointerId===pointer){pointer=null;last=null}});
 size.oninput=()=>{draft.size=+size.value;draw()};
 function finish(){if(closed)return;closed=true;observer.disconnect();dialog.remove();onClose?.()}
 cancel.onclick=finish;dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});apply.onclick=()=>{onApply({...draft});finish()};const observer=new ResizeObserver(draw);observer.observe(canvas);dialog.showModal();draw();return finish;
}
