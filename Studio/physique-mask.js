// Controlled single-figure silhouette segmentation against uniform background.
// No ML guessing or uploads; expose mask for inspection.
import {ROWS} from './physique-fit.js?v=P14.3';
export function extractMask(rgba,w,h,threshold=38){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<64||h<64||w*h>1024*1024||rgba.length!==w*h*4)throw Error('Choose a full-body reference, at least 64 pixels wide and tall.');
 const corners=[];for(const [x,y] of [[1,1],[w-8,1],[1,h-8],[w-8,h-8]])for(let j=0;j<7;j++)for(let i=0;i<7;i++){let k=((y+j)*w+x+i)*4;corners.push([rgba[k],rgba[k+1],rgba[k+2],rgba[k+3]])}
 // Tight cutouts can occupy most corner patches (especially a profile).
 // Detect genuine transparent exterior from the whole alpha channel and perimeter.
 let transparent=0,borderTransparent=0,border=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const clear=rgba[(y*w+x)*4+3]<128;if(clear)transparent++;if(x===0||x===w-1||y===0||y===h-1){border++;if(clear)borderTransparent++}}
 const alpha=transparent>=w*h*.02&&borderTransparent>=border*.15;
 const bg=[0,1,2].map(ch=>corners.map(c=>c[ch]).sort((a,b)=>a-b)[Math.floor(corners.length/2)]);
 const dist=(r,g,b)=>Math.hypot(r-bg[0],g-bg[1],b-bg[2]);
 if(!alpha&&corners.filter(c=>dist(...c)>Math.max(32,threshold*1.3)).length>corners.length*.2)throw Error('Background is not uniform. Crop to one full figure on a plain background or use a transparent PNG.');
 const mask=new Uint8Array(w*h),seen=new Uint8Array(w*h),q=new Int32Array(w*h);
 for(let i=0;i<mask.length;i++)mask[i]=rgba[i*4+3]>100&&(alpha||dist(rgba[i*4],rgba[i*4+1],rgba[i*4+2])>=threshold)?1:0;
 const components=[];let maxSize=0,largest=null;
 function flood(start,value,mark){let read=0,end=1;q[0]=start;mark[start]=1;while(read<end){const p=q[read++],x=p%w,y=(p/w)|0;
  for(const k of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(k>=0&&!mark[k]&&mask[k]===value){mark[k]=1;q[end++]=k}}
  return end}
 for(let i=0;i<mask.length;i++)if(mask[i]&&!seen[i]){const n=flood(i,1,seen);if(n>maxSize){if(maxSize)components.push(maxSize);maxSize=n;largest=q.slice(0,n)}else components.push(n)}
 if(!largest||maxSize<.015*w*h)throw Error('No clear foreground figure found. Try adjusting Background tolerance.');
 if(components.some(n=>n>maxSize*.22))throw Error('More than one large foreground component. Crop to a single full character.');
 mask.fill(0);for(const i of largest)mask[i]=1;
 // Fill enclosed holes only. Gaps open to the background (between legs/arms) remain.
 seen.fill(0);for(let x=0;x<w;x++)for(const i of [x,(h-1)*w+x])if(!mask[i]&&!seen[i])flood(i,0,seen);
 for(let y=0;y<h;y++)for(const i of [y*w,y*w+w-1])if(!mask[i]&&!seen[i])flood(i,0,seen);
 for(let i=0;i<mask.length;i++)if(!seen[i])mask[i]=1;
 let x0=w,x1=-1,y0=h,y1=-1,count=0;for(let i=0;i<mask.length;i++)if(mask[i]){const x=i%w,y=(i/w)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);count++}
 const height=y1-y0+1,width=x1-x0+1;
 const tight=x0<1||y0<1||x1>=w-1||y1>=h-1;
 if(tight&&!alpha)throw Error('Silhouette touches the image boundary. Include the complete head, hands and feet with some surrounding background.');
 if(height<h*.4||width/height<.075||width/height>1.4||count/(height*width)<.09||count/(height*width)>.83)throw Error('Silhouette does not look like one full standing figure. Check the mask and crop.');
 return {mask,w,h,x0,x1,y0,y1,height,width,alpha,tight};
}
export function maskFeatures(m,flip=false){
 const center=(m.x0+m.x1+1)/2,out=[];
 for(const t of ROWS){const y=Math.max(m.y0,Math.min(m.y1,Math.floor(m.y1+1-t*m.height)));let lo=m.w,hi=-1,area=0;
  for(let x=m.x0;x<=m.x1;x++)if(m.mask[y*m.w+x]){lo=Math.min(lo,x);hi=Math.max(hi,x);area++}
  if(!area){out.push(0,0,0);continue}
  const a=(lo-center)/m.height,b=(hi+1-center)/m.height;out.push(flip?-b:a,flip?-a:b,area/m.height*.65);
 }
 return out;
}
