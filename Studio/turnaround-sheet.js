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

// Crop interaction takes place in original source pixels. Screen-sized hit
// tolerances are supplied by the editor, so finger and Pencil handles stay
// useful even when a large image is scaled down for display.
export function cropDragKind(r,p,tx,ty){
 if(!r)return 'draw';
 // Leave a central move zone even in narrow side-view crops.
 tx=Math.min(tx,r.w/4);ty=Math.min(ty,r.h/4);
 const left=r.x,right=r.x+r.w,top=r.y,bottom=r.y+r.h;
 const withinX=p.x>=left-tx&&p.x<=right+tx,withinY=p.y>=top-ty&&p.y<=bottom+ty;
 if(!withinX||!withinY)return 'draw';
 const l=Math.abs(p.x-left),rr=Math.abs(p.x-right),t=Math.abs(p.y-top),b=Math.abs(p.y-bottom);
 const x=l<=tx||rr<=tx?(l<=rr?'w':'e'):'',y=t<=ty||b<=ty?(t<=b?'n':'s'):'';
 return y+x||'move';
}
export function dragCrop(kind,r,start,current,w,h){
 if(kind==='draw')return cropRect(start,current,w,h);
 if(!r||![start.x,start.y,current.x,current.y,w,h].every(Number.isFinite))return null;
 const dx=Math.round(current.x-start.x),dy=Math.round(current.y-start.y),clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 if(kind==='move')return {...r,x:clamp(r.x+dx,0,w-r.w),y:clamp(r.y+dy,0,h-r.h)};
 let left=r.x,top=r.y,right=r.x+r.w,bottom=r.y+r.h;
 if(kind.includes('w'))left=clamp(left+dx,0,right-16);
 if(kind.includes('e'))right=clamp(right+dx,left+16,w);
 if(kind.includes('n'))top=clamp(top+dy,0,bottom-16);
 if(kind.includes('s'))bottom=clamp(bottom+dy,top+16,h);
 return {x:left,y:top,w:right-left,h:bottom-top};
}
