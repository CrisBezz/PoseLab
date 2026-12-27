// An authored artistic starter continuum, not a biological-sex classifier.
// Interpolate existing GNM identity coefficient presets; topology/rig/UVs
// and pose/expression ownership stay with the existing solver.
function ends(presets){
 const out=['masculine','neutral','feminine'].map(k=>presets.find(p=>p.key===k)?.identity);
 if(out.some(p=>!p||p.length!==96||p.some(v=>!Number.isFinite(v)||Math.abs(v)>3)))throw Error('Missing verified starting physique presets');
 return out;
}
const clamp=n=>Math.max(0,Math.min(1,n));
export function startingPhysiqueBlend(presets,percent){
 if(!Number.isFinite(percent)||percent<0||percent>100)throw Error('Invalid starting physique blend.');
 const [m,n,f]=ends(presets);
 if(percent===0)return Float32Array.from(m);
 if(percent===50)return Float32Array.from(n);
 if(percent===100)return Float32Array.from(f);
 const [a,b,t]=percent<50?[m,n,percent/50]:[n,f,(percent-50)/50];
 return Float32Array.from(a,(v,i)=>v+(b[i]-v)*t);
}
export function startingPhysiquePosition(presets,identity){
 const [m,n,f]=ends(presets);
 if(identity.length!==96||!identity.every(Number.isFinite))throw Error('Invalid physique identity.');
 let best=null;
 for(const [a,b,start] of [[m,n,0],[n,f,50]]){
  let denom=0,projection=0;
  for(let i=0;i<a.length;i++){const d=b[i]-a[i];denom+=d*d;projection+=(identity[i]-a[i])*d}
  const t=clamp(denom?projection/denom:0);let error=0,max=0;
  for(let i=0;i<a.length;i++){const d=identity[i]-(a[i]+(b[i]-a[i])*t);error+=d*d;max=Math.max(max,Math.abs(d))}
  if(!best||error<best.error)best={percent:start+50*t,error,exact:max<1e-5}
 }
 return best;
}
