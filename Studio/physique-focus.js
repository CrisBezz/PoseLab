// User-selected confidence bands only. Keep all source pixels, full-height
// registration, camera and silhouette masks intact; do not infer hidden anatomy.
export function validateFitFocus(value){
 if(value==null)return null;
 if(typeof value!=='object'||Array.isArray(value)||!Number.isInteger(value.top)||!Number.isInteger(value.bottom)||value.top<0||value.top>25||value.bottom<0||value.bottom>20)throw Error('Invalid physique confidence bands.');
 return value.top||value.bottom?{top:value.top,bottom:value.bottom}:null;
}
export function rowConfidence(y,focus){
 if(!focus)return 1;
 const taper=(distance,band)=>{if(!band)return 1;const x=Math.max(0,Math.min(1,(distance-band/100)/.035));return .08+.92*x*x*(3-2*x)};
 return Math.min(taper(1-y,focus.top),taper(y,focus.bottom));
}
export function featureConfidence(rows,viewCount,focus){
 return Array.from({length:rows.length*3*viewCount},(_,i)=>rowConfidence(rows[Math.floor(i/3)%rows.length],focus));
}
export function weightedRMS(a,b,weights=null){
 if(!weights)return Math.sqrt(a.reduce((z,x,i)=>z+(x-b[i])**2,0)/a.length);
 let sum=0,den=0;for(let i=0;i<a.length;i++){sum+=weights[i]*(a[i]-b[i])**2;den+=weights[i]}
 return Math.sqrt(sum/den);
}
// Use the same row confidence for independent raster comparison, including
// model pixels outside the reference crop. No pixel is deleted.
export function focusOverlap(comparison,reference,model,focus){
 const {w,h,ox,oy}=comparison;let both=0,union=0;
 for(let y=0;y<h;y++){
  const ry=y+oy,weight=rowConfidence((reference.y1+.5-ry)/reference.height,focus);
  for(let x=0;x<w;x++){const rx=x+ox,r=rx>=0&&rx<reference.w&&ry>=0&&ry<reference.h&&reference.mask[ry*reference.w+rx],m=model[y*w+x];if(r||m)union+=weight;if(r&&m)both+=weight}
 }
 return both/Math.max(1,union);
}
