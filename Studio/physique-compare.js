// Exact triangle silhouette diagnostics from evaluated GNM geometry.
// Same height normalization, horizontal midpoint and yaw as the fit. Include
// model pixels outside the source crop instead of artificially improving IoU.
import {alignmentForMask} from './physique-alignment.js?v=P60.0';
function project(v,angle,flip,f){
 const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),xy=new Float64Array(v.length/3*2);
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 for(let i=0,j=0;i<v.length;i+=3,j+=2){const x=c*v[i]+s*v[i+2],y=v[i+1];xy[j]=x;xy[j+1]=y;xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
 const mid=(xmin+xmax)/2,h=ymax-ymin;
 if(!Number.isFinite(h)||h<=0)throw Error('Invalid comparison geometry.');
 const registration=alignmentForMask(f),scale=registration.height/h,mx=registration.center;
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(let j=0;j<xy.length;j+=2){const x=mx+(flip?-1:1)*(xy[j]-mid)*scale,y=registration.soleY-(xy[j+1]-ymin)*scale;xy[j]=x;xy[j+1]=y;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
 return {xy,left,right,top,bottom};
}
function raster(p,tri,w,h,ox,oy){
 const out=new Uint8Array(w*h),v=p.xy;
 for(let t=0;t<tri.length;t+=3){
  const i=2*tri[t],j=2*tri[t+1],k=2*tri[t+2],xa=v[i]-ox,xb=v[j]-ox,xc=v[k]-ox,ya=v[i+1]-oy,yb=v[j+1]-oy,yc=v[k+1]-oy;
  const first=Math.max(0,Math.ceil(Math.min(ya,yb,yc)-.5)),last=Math.min(h-1,Math.floor(Math.max(ya,yb,yc)-.5));
  for(let row=first;row<=last;row++){
   const y=row+.5;let lo=Infinity,hi=-Infinity;
   if((ya<=y&&yb>y)||(yb<=y&&ya>y)){const x=xa+(xb-xa)*(y-ya)/(yb-ya);lo=Math.min(lo,x);hi=Math.max(hi,x)}
   if((yb<=y&&yc>y)||(yc<=y&&yb>y)){const x=xb+(xc-xb)*(y-yb)/(yc-yb);lo=Math.min(lo,x);hi=Math.max(hi,x)}
   if((yc<=y&&ya>y)||(ya<=y&&yc>y)){const x=xc+(xa-xc)*(y-yc)/(ya-yc);lo=Math.min(lo,x);hi=Math.max(hi,x)}
   const start=Math.max(0,Math.ceil(lo-.5)),end=Math.min(w-1,Math.floor(hi-.5));
   if(start<=end)out.fill(1,row*w+start,row*w+end+1);
  }
 }
 return out;
}
export function buildComparison(before,after,tri,frame,initialAngle,fittedAngle){
 const f=frame;if(!f||![f.w,f.h,f.x0,f.x1,f.y0,f.y1,f.height].every(Number.isInteger)||f.w<1||f.h<1||f.w>768||f.h>768||f.x0<0||f.y0<0||f.x1>=f.w||f.y1>=f.h||f.x1<f.x0||f.y1<f.y0||f.height!==f.y1-f.y0+1||typeof f.flip!=='boolean')throw Error('Invalid comparison frame.');
 const a=project(before,initialAngle,f.flip,f),b=project(after,fittedAngle,f.flip,f),margin=Math.max(4,Math.ceil(f.height*.012));
 const ox=Math.floor(Math.min(0,a.left,b.left))-margin,oy=Math.floor(Math.min(0,a.top,b.top))-margin,w=Math.ceil(Math.max(f.w,a.right,b.right))+margin-ox,h=Math.ceil(Math.max(f.h,a.bottom,b.bottom))+margin-oy;
 if(w>2000||h>2000||w*h>2500000)throw Error('Comparison projection exceeds safe bounds.');
 return {w,h,ox,oy,before:raster(a,tri,w,h,ox,oy),after:raster(b,tri,w,h,ox,oy)};
}
export function comparisonPixels(comparison,reference,model){
 const {w,h,ox,oy}=comparison,rgba=new Uint8ClampedArray(w*h*4);let both=0,onlyRef=0,onlyModel=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,rx=x+ox,ry=y+oy,r=rx>=0&&rx<reference.w&&ry>=0&&ry<reference.h&&reference.mask[ry*reference.w+rx],m=model[i],k=i*4;if(r&&m){both++;rgba[k]=111;rgba[k+1]=223;rgba[k+2]=158}else if(r){onlyRef++;rgba[k]=91;rgba[k+1]=183;rgba[k+2]=237}else if(m){onlyModel++;rgba[k]=240;rgba[k+1]=164;rgba[k+2]=95}else{rgba[k]=18;rgba[k+1]=26;rgba[k+2]=34}rgba[k+3]=255}
 return {rgba,both,onlyRef,onlyModel,iou:both/Math.max(1,both+onlyRef+onlyModel)};
}

// Exact union/intersection against the original mask, including any model
// pixels outside the photo. No RGBA allocation or second raster required.
export function fullSilhouetteIoU(vertices,triangles,frame,mask,angle){
 const {w:rw,h:rh}=frame;if(!mask||mask.length!==rw*rh||rw<1||rh<1||rw>768||rh>768||!Number.isFinite(angle))throw Error('Invalid complete silhouette.');
 const p=project(vertices,angle,frame.flip,frame),ox=Math.floor(Math.min(0,p.left)),oy=Math.floor(Math.min(0,p.top)),w=Math.ceil(Math.max(rw,p.right))-ox,h=Math.ceil(Math.max(rh,p.bottom))-oy;
 if(w>2000||h>2000||w*h>2500000)throw Error('Comparison projection exceeds safe bounds.');
 const model=raster(p,triangles,w,h,ox,oy);let refCount=0,modelCount=0,both=0;
 for(const x of mask)if(x)refCount++;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(model[y*w+x]){modelCount++;const rx=x+ox,ry=y+oy;if(rx>=0&&rx<rw&&ry>=0&&ry<rh&&mask[ry*rw+rx])both++}
 return both/Math.max(1,modelCount+refCount-both);
}
