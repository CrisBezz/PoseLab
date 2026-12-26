const el=(t,s,c)=>{const e=document.createElement(t);if(s)e.textContent=s;if(c)e.className=c;return e};
// Only confident observations with an actual fitted point are drawn. Use the
// existing GLR/GNM result; this is not a similarity score or new reconstruction.
export function landmarkResiduals(model,view,projected,maxVariance=100){
 const result=[];if(!view?.detected||!projected)return result;
 for(let j=0;j<model.n;j++){const k=model.active[j],v=view.detected.variance[k],x=view.detected.points[k*2],y=view.detected.points[k*2+1],u=projected[j*2],w=projected[j*2+1];
  if([v,x,y,u,w].every(Number.isFinite)&&v>0&&v<maxVariance&&x>=0&&x<=448&&y>=0&&y<=448)result.push({x,y,u,w,error:Math.hypot(x-u,y-w)});
 }
 return result;
}
export function openHeadReview({model,views,fitted,selected,crop,onClose}){
 const d=el('dialog',null,'head-review-dialog'),sel=el('select'),close=el('button','Back to head'),tools=el('div',null,'head-crop-tools'),stats=el('p'),stage=el('div',null,'head-review-grid'),a=el('canvas'),b=el('canvas'),first=el('section'),second=el('section');
 for(const c of [a,b])c.width=c.height=448;sel.setAttribute('aria-label','Head review photo');views.forEach((v,i)=>sel.append(new Option('Photo '+(i+1)+' · '+v.name,i)));sel.value=String(Math.max(0,selected));
 a.setAttribute('aria-label','Detected face landmarks');b.setAttribute('aria-label','Fitted face landmarks and residuals');
 first.append(el('h3','Detected landmarks'),a);second.append(el('h3','Fitted projection'),b);stage.append(first,second);tools.append(sel,close);
 d.append(el('h2','Head fit review'),el('p','Green: reliable observed GLR landmarks. Amber: fitted GNM projection. Thin lines: reprojection residuals. The pixel error measures alignment in the 448px crop, not exact 3D likeness.'),tools,stats,stage);
 function draw(){const i=+sel.value,v=views[i],res=landmarkResiduals(model,v,fitted.points[i]),source=crop(v);for(const c of [a,b])c.getContext('2d').drawImage(source,0,0);
  const ac=a.getContext('2d'),bc=b.getContext('2d');ac.fillStyle='#58eda1';bc.lineWidth=.6;
  for(const r of res){ac.beginPath();ac.arc(r.x,r.y,1.6,0,Math.PI*2);ac.fill();bc.strokeStyle=r.error>8?'#f96570c0':'#ffda89a0';bc.beginPath();bc.moveTo(r.x,r.y);bc.lineTo(r.u,r.w);bc.stroke();bc.fillStyle='#58eda1';bc.fillRect(r.x-1,r.y-1,2,2);bc.fillStyle='#ffbe63';bc.beginPath();bc.arc(r.u,r.w,1.6,0,Math.PI*2);bc.fill()}
  const before=fitted.neutral[i],after=fitted.perView[i];stats.textContent='Photo '+(i+1)+' · RMS '+before.toFixed(1)+' → '+after.toFixed(1)+' px · '+res.length+' confident displayed points. '+(after>8?'Inspect this crop before keeping the fit.':'Check the match visually.')}
 let done=false;function finish(){if(done)return;done=true;d.remove();onClose?.()}close.onclick=finish;d.addEventListener('cancel',e=>{e.preventDefault();finish()});sel.onchange=draw;document.body.append(d);d.showModal();draw();return finish;
}
