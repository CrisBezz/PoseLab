import {comparisonPixels} from './physique-compare.js?v=P60.0';
import {focusOverlap,focusForView} from './physique-focus.js?v=P60.0';
import {alignmentForMask} from './physique-alignment.js?v=P60.0';
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
export function openComparison({views,comparisons,focus=null,guides=[],onClose}){
 const dialog=el('dialog',null,'fit-comparison-dialog');
 const heading=el('h2','Full silhouette comparison'),note=el('p','Actual projected GNM triangles against the corrected reference mask. Figures use the selected crown, soles and horizontal midpoint (or automatic silhouette bounds). This is 2D coverage, not measured 3D likeness. Choose a large single panel to inspect fine details.');
 const settings=el('div',null,'fit-comparison-controls'),select=el('select');select.setAttribute('aria-label','Comparison reference view');
 for(let i=0;i<views.length;i++){const v=views[i];select.append(new Option(['Front','Side','View 3','View 4'][v.index],i))}
 const display=el('select');display.setAttribute('aria-label','Comparison display');display.append(new Option('Coverage maps','coverage'),new Option('Photo + model outline','photo'));
 const layout=el('select');layout.setAttribute('aria-label','Comparison panel layout');layout.append(new Option('All panels','all'),new Option('Large reference','0'),new Option('Large before fit','1'),new Option('Large fitted view','2'));
 const opacity=el('input');opacity.type='range';opacity.min=0;opacity.max=100;opacity.value=75;opacity.setAttribute('aria-label','Model overlay opacity');const opacityLabel=el('label','Outline visibility');opacityLabel.append(opacity);opacityLabel.hidden=true;
 const close=el('button','Back to fit'),grid=el('div',null,'fit-comparison-grid'),source=el('canvas'),initial=el('canvas'),fitted=el('canvas'),aLabel=el('p'),bLabel=el('p');
 source.setAttribute('aria-label','Reference photo comparison');initial.setAttribute('aria-label','Initial full silhouette comparison');fitted.setAttribute('aria-label','Fitted full silhouette comparison');
 for(const [title,canvas,label] of [['Reference photo',source,null],['Before fit',initial,aLabel],['After fit',fitted,bLabel]]){const section=el('section');section.append(el('h3',title),canvas);if(label)section.append(label);grid.append(section)}
 const legend=el('div',null,'fit-comparison-legend');
 for(const [txt,color] of [['Overlap','#6fdf9e'],['Reference only','#5bb7ed'],['Model only','#f0a45f']]){const item=el('span',txt);item.style.setProperty('--legend-color',color);legend.append(item)}
 function draw(){
  const i=+select.value,v=views[i],c=comparisons[i],p=v.pixels,frameGuide=guides[i]??null,viewFocus=focusForView(focus,i),registration=alignmentForMask(v.mask,frameGuide);
  for(const can of [source,initial,fitted]){can.width=c.w;can.height=c.h}
  const sc=source.getContext('2d');sc.fillStyle='#121a22';sc.fillRect(0,0,c.w,c.h);const raw=el('canvas');raw.width=p.width;raw.height=p.height;raw.getContext('2d').putImageData(p,0,0);sc.drawImage(raw,-c.ox,-c.oy);
  const ref={...v.mask,w:p.width,h:p.height,guides:frameGuide};
  for(const [canvas,model,label] of [[initial,c.before,aLabel],[fitted,c.after,bLabel]]){
   const d=comparisonPixels(c,ref,model);canvas.getContext('2d').putImageData(new ImageData(d.rgba,c.w,c.h),0,0);if(display.value==='photo'){const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0);const overlay=ctx.createImageData(c.w,c.h);for(let y=0;y<c.h;y++)for(let x=0;x<c.w;x++){const i=y*c.w+x;if(!model[i])continue;const edge=x===0||y===0||x===c.w-1||y===c.h-1||!model[i-1]||!model[i+1]||!model[i-c.w]||!model[i+c.w],k=i*4;overlay.data[k]=255;overlay.data[k+1]=195;overlay.data[k+2]=64;overlay.data[k+3]=edge?Math.round(+opacity.value*2.55):Math.round(+opacity.value*.35)}const tmp=el('canvas');tmp.width=c.w;tmp.height=c.h;tmp.getContext('2d').putImageData(overlay,0,0);ctx.drawImage(tmp,0,0)}label.textContent='Overlap '+(100*d.iou).toFixed(1)+'% · '+d.onlyRef.toLocaleString()+' reference-only pixels · '+d.onlyModel.toLocaleString()+' model-only pixels'+(viewFocus?' · Body-priority coverage '+(100*focusOverlap(c,ref,model,viewFocus)).toFixed(1)+'%':'');
  }
  if(viewFocus||frameGuide)for(const can of [source,initial,fitted]){const ctx=can.getContext('2d');ctx.save();ctx.setLineDash([5,4]);function horizontal(y){ctx.beginPath();ctx.moveTo(0,y-c.oy);ctx.lineTo(c.w,y-c.oy);ctx.stroke()}
   if(viewFocus){ctx.strokeStyle='#f0aa4b';if(viewFocus.top)horizontal(registration.crownY+registration.height*viewFocus.top/100);if(viewFocus.bottom)horizontal(registration.soleY-registration.height*viewFocus.bottom/100)}
   if(frameGuide){ctx.strokeStyle='#5ee2f5';horizontal(registration.crownY);horizontal(registration.soleY);ctx.beginPath();ctx.moveTo(registration.center-c.ox,registration.crownY-c.oy);ctx.lineTo(registration.center-c.ox,registration.soleY-c.oy);ctx.stroke()}ctx.restore()}
 }
 let done=false;function finish(){if(done)return;done=true;dialog.remove();onClose?.()}
 close.onclick=finish;dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});select.onchange=draw;display.onchange=()=>{opacityLabel.hidden=display.value!=='photo';legend.hidden=display.value==='photo';draw()};opacity.oninput=draw;layout.onchange=()=>{grid.classList.toggle('single',layout.value!=='all');Array.from(grid.children).forEach((child,i)=>child.hidden=layout.value!=='all'&&+layout.value!==i)};settings.append(select,display,layout,opacityLabel,close);dialog.append(heading,note,settings,legend,grid);document.body.append(dialog);dialog.showModal();draw();return finish;
}
