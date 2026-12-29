// Optional H48 anatomical registration. Artist pairs are actual surface points
// in scene metres. Fit a guarded affine scalp map, not a head mesh deformation.
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>Math.hypot(...a),distance=(a,b)=>norm(sub(a,b));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=norm(a);if(!Number.isFinite(n)||n<1e-10)throw Error('Degenerate landmark direction.');return mul(a,1/n)};
export const HEAD_LANDMARKS=Object.freeze([
 {id:'crown',label:'Top of crown',color:0xffd76c,direction:[0,.9,.55]},
 {id:'forehead',label:'Central front hairline',color:0x5de7ef,direction:[0,.12,1]},
 {id:'nape',label:'Central nape hairline',color:0xe8a1ff,direction:[0,.10,-1]},
 {id:'left',label:'Left temple (screen left in Front)',color:0xf68d6f,direction:[-.95,.05,.42]},
 {id:'right',label:'Right temple (screen right in Front)',color:0x91db7e,direction:[.95,.05,.42]}
]);
export function validateLandmark(point,id,r){
 if(!HEAD_LANDMARKS.some(m=>m.id===id)||!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))throw Error('Invalid scalp landmark.');
 if(r.surface.closest(point).distance>.002)throw Error('Place the landmark on the actual scalp surface.');
 const [x,y,z]=point.map((v,i)=>(v-r.lo[i])/r.size[i]);
 let ok=false;
 // Broad anatomical zones only: an artist deliberately chooses the actual
 // hairline on each sculpt, not a fixed canonical vertex or automatic estimate.
 if(id==='crown')ok=y>.78&&Math.abs(x-.5)<.32;
 else if(id==='forehead')ok=y>.48&&y<.9&&z>.55&&Math.abs(x-.5)<.24;
 else if(id==='nape')ok=y>.28&&y<.81&&z<.48&&Math.abs(x-.5)<.24;
 else ok=y>.45&&y<.87&&z>.20&&z<.95&&(id==='left'?x<.38:x>.62);
 if(!ok)throw Error('Place '+HEAD_LANDMARKS.find(m=>m.id===id).label+' within its anatomical region. Rotate the view if needed.');
 return point.slice();
}
function solve4(m,b){
 const a=m.map((r,i)=>[...r,b[i]]);
 for(let i=0;i<4;i++){
  let p=i;for(let j=i+1;j<4;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;
  if(Math.abs(a[p][i])<1e-4)throw Error('Landmarks are too close or nearly coplanar. Spread crown, hairlines and temples apart.');
  [a[p],a[i]]=[a[i],a[p]];const s=a[i][i];a[i]=a[i].map(x=>x/s);
  for(let j=0;j<4;j++)if(j!==i){const k=a[j][i];a[j]=a[j].map((x,h)=>x-k*a[i][h])}
 }
 return a.map(r=>r[4]);
}
export function fitHeadLandmarks(source,target,sourceMarks,targetMarks){
 const ids=HEAD_LANDMARKS.map(m=>m.id);
 if(!ids.every(id=>sourceMarks?.[id]&&targetMarks?.[id]))throw Error('Mark all five scalp points on both heads before updating the landmark preview.');
 const src=ids.map(id=>validateLandmark(sourceMarks[id],id,source));
 const dst=ids.map(id=>validateLandmark(targetMarks[id],id,target));
 for(const marks of [src,dst])for(let i=0;i<marks.length;i++)for(let j=0;j<i;j++)if(distance(marks[i],marks[j])<.025)throw Error('Landmarks must be distinct and at least 25 mm apart.');
 // Fit in isotropic normalized units for numerical conditioning.
 const rows=src.map(p=>[...mul(sub(p,source.center),1/source.size[1]),1]);
 const out=dst.map(p=>mul(sub(p,target.center),1/target.size[1]));
 const normal=Array.from({length:4},(_,i)=>Array.from({length:4},(_,j)=>rows.reduce((s,r)=>s+r[i]*r[j],0)));
 const fit=Array.from({length:3},(_,k)=>solve4(normal,Array.from({length:4},(_,i)=>rows.reduce((s,r,j)=>s+r[i]*out[j][k],0))));
 const scale=target.size[1]/source.size[1],matrix=fit.map(r=>mul(r.slice(0,3),scale)),translation=fit.map(r=>r[3]*target.size[1]);
 const col=matrix[0].map((_,i)=>matrix.map(r=>r[i])),d=dot(col[0],cross(col[1],col[2]));
 if(!Number.isFinite(d)||d<.2||d>4.5||col.some((c,i)=>norm(c)<.50||norm(c)>1.95||unit(c)[i]<.73))throw Error('Landmarks imply excessive scale, rotation or a reflected head. Verify corresponding points and upright alignment.');
 if(Math.abs(dot(unit(col[0]),unit(col[1])))>.58||Math.abs(dot(unit(col[0]),unit(col[2])))>.58||Math.abs(dot(unit(col[1]),unit(col[2])))>.58)throw Error('Landmarks imply excessive shear. Refine matching points.');
 const cof=[cross(col[1],col[2]),cross(col[2],col[0]),cross(col[0],col[1])];
 const map=(p)=>add(add(target.center,translation),matrix.map(r=>dot(r,sub(p,source.center))));
 const mapNormal=(n)=>unit(cof.reduce((v,c,i)=>add(v,mul(c,n[i])),[0,0,0]));
 const ratios=target.size.map((x,k)=>x/source.size[k]),legacy=p=>add(target.center,sub(p,source.center).map((x,i)=>x*ratios[i]));
 const residuals=src.map((p,i)=>distance(map(p),dst[i])),baseline=src.map((p,i)=>distance(legacy(p),dst[i]));
 const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length),error=rms(residuals),baselineError=rms(baseline);
 if(Math.max(...residuals)>.014||error>.010||error>baselineError+.0005)throw Error('Landmark fit is inconsistent. Recheck the same anatomical locations on both heads.');
 return {map,mapNormal,report:{rmsLandmarkError:error,baselineLandmarkError:baselineError,maxLandmarkError:Math.max(...residuals)}};
}
