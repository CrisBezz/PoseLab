// Explicit crop rectangles in decoded source-pixel coordinates. No automatic
// identification or destructive edits to the original photo.
export function cropRect(a,b,w,h){
 if(![a.x,a.y,b.x,b.y,w,h].every(Number.isFinite)||w<1||h<1)return null;
 const x=Math.max(0,Math.floor(Math.min(a.x,b.x))),y=Math.max(0,Math.floor(Math.min(a.y,b.y))),right=Math.min(w,Math.ceil(Math.max(a.x,b.x))),bottom=Math.min(h,Math.ceil(Math.max(a.y,b.y)));
 return right-x>=16&&bottom-y>=16?{x,y,w:right-x,h:bottom-y}:null;
}
export function cropPixels(p,r){
 if(!r||![r.x,r.y,r.w,r.h].every(Number.isInteger)||r.x<0||r.y<0||r.w<16||r.h<16||r.x+r.w>p.width||r.y+r.h>p.height)throw Error('Choose a complete reference crop.');
 const data=new Uint8ClampedArray(r.w*r.h*4);
 for(let y=0;y<r.h;y++){const i=((r.y+y)*p.width+r.x)*4;data.set(p.data.subarray(i,i+r.w*4),y*r.w*4)}
 return {width:r.w,height:r.h,data};
}
