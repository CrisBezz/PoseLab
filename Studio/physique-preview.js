// Interpolate real GNM coefficients and guarded local fields, not vertices.
// The exact endpoints retain their original project-version metadata.
import {hasLocalShape,copyLocalShape,setLocalShape,LOCAL_COUNT} from './local-shape.js?v=P51.0';
import {isStylised,setStylised} from './shape-mode.js?v=P51.0';

export function copyPreviewIdentity(id){
 const a=Float32Array.from(id);setStylised(a,isStylised(id)||hasLocalShape(id));return copyLocalShape(a,id)
}
export function blendPhysiqueIdentity(from,target,t){
 if(from.length!==target.length||!Number.isFinite(t)||t<0||t>1)throw Error('Invalid physique preview strength.');
 if(t===0)return copyPreviewIdentity(from);
 if(t===1)return copyPreviewIdentity(target);
 const a=Float32Array.from(from,(v,i)=>v+(target[i]-v)*t);
 setStylised(a,isStylised(from)||isStylised(target)||hasLocalShape(from)||hasLocalShape(target));
 if(hasLocalShape(from)||hasLocalShape(target)){
  const local=Float32Array.from({length:LOCAL_COUNT},(_,i)=>(from.localShape?.[i]||0)*(1-t)+(target.localShape?.[i]||0)*t);setLocalShape(a,local)
 }
 return a
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
export function buildPhysiquePreviewPanel(panel,session,api){
 panel.append(el('h3','Inspect fitted physique'),el('p','0% shows your exact original character. 100% shows the fitted physique. Your current pose, root and expression remain unchanged. Orbit, pan or zoom to inspect from any angle.'));
 const row=el('div',null,'slider'),label=el('label','Fit strength'),out=el('output'),input=el('input');
 input.type='range';input.min=0;input.max=100;input.step=1;input.setAttribute('aria-label','Fit strength');
 row.append(label,out,input);panel.append(row);
 const g=el('div',null,'preset'),original=el('button','Original · 0%'),fitted=el('button','Fitted · 100%'),a=el('button','Apply preview strength','accent'),c=el('button','Back to match · cancel preview');
 function sync(){input.value=String(Math.round(session.strength*100));out.textContent=input.value+'%'}
 function strength(t){api.strength(t);sync()}
 input.oninput=()=>strength(+input.value/100);original.onclick=()=>strength(0);fitted.onclick=()=>strength(1);
 a.onclick=()=>api.finish(true);c.onclick=()=>api.finish(false);
 g.append(original,fitted);panel.append(g,a,c,el('p','This is a temporary 3D preview with no project or history changes. Apply commits the displayed strength in one Undo; Back restores the original and keeps your fitted result and references. Partial strengths are artist choices, not a new silhouette fit.'));
 a.classList.add('wide');c.classList.add('wide');sync();
}
