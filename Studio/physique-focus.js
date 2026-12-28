// User-selected confidence bands and optional per-view overrides. All source
// pixels remain intact; edited alignment guides are reference-only.
import {alignmentForMask} from './physique-alignment.js?v=P60.0';
export function validateFitFocus(value){
 if(value==null)return null;
 if(typeof value!=='object'||Array.isArray(value)||!Number.isInteger(value.top)||!Number.isInteger(value.bottom)||value.top<0||value.top>25||value.bottom<0||value.bottom>20)throw Error('Invalid physique confidence bands.');
 return value.top||value.bottom?{top:value.top,bottom:value.bottom}:null;
}
// Keep the P53 single shared object valid; per-view arrays are ordered
// by active fitting slot (a removed optional view is not a phantom slot).
export function validateFitFocuses(value,viewCount){
 if(!Array.isArray(value))return validateFitFocus(value);
 if(value.length!==viewCount||!Number.isInteger(viewCount)||viewCount<1||viewCount>4)throw Error('Invalid per-view confidence bands.');
 const result=value.map(validateFitFocus);return result.some(Boolean)?result:null;
}
export function focusForView(focus,index){return Array.isArray(focus)?focus[index]??null:focus}
export function rowConfidence(y,focus){
 if(!focus)return 1;
 const taper=(distance,band)=>{if(!band)return 1;const x=Math.max(0,Math.min(1,(distance-band/100)/.035));return .08+.92*x*x*(3-2*x)};
 return Math.min(taper(1-y,focus.top),taper(y,focus.bottom));
}
export function featureConfidence(rows,viewCount,focus){
 return Array.from({length:rows.length*3*viewCount},(_,i)=>rowConfidence(rows[Math.floor(i/3)%rows.length],focusForView(focus,Math.floor(i/(3*rows.length)))));
}
export function weightedRMS(a,b,weights=null){
 if(!weights)return Math.sqrt(a.reduce((z,x,i)=>z+(x-b[i])**2,0)/a.length);
 let sum=0,den=0;for(let i=0;i<a.length;i++){sum+=weights[i]*(a[i]-b[i])**2;den+=weights[i]}
 return Math.sqrt(sum/den);
}
// Use the same row confidence for independent raster comparison, including
// model pixels outside the reference crop. No pixel is deleted.
export function focusOverlap(comparison,reference,model,focus){
 const {w,h,ox,oy}=comparison,registration=reference.guides?alignmentForMask(reference):null;let both=0,union=0;
 for(let y=0;y<h;y++){
  const ry=y+oy,weight=rowConfidence(registration?(registration.soleY-.5-ry)/registration.height:(reference.y1+.5-ry)/reference.height,focus);
  for(let x=0;x<w;x++){const rx=x+ox,r=rx>=0&&rx<reference.w&&ry>=0&&ry<reference.h&&reference.mask[ry*reference.w+rx],m=model[y*w+x];if(r||m)union+=weight;if(r&&m)both+=weight}
 }
 return both/Math.max(1,union);
}
