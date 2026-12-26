import {loadLiteRt,loadAndCompile,Tensor} from '@litertjs/core';
const status=document.querySelector('#status');
try {
 const t=performance.now();await loadLiteRt('./node_modules/@litertjs/core/wasm/');const loaded=performance.now();
 const model=await loadAndCompile('./model.tflite',{accelerator:'wasm'});const compiled=performance.now();
 const results=[];
 for(let n=1;n<=4;n++){
  const label='image_0'+n,bytes=new Uint8Array(await (await fetch(label+'.rgb')).arrayBuffer());
  const input=new Tensor(bytes,[1,448,448,3]);let begin=performance.now();
  const outs=await model.run('serving_default',{image:input});
  const arrays={};for(const [k,v] of Object.entries(outs)){arrays[k]=Array.from(await v.data());v.delete()}
  const ms=performance.now()-begin;input.delete();
  const points=arrays.landmarks_pixel,variance=arrays.landmarks_variances;
  if(points.length!==1458||variance.length!==729||!points.every(Number.isFinite)||!variance.every(v=>Number.isFinite(v)&&v>0))throw Error('invalid outputs');
  const im=await createImageBitmap(await (await fetch(label+'.png')).blob()),canvas=document.createElement('canvas');canvas.width=448;canvas.height=448;document.body.append(canvas);const cx=canvas.getContext('2d');cx.drawImage(im,0,0);im.close();cx.fillStyle='#00ff70';for(let i=0;i<points.length;i+=2){cx.beginPath();cx.arc(points[i],points[i+1],1.5,0,Math.PI*2);cx.fill()}
  results.push({label,ms,points,variance});
 }
 model.delete();
 window.result={initMs:loaded-t,compileMs:compiled-loaded,results};status.textContent='Done';
}catch(e){status.textContent=e.stack||e.message;window.error=String(e)}
