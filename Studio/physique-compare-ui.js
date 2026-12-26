import {comparisonPixels} from './physique-compare.js?v=P19.0';
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
export function openComparison({views,comparisons,onClose}){
 const dialog=el('dialog',null,'fit-comparison-dialog');
 const heading=el('h2','Full silhouette comparison'),note=el('p','Actual projected GNM triangles against the corrected reference mask. Figures are registered by height and horizontal centre. This is 2D coverage, not measured 3D likeness.');
 const settings=el('div',null,'fit-comparison-controls'),select=el('select');select.setAttribute('aria-label','Comparison reference view');
 for(let i=0;i<views.length;i++){const v=views[i];select.append(new Option(['Front','Side','View 3','View 4'][v.index],i))}
 const close=el('button','Back to fit'),grid=el('div',null,'fit-comparison-grid'),source=el('canvas'),initial=el('canvas'),fitted=el('canvas'),aLabel=el('p'),bLabel=el('p');
 source.setAttribute('aria-label','Reference photo comparison');initial.setAttribute('aria-label','Initial full silhouette comparison');fitted.setAttribute('aria-label','Fitted full silhouette comparison');
 for(const [title,canvas,label] of [['Reference photo',source,null],['Before fit',initial,aLabel],['After fit',fitted,bLabel]]){const section=el('section');section.append(el('h3',title),canvas);if(label)section.append(label);grid.append(section)}
 const legend=el('div',null,'fit-comparison-legend');
 for(const [txt,color] of [['Overlap','#6fdf9e'],['Reference only','#5bb7ed'],['Model only','#f0a45f']]){const item=el('span',txt);item.style.setProperty('--legend-color',color);legend.append(item)}
 function draw(){
  const i=+select.value,v=views[i],c=comparisons[i],p=v.pixels;
  for(const can of [source,initial,fitted]){can.width=c.w;can.height=c.h}
  const sc=source.getContext('2d');sc.fillStyle='#121a22';sc.fillRect(0,0,c.w,c.h);const raw=el('canvas');raw.width=p.width;raw.height=p.height;raw.getContext('2d').putImageData(p,0,0);sc.drawImage(raw,-c.ox,-c.oy);
  const ref={w:p.width,h:p.height,mask:v.mask.mask};
  for(const [canvas,model,label] of [[initial,c.before,aLabel],[fitted,c.after,bLabel]]){
   const d=comparisonPixels(c,ref,model);canvas.getContext('2d').putImageData(new ImageData(d.rgba,c.w,c.h),0,0);label.textContent='Overlap '+(100*d.iou).toFixed(1)+'% · '+d.onlyRef.toLocaleString()+' reference-only pixels · '+d.onlyModel.toLocaleString()+' model-only pixels';
  }
 }
 let done=false;function finish(){if(done)return;done=true;dialog.remove();onClose?.()}
 close.onclick=finish;dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});select.onchange=draw;settings.append(select,close);dialog.append(heading,note,settings,legend,grid);document.body.append(dialog);dialog.showModal();draw();return finish;
}
