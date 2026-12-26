// Touch-first, local draft-only silhouette painting. No photo or mask is saved
// to the project. Validation/Apply uses the same feature extraction owner.
import {validateEditedMask,hasExteriorAlpha} from './physique-mask.js?v=P17.0';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
export function paintMaskStroke(mask,w,h,a,b,radius,value){
 const r=Math.max(1,radius),dx=b.x-a.x,dy=b.y-a.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(1,r*.35)));let changed=false;
 for(let j=0;j<=n;j++){const t=j/n,cx=a.x+dx*t,cy=a.y+dy*t;
  for(let y=Math.max(0,Math.ceil(cy-r));y<=Math.min(h-1,Math.floor(cy+r));y++)for(let x=Math.max(0,Math.ceil(cx-r));x<=Math.min(w-1,Math.floor(cx+r));x++){
   const i=y*w+x;if((x-cx)**2+(y-cy)**2<=r*r&&mask[i]!==value){mask[i]=value;changed=true}
  }
 }
 return changed;
}
export function openMaskEditor({name,pixels,mask,onApply,onClose}){
 const w=pixels.width,h=pixels.height,alpha=hasExteriorAlpha(pixels.data,w,h),original=mask?.mask.slice()??new Uint8Array(w*h);
 let draft=original.slice(),mode=1,active=null,last=null,start=null,changed=false,hover=null,frame=0,finished=false,undo=[],redo=[];
 const dialog=el('dialog',null,'mask-editor-dialog'),bar=el('div',null,'mask-editor-bar'),heading=el('h2',name+' silhouette editor'),canvas=el('canvas'),holder=el('div',null,'mask-editor-holder');
 canvas.width=w;canvas.height=h;canvas.setAttribute('aria-label',name+' silhouette paint canvas');canvas.style.setProperty('--mask-aspect',String(w/h));
 const status=el('p','Paint missing figure parts green; erase background. Changes are private to this reference until Use corrected silhouette.','mask-editor-status');status.setAttribute('role','status');
 const add=el('button','Add'),erase=el('button','Erase'),view=el('button','Photo / pan'),undoButton=el('button','Undo stroke'),redoButton=el('button','Redo stroke'),reset=el('button','Reset draft'),cancel=el('button','Cancel'),apply=el('button','Use corrected silhouette','accent');
 const radius=el('input');radius.type='range';radius.min=1;radius.max=12;radius.value=3;radius.setAttribute('aria-label','Mask brush radius');
 const zoom=el('input');zoom.type='range';zoom.min=100;zoom.max=250;zoom.value=100;zoom.setAttribute('aria-label','Mask editor zoom');
 const label=(t,c)=>{let l=el('label',t);l.append(c);return l};let photoOnly=false;
 bar.append(add,erase,label('Brush size',radius),label('Zoom',zoom),view,undoButton,redoButton,reset);
 const footer=el('div',null,'mask-editor-footer');footer.append(cancel,apply);holder.append(canvas);dialog.append(heading,bar,holder,status,footer);
 const ctx=canvas.getContext('2d'),out=ctx.createImageData(w,h),d=pixels.data;const brush=()=>Math.max(1,Math.round(h*(+radius.value)/200));
 function updateButtons(){add.classList.toggle('accent',mode===1);erase.classList.toggle('accent',mode===0);add.setAttribute('aria-pressed',mode===1);erase.setAttribute('aria-pressed',mode===0);undoButton.disabled=!undo.length||active!==null;redoButton.disabled=!redo.length||active!==null;apply.disabled=active!==null;reset.disabled=active!==null}
 function render(){frame=0;for(let i=0;i<draft.length;i++){const k=i*4,a=d[k+3]/255;let r=d[k]*a+32*(1-a),g=d[k+1]*a+36*(1-a),b=d[k+2]*a+42*(1-a);if(draft[i]&&!photoOnly){let x=i%w,y=(i/w)|0,edge=x===0||x===w-1||y===0||y===h-1||!draft[i-1]||!draft[i+1]||!draft[i-w]||!draft[i+w];if(edge){r=94;g=244;b=159}else{r=r*.7+20;g=g*.7+68;b=b*.7+44}}out.data.set([r,g,b,255],k)}ctx.putImageData(out,0,0);
  if(hover&&!photoOnly){ctx.beginPath();ctx.arc(hover.x,hover.y,brush(),0,Math.PI*2);ctx.strokeStyle=mode?'#e1fff0':'#ffb3ae';ctx.lineWidth=Math.max(1,h/500);ctx.stroke()}
 }
 function redraw(){if(!frame)frame=requestAnimationFrame(render)}
 function history(before){undo.push(before);if(undo.length>20)undo.shift();redo.length=0;updateButtons()}
 function point(e){const b=canvas.getBoundingClientRect();return{x:Math.max(0,Math.min(w-1,(e.clientX-b.left)*w/b.width)),y:Math.max(0,Math.min(h-1,(e.clientY-b.top)*h/b.height))}}
 function end(e){if(active===null||e&&e.pointerId!==active)return;const id=active;active=null;if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);if(changed)history(start);start=null;last=null;changed=false;hover=null;updateButtons();redraw()}
 canvas.addEventListener('pointerdown',e=>{if(active!==null||photoOnly||e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();active=e.pointerId;canvas.setPointerCapture(active);start=draft.slice();last=point(e);hover=last;changed=paintMaskStroke(draft,w,h,last,last,brush(),mode);updateButtons();redraw()});
 canvas.addEventListener('pointermove',e=>{if(active===null){if(e.pointerType==='mouse'||e.pointerType==='pen'){hover=point(e);redraw()}return}if(e.pointerId!==active)return;e.preventDefault();const p=point(e);changed=paintMaskStroke(draft,w,h,last,p,brush(),mode)||changed;hover=last=p;redraw()});
 canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);canvas.addEventListener('pointerleave',()=>{if(active===null){hover=null;redraw()}});
 add.onclick=()=>{mode=1;photoOnly=false;canvas.style.touchAction='none';view.textContent='Photo / pan';updateButtons();redraw()};erase.onclick=()=>{mode=0;photoOnly=false;canvas.style.touchAction='none';view.textContent='Photo / pan';updateButtons();redraw()};
 radius.oninput=()=>{if(!hover)hover={x:w/2,y:h/2};redraw()};
 function resize(){canvas.style.width='min('+zoom.value+'%, '+((+zoom.value/100)*56*w/h)+'dvh)';canvas.style.maxWidth='none';canvas.style.height='auto'}
 zoom.oninput=resize;
 view.onclick=()=>{if(active!==null)return;photoOnly=!photoOnly;canvas.style.touchAction=photoOnly?'pan-x pan-y':'none';view.textContent=photoOnly?'Show mask':'Photo / pan';redraw()};
 undoButton.onclick=()=>{if(undo.length){redo.push(draft);draft=undo.pop();updateButtons();redraw()}};redoButton.onclick=()=>{if(redo.length){undo.push(draft);draft=redo.pop();updateButtons();redraw()}};
 reset.onclick=()=>{history(draft);draft=original.slice();status.textContent='Draft reset to the mask at editor entry.';redraw()};
 function finish(){if(finished)return;finished=true;end();if(frame)cancelAnimationFrame(frame);dialog.close();dialog.remove();onClose?.()}
 cancel.onclick=finish;dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});apply.onclick=()=>{try{const corrected=validateEditedMask(draft,w,h,alpha);finish();onApply(corrected)}catch(e){status.textContent=e.message}};
 document.body.append(dialog);dialog.showModal();resize();updateButtons();render();return finish;
}
