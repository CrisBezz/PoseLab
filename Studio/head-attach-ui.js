const el=(t,text,cls)=>{const e=document.createElement(t);if(text)e.textContent=text;if(cls)e.className=cls;return e};
export function buildHeadAttachPanel(panel,api){
 const state=api.get(),own=api.own();
 panel.append(el('h2','Head attachment'),el('p','Attach a fitted Head Studio mesh without joining or resampling either topology. A GNM body uses the verified head boundary; a custom body should already be headless and bound.'));
 const label=el('p','Open fitted head mesh from Files');
 const input=el('input');input.type='file';input.setAttribute('aria-label','Open fitted head mesh');input.style.cssText='width:100%;min-height:44px;font-size:14px';panel.append(label,input);
 if(own&&!own.binding){input.disabled=true;panel.append(el('p','Bind the custom headless body first in Own.'));return}
 if(own&&!state){const label=el('label',null,'row'),check=el('input');check.type='checkbox';check.setAttribute('aria-label','Confirm headless custom body');label.append(el('span','My custom body has no existing head'),check);panel.append(label);input.disabled=true;check.onchange=()=>input.disabled=!check.checked;panel.append(el('p','No automatic cutting or welding of your imported mesh. Position the separate head manually.'))}
 input.onchange=async()=>{if(!input.files?.[0])return;input.disabled=true;try{await api.load(input.files[0])}finally{input.value='';input.disabled=false}};
 if(!state){panel.append(el('p','In Head Studio, fit a photo and tap Export head for Body. Choose the resulting .poseheadmesh file above. No head predictor model is needed here.'));return}
 panel.append(el('p',state.custom?'Custom body · separate aligned studio coordinates. No topology removed.':'GNM body · original head patch omitted in assembly; 110 exact seam vertices remain coincident.'));
 const controls=[['scale','Head scale',.5,1.8,.01],['x','Offset X (cm)',-.18,.18,.002],['y','Offset Y (cm)',-.18,.18,.002],['z','Offset Z (cm)',-.18,.18,.002],['expression','Expression preview',0,1,.01]];
 for(const [key,label,min,max,step] of controls){const row=el('div',null,'slider'),l=el('label',label),out=el('output'),r=el('input');r.type='range';r.min=min;r.max=max;r.step=step;r.value=key==='scale'||key==='expression'?state[key]:state.offset['xyz'.indexOf(key)];r.setAttribute('aria-label',label);const show=()=>out.textContent=key==='scale'||key==='expression'?Math.round(+r.value*100)+'%':(+r.value*100).toFixed(1);show();r.oninput=()=>{show();api.adjust(key,+r.value)};row.append(l,out,r);panel.append(row)}
 const reset=el('button','Reset placement','wide'),remove=el('button','Remove attached head','wide'),save=el('button','Export assembled NOM','accent wide');reset.onclick=api.reset;remove.onclick=api.remove;save.onclick=api.export;panel.append(reset,save,remove);
 panel.append(el('p','Save the project to Files to retain the head and placement. Layered NOM contains separate body/head meshes, BODY POSE layers where the pose changes and a full EXPRESSION layer on the head. Independent layer sliders are additive mesh deltas, not live bones.'));
}
