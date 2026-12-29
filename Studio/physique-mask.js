// Controlled single-figure silhouette segmentation against uniform background.
// No ML guessing or uploads; expose mask for inspection.
import {alignmentForMask} from './physique-alignment.js?v=P60.0';
import {ROWS} from './physique-fit.js?v=P62.0';
export function extractMask(rgba,w,h,threshold=38,mode='auto'){
 try{return extractOriginal(rgba,w,h,threshold,mode)}catch(e){
  // Only recover an unrecognised, low-contrast silhouette in Auto. Never
  // replace a successful existing mask, override explicit methods, or bypass
  // the established multiple-figure and boundary refusals.
  if(mode!=='auto'||threshold!==38||!/^No clear foreground figure found/.test(e.message))throw e;
  const rescued=stableLowContrast(rgba,w,h);if(!rescued)throw e;return rescued;
 }
}
function extractOriginal(rgba,w,h,threshold=38,mode='auto'){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<64||h<64||w*h>1024*1024||rgba.length!==w*h*4)throw Error('Choose a full-body reference, at least 64 pixels wide and tall.');
 const corners=[];for(const [x,y] of [[1,1],[w-8,1],[1,h-8],[w-8,h-8]])for(let j=0;j<7;j++)for(let i=0;i<7;i++){let k=((y+j)*w+x+i)*4;corners.push([rgba[k],rgba[k+1],rgba[k+2],rgba[k+3]])}
 // Tight cutouts can occupy most corner patches (especially a profile).
 // Detect genuine transparent exterior from the whole alpha channel and perimeter.
 const alpha=hasExteriorAlpha(rgba,w,h);
 const bg=[0,1,2].map(ch=>corners.map(c=>c[ch]).sort((a,b)=>a-b)[Math.floor(corners.length/2)]);
 const dist=(r,g,b)=>Math.hypot(r-bg[0],g-bg[1],b-bg[2]);
 // The alpha path is authoritative and unaffected by opaque-background controls.
 if(alpha){const mask=new Uint8Array(w*h);for(let i=0;i<mask.length;i++)mask[i]=rgba[i*4+3]>100?1:0;return finishMask(mask,w,h,true,'alpha')}
 if(!['auto','plain','light','dark','texture'].includes(mode))throw Error('Unknown silhouette extraction mode.');
 if(mode==='texture')return texturedStudioMask(rgba,w,h,threshold);
 // Use local luminance background only for a coherent shaded backdrop.
 // Uniform plain images stay on the exact legacy colour-distance path.
 if(mode!=='plain'){
  const estimated=localBackground(rgba,w,h);
  const dominant=estimated.positive>=.025*w*h&&estimated.positive>estimated.negative*4?'light':estimated.negative>=.025*w*h&&estimated.negative>estimated.positive*4?'dark':null;
  const selected=mode==='auto'?(estimated.range>=3&&estimated.coherent?dominant:null):mode;
  if(selected){
   const sign=selected==='light'?1:-1,cut=Math.max(3,threshold/5.4),m=new Uint8Array(w*h);
   for(let i=0;i<m.length;i++)m[i]=rgba[i*4+3]>100&&estimated.delta[i]*sign>=cut?1:0;
   // Bridge short shading breaks, such as the narrow neck of a clay render,
   // without filling the open limb spaces. A bounded diamond closing.
   const radius=Math.max(1,Math.min(6,Math.round(h*.0076)));
   return finishMask(closeSmallGaps(m,w,h,radius),w,h,false,selected);
  }
 }
 if(corners.filter(c=>dist(...c)>Math.max(32,threshold*1.3)).length>corners.length*.2)throw Error('Background is not uniform. Try Light/Dark figure on shaded background or use a transparent PNG.');
 const mask=new Uint8Array(w*h);
 for(let i=0;i<mask.length;i++)mask[i]=rgba[i*4+3]>100&&dist(rgba[i*4],rgba[i*4+1],rgba[i*4+2])>=threshold?1:0;
 return finishMask(mask,w,h,false,'plain');
}
// Lower contrast is acceptable when two independent tolerance values agree
// on the same complete, isolated figure. Restrict this rescue to the already
// supported plain or coherent shaded studio background models.
function stableLowContrast(rgba,w,h){
 if(hasExteriorAlpha(rgba,w,h))return null;
 const background=localBackground(rgba,w,h);
 if(!background.coherent)return null;
 const candidates=[];
 for(const method of background.range<3?['plain']:['light','dark','plain']){
  const levels=method==='plain'?[12,18]:[18,32];
  try{const a=extractOriginal(rgba,w,h,levels[0],method),b=extractOriginal(rgba,w,h,levels[1],method);
   if(a.tight||b.tight||Math.abs(a.y0-b.y0)>1||Math.abs(a.y1-b.y1)>1)continue;
   let n=0,k=0;for(let i=0;i<a.mask.length;i++){n+=a.mask[i]|b.mask[i];k+=a.mask[i]&b.mask[i]}
   if(k/n>=.98)candidates.push({...b,lowContrast:true});
  }catch{}
 }
 // Never silently choose between conflicting plausible masks.
 if(candidates.length!==1)return null;return candidates[0];
}

