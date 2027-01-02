// Bake optional tiled BoxLab material into the existing UV atlas, not into
// geometry. Caller explicitly chooses a seamless swatch; 1x preserves bytes.
import {checkPNG} from './materials.js?v=C8.0';
export async function bakeFabricRepeat(maps,repeat,size=1024){
 if(![1,2,4,8,16].includes(repeat)||![1024,2048].includes(size))throw Error('Unsupported fabric repeat.');
 if(repeat===1)return maps;
 const output={};
 for(const [key,bytes] of Object.entries(maps)){
  checkPNG(bytes);
  const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  try{
   const context=canvas.getContext('2d',{willReadFrequently:key==='normal'}),tile=size/repeat;
   context.imageSmoothingQuality='high';
   for(let y=0;y<repeat;y++)for(let x=0;x<repeat;x++)context.drawImage(bitmap,x*tile,y*tile,tile,tile);
   // Filtered tangent normals are renormalized; no UV rotation is implied.
   if(key==='normal'){
    const im=context.getImageData(0,0,size,size),d=im.data;
    for(let i=0;i<d.length;i+=4){let x=d[i]/127.5-1,y=d[i+1]/127.5-1,z=d[i+2]/127.5-1;const n=Math.hypot(x,y,z);if(n<.01){x=0;y=0;z=1;}else{x/=n;y/=n;z/=n;}d[i]=Math.round((x+1)*127.5);d[i+1]=Math.round((y+1)*127.5);d[i+2]=Math.round((z+1)*127.5);}
    context.putImageData(im,0,0);
   }
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Fabric bake failed.')),'image/png'));
   output[key]=new Uint8Array(await blob.arrayBuffer());checkPNG(output[key]);
  }finally{bitmap.close();canvas.width=canvas.height=0;}
 }
 return output;
}
