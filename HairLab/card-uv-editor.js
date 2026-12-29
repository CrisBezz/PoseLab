import {tileFor} from './appearance.js?v=H4.0';
import {validateUVRect} from './card-materials.js?v=H37.0';
// Drag the actual shared PNG to define a rectangle; numeric edges allow fine
// correction. Apply is explicit and one history transaction for any scope.
export function createCardUVEditor({assign}){
 const $=id=>document.getElementById(id),canvas=$('cardUVCanvas'),ctx=canvas.getContext('2d'),scope=$('cardUVScope'),fields=['cardUVLeft','cardUVTop','cardUVRight','cardUVBottom'].map($);
 let source=null,pixels=null,state=null,key='',draft=[0,0,256,512],drag=null,locked=false;
 const tileRect=g=>{const t=tileFor(g);return [t*256,0,(t+1)*256,512]};
 function draw(){
  if(pixels&&source){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);}
  const [x,y,X,Y]=draft.map(v=>v/2);ctx.strokeStyle='#ffde86';ctx.lineWidth=2;ctx.strokeRect(x,y,X-x,Y-y);
  ctx.fillStyle='#ffde86';for(const a of [x,X])for(const b of [y,Y])ctx.fillRect(a-3,b-3,6,6);
 }
 function setRect(rect){draft=rect.slice();fields.forEach((el,i)=>el.value=draft[i]);draw()}
 function point(e){const r=canvas.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(1024,(e.clientX-r.left)/r.width*1024))),Math.round(Math.max(0,Math.min(512,(e.clientY-r.top)/r.height*512)))]}
 canvas.addEventListener('pointerdown',e=>{
  if(locked||drag)return;drag={id:e.pointerId,start:point(e),before:draft.slice()};canvas.setPointerCapture(e.pointerId);e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const [x,y]=drag.start,[X,Y]=point(e);
  if(Math.abs(X-x)>=4&&Math.abs(Y-y)>=4)setRect([Math.min(x,X),Math.min(y,Y),Math.max(x,X),Math.max(y,Y)]);
 });
 const finish=e=>{if(drag?.id!==e.pointerId)return;if(e.type==='pointercancel')setRect(drag.before);drag=null};
 canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);canvas.addEventListener('lostpointercapture',finish);
 for(const field of fields)field.addEventListener('change',()=>{try{setRect(validateUVRect(fields.map(x=>+x.value)))}catch{setRect(draft)}});
 $('cardUVApply').onclick=()=>{if(!locked)assign(scope.value,validateUVRect(draft))};
 $('cardUVReset').onclick=()=>{if(!locked)assign(scope.value,null)};
 scope.onchange=()=>{key='';if(state)sync(state)};
 function sync(next){
  state=next;source=next.source;const changed=pixels!==next.pixels;pixels=next.pixels;
  const target=next.guides.filter(g=>!next.hidden.includes(g.group)&&(scope.value==='all'||scope.value==='layer'&&g.group===next.group||scope.value==='selected'&&g.id===next.selected));
  const isNew=scope.value==='selected'&&next.selected===null,cards=target.map(g=>next.regions[g.id]??null),base=isNew?next.defaultRect:cards[0]??null;
  const first=isNew?(next.defaultRect??tileRect({id:1,tile:next.style.tile})):base??(target.length?tileRect(target[0]):[0,0,256,512]);
  const sig=JSON.stringify([scope.value,next.group,next.selected,target.map(g=>g.id),cards,next.defaultRect,first]);
  if(sig!==key){key=sig;setRect(first)}else if(changed)draw();
  locked=next.locked||(!isNew&&!target.length);
  $('cardUVStatus').textContent=isNew?(next.defaultRect?'New-guide custom region':'New guides use bands'):(target.length?target.length+' visible cards · '+(cards.filter(Boolean).length)+' custom regions':'No visible cards in scope');
  canvas.style.opacity=locked?.5:1;$('cardUVApply').disabled=$('cardUVReset').disabled=locked;for(const el of fields)el.disabled=locked;
 }
 return {sync};
}