export function hasExteriorAlpha(rgba,w,h){
 let transparent=0,borderTransparent=0,border=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const clear=rgba[(y*w+x)*4+3]<128;if(clear)transparent++;if(x===0||x===w-1||y===0||y===h-1){border++;if(clear)borderTransparent++}}
 return transparent>=w*h*.02&&borderTransparent>=border*.15;
}
const median=a=>{a.sort((a,b)=>a-b);return a[a.length>>1]};
function localBackground(rgba,w,h){
 const lum=new Float32Array(w*h),left=new Float32Array(h),right=new Float32Array(h),edge=Math.max(3,Math.min(8,Math.round(w*.025)));
 for(let i=0;i<lum.length;i++)lum[i]=(rgba[i*4]+rgba[i*4+1]+rgba[i*4+2])/3;
 for(let y=0;y<h;y++){left[y]=median(Array.from(lum.subarray(y*w,y*w+edge)));right[y]=median(Array.from(lum.subarray((y+1)*w-edge,(y+1)*w)))}
 const delta=new Float32Array(w*h),samples=Array.from(left).concat(Array.from(right)).sort((a,b)=>a-b),percent=p=>samples[Math.floor(p*(samples.length-1))];
 let positive=0,negative=0,rough=0;
 for(let y=0;y<h;y++){
  const a=median(Array.from(left.subarray(Math.max(0,y-2),Math.min(h,y+3)))),b=median(Array.from(right.subarray(Math.max(0,y-2),Math.min(h,y+3))));
  if(y>0&&(Math.abs(left[y]-left[y-1])>18||Math.abs(right[y]-right[y-1])>18))rough++;
  for(let x=0;x<w;x++){const i=y*w+x,d=lum[i]-(a+(b-a)*x/(w-1));delta[i]=d;if(d>15)positive++;else if(d< -15)negative++}
 }
 return {delta,positive,negative,range:percent(.98)-percent(.02),coherent:rough<h*.03&&percent(.98)-percent(.02)<85};
}
// A separate, explicitly chosen method for a textured character against a
// smooth studio backdrop. Unlike the signed light/dark paths, this uses RGB
// colour difference, both light and strong dark contrast, and local texture
// (e.g. a grey patterned garment). Smooth contact shadows are less likely to
// be selected than an indiscriminately lower global RGB threshold.
export function texturedStudioMask(rgba,w,h,threshold=38){
 const edge=Math.max(3,Math.min(8,Math.round(w*.025))),left=[],right=[],lum=new Float32Array(w*h);
 for(let i=0;i<lum.length;i++)lum[i]=(rgba[i*4]+rgba[i*4+1]+rgba[i*4+2])/3;
 for(let y=0;y<h;y++){
  const a=[],b=[];for(let ch=0;ch<3;ch++){
   const l=[],r=[];for(let x=0;x<edge;x++){l.push(rgba[(y*w+x)*4+ch]);r.push(rgba[(y*w+w-1-x)*4+ch])}a.push(median(l));b.push(median(r));
  }left.push(a);right.push(b);
 }
 const smooth=arr=>arr.map((_,y)=>[0,1,2].map(ch=>{const a=[];for(let j=-4;j<=4;j++)a.push(arr[Math.max(0,Math.min(h-1,y+j))][ch]);return median(a)}));
 const l=smooth(left),r=smooth(right),highpass=new Float32Array(w*h),scale=Math.max(12,Math.min(105,threshold))/38;
 // Small-area peak-to-peak response, then local average to distinguish a
 // patterned/edge-rich subject from a low-frequency grey floor shadow.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let lo=255,hi=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const v=lum[Math.max(0,Math.min(h-1,y+dy))*w+Math.max(0,Math.min(w-1,x+dx))];lo=Math.min(lo,v);hi=Math.max(hi,v);
  }highpass[y*w+x]=hi-lo;
 }
 const m=new Uint8Array(w*h);let rough=0,borderCount=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,k=i*4,t=x/(w-1),a=rgba[k]-(l[y][0]+(r[y][0]-l[y][0])*t),b=rgba[k+1]-(l[y][1]+(r[y][1]-l[y][1])*t),c=rgba[k+2]-(l[y][2]+(r[y][2]-l[y][2])*t),brightness=(a+b+c)/3,chroma=Math.max(a,b,c)-Math.min(a,b,c);
  let texture=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)texture+=highpass[Math.max(0,Math.min(h-1,y+dy))*w+Math.max(0,Math.min(w-1,x+dx))];texture/=9;
  // Do not trust the interpolated backdrop when adjacent people, text or
  // busy objects reach the sampled side strips. Ask for a wider clean crop.
  if(x<edge||x>=w-edge){borderCount++;if(texture>=16)rough++}
  if(rgba[k+3]>100&&(chroma>=12*scale||brightness>=20*scale||brightness<=-40*scale||texture>=16*scale))m[i]=1;
 }
 if(rough>borderCount*.12)throw Error('Textured mode needs a clean, smooth backdrop on both sides. Refine the crop to exclude adjacent figures or use the mask editor.');
 const radius=Math.max(1,Math.min(3,Math.round(h*.0026)));
 // Bridge thin appearance-related gaps while suppressing isolated one-pixel
 // specks. Edge replication deliberately retains clipped-figure evidence.
 const cleaned=morphDiamond(closeSmallGaps(m,w,h,radius),w,h,1,[false,true]);
 return finishMask(cleaned,w,h,false,'texture');
}
function closeSmallGaps(src,w,h,radius){return morphDiamond(src,w,h,radius,[true,false])}
function morphDiamond(src,w,h,radius,order){
 let a=src,b=new Uint8Array(src.length);
 for(const dilate of order)for(let pass=0;pass<radius;pass++){
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,n=a[i],l=x?a[i-1]:n,r=x<w-1?a[i+1]:n,t=y?a[i-w]:n,d=y<h-1?a[i+w]:n;b[i]=dilate?(n|l|r|t|d):(n&l&r&t&d)}
  [a,b]=[b,a];
 }
 return a;
}
function finishMask(mask,w,h,alpha,method){
 const seen=new Uint8Array(w*h),q=new Int32Array(w*h);
 const components=[];let maxSize=0,largest=null;
 function flood(start,value,mark){let read=0,end=1;q[0]=start;mark[start]=1;while(read<end){const p=q[read++],x=p%w,y=(p/w)|0;
  for(const k of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(k>=0&&!mark[k]&&mask[k]===value){mark[k]=1;q[end++]=k}}
  return end}
 for(let i=0;i<mask.length;i++)if(mask[i]&&!seen[i]){const n=flood(i,1,seen);if(n>maxSize){if(maxSize)components.push(maxSize);maxSize=n;largest=q.slice(0,n)}else components.push(n)}
 if(!largest||maxSize<.015*w*h)throw Error('No clear foreground figure found. Try adjusting Background tolerance.');
 if(components.some(n=>n>maxSize*.22))throw Error('More than one large foreground component. Crop to a single full character.');
 mask.fill(0);for(const i of largest)mask[i]=1;
 // Authoritative alpha distinguishes enclosed background (e.g. hands on
 // hips) from opaque shading breaks. Do not fill transparent negative space.
 if(alpha)return maskBounds(mask,w,h,true,method);
 // Opaque detector only: fill enclosed holes. Gaps open to background remain.
 seen.fill(0);for(let x=0;x<w;x++)for(const i of [x,(h-1)*w+x])if(!mask[i]&&!seen[i])flood(i,0,seen);
 for(let y=0;y<h;y++)for(const i of [y*w,y*w+w-1])if(!mask[i]&&!seen[i])flood(i,0,seen);
 if(method==='texture'){
  // Some angled standing views have touching shoes or hands on hips: the
  // background gap can be enclosed even though it is genuine negative space.
  // Repair only small appearance-related holes in this explicit method.
  const smallHole=Math.max(6,Math.round(h*h*.001));
  for(let i=0;i<mask.length;i++)if(!mask[i]&&!seen[i]){const n=flood(i,0,seen);if(n<=smallHole)for(let k=0;k<n;k++)mask[q[k]]=1}
 }else for(let i=0;i<mask.length;i++)if(!seen[i])mask[i]=1;
 return maskBounds(mask,w,h,alpha,method);
}
function maskBounds(mask,w,h,alpha,method){
 let x0=w,x1=-1,y0=h,y1=-1,count=0;for(let i=0;i<mask.length;i++)if(mask[i]){const x=i%w,y=(i/w)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);count++}
 const height=y1-y0+1,width=x1-x0+1;
 const tight=x0<1||y0<1||x1>=w-1||y1>=h-1;
 if(tight&&!alpha)throw Error('Silhouette touches the image boundary. Include the complete head, hands and feet with some surrounding background.');
 if(height<h*.4||width/height<.075||width/height>1.4||count/(height*width)<.09||count/(height*width)>.83)throw Error('Silhouette does not look like one full standing figure. Check the mask and crop.');
 return {mask,w,h,x0,x1,y0,y1,height,width,alpha,tight,method};
}
// User-authored mask must retain exact painted pixels. Do not fill holes,
// silently drop disconnected strokes, or mutate the draft on validation.
export function validateEditedMask(mask,w,h,alpha=false){
 if(!(mask instanceof Uint8Array)||!Number.isInteger(w)||!Number.isInteger(h)||w<64||h<64||w*h>1024*1024||mask.length!==w*h)throw Error('Invalid silhouette dimensions.');
 const first=mask.indexOf(1);if(first<0)throw Error('Paint the complete character before applying.');
 const seen=new Uint8Array(mask.length),q=new Int32Array(mask.length);let read=0,end=1;q[0]=first;seen[first]=1;
 while(read<end){const i=q[read++],x=i%w,y=(i/w)|0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy,k=yy*w+xx;if(xx>=0&&xx<w&&yy>=0&&yy<h&&mask[k]===1&&!seen[k]){seen[k]=1;q[end++]=k}}
 }
 let count=0;for(let i=0;i<mask.length;i++){if(mask[i]>1)throw Error('Invalid painted mask values.');count+=mask[i]}
 if(count!==end)throw Error('Connect disconnected foreground areas or erase stray pixels before applying.');
 if(count<.015*w*h)throw Error('Paint the complete character before applying.');
 return maskBounds(mask.slice(),w,h,alpha,'manual');
}
export function maskFeatures(m,flip=false,guides=null){
 const {center,height,soleY}=alignmentForMask(m,guides),out=[];
 for(const t of ROWS){const y=Math.max(m.y0,Math.min(m.y1,Math.floor(soleY-t*height)));let lo=m.w,hi=-1,area=0;
  for(let x=m.x0;x<=m.x1;x++)if(m.mask[y*m.w+x]){lo=Math.min(lo,x);hi=Math.max(hi,x);area++}
  if(!area){out.push(0,0,0);continue}
  const a=(lo-center)/height,b=(hi+1-center)/height;out.push(flip?-b:a,flip?-a:b,area/height*.65);
 }
 return out;
}

// Profile orientation hint from the toe extension relative to the ankle.
// Return null instead of guessing when the feet are obscured or too symmetric.
export function detectSideDirection(m){
 if(!m||!m.mask||m.height<64)return null;
 const span=t=>{const y=Math.max(m.y0,Math.min(m.y1,Math.floor(m.y1-t*m.height)));let lo=m.w,hi=-1;for(let x=m.x0;x<=m.x1;x++)if(m.mask[y*m.w+x]){lo=Math.min(lo,x);hi=Math.max(hi,x)}return hi>=lo?[(lo+hi)/2,hi-lo+1]:null};
 const toes=[.012,.022,.03].map(span),ankles=[.065,.08,.095].map(span);if([...toes,...ankles].some(x=>!x))return null;
 const mean=(a,i)=>a.reduce((z,x)=>z+x[i],0)/a.length,dx=(mean(toes,0)-mean(ankles,0))/m.height,foot=mean(toes,1),ankle=mean(ankles,1);
 if(Math.abs(dx)<.012||foot<ankle*1.25||Math.abs(dx)>.12)return null;
 return dx>0?'right':'left';
}
