// Explicit, portable, private head-reference set. Stores only locally decoded
// PNG pixels + crop parameters, not model inference or fitted identity.
const LIMIT=32*1024*1024,MAX=1600;
function b64(bytes){let chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(''))}
function raw(s){if(typeof s!=='string'||s.length>LIMIT||s.length%4)throw Error('Invalid reference image bytes.');let decoded;try{decoded=atob(s)}catch{throw Error('Invalid reference image encoding.')}const a=new Uint8Array(decoded.length);for(let i=0;i<a.length;i++)a[i]=decoded.charCodeAt(i);return a}
function pngSize(bytes){if(bytes.length<33||![137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82].every((v,i)=>bytes[i]===v))throw Error('Head reference must contain a PNG raster.');const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=d.getUint32(16),h=d.getUint32(20);if(w<1||h<1||w>MAX||h>MAX)throw Error('Head reference image exceeds 1600 px.');return {w,h}}
function meta(v){
 if(typeof v?.name!=='string'||!v.name.length||v.name.length>180||!Number.isFinite(v.x)||v.x<0||v.x>1||!Number.isFinite(v.y)||v.y<0||v.y>1||!Number.isFinite(v.size)||v.size<0.01||v.size>1.3||typeof v.sample!=='boolean')throw Error('Invalid saved head crop.');
 return {name:v.name,x:v.x,y:v.y,size:v.size,sample:v.sample}
}
function validateCount(views,selected){if(!Array.isArray(views)||views.length<1||views.length>5||!Number.isInteger(selected)||selected<0||selected>=views.length)throw Error('Choose one to five saved head reference views.');if(views.some(v=>v.sample)&&!views.every(v=>v.sample))throw Error('Google sample and own references must remain separate.')}
export function encodeHeadReferenceText(views,selected){
 validateCount(views,selected);let total=0;
 const records=views.map(v=>{const m=meta(v),dim=pngSize(v.bytes);total+=v.bytes.length;if(total>LIMIT*.70)throw Error('Head reference set exceeds 32 MiB. Use fewer or smaller photos.');return {...m,...dim,png:b64(v.bytes)}});
 const text=JSON.stringify({format:'PoseLab head references',version:1,selected,views:records});if(text.length>LIMIT)throw Error('Head reference set exceeds 32 MiB.');return text;
}
export function parseHeadReferenceText(text){
 if(typeof text!=='string'||text.length>LIMIT)throw Error('Head reference set exceeds 32 MiB.');let p;try{p=JSON.parse(text)}catch{throw Error('Cannot read saved head references.')}
 if(p?.format!=='PoseLab head references'||p.version!==1)throw Error('Choose a PoseLab .poseheadrefs file.');
 validateCount(p.views,p.selected);
 const views=p.views.map(v=>{const m=meta(v),bytes=raw(v.png),dim=pngSize(bytes);if(v.w!==dim.w||v.h!==dim.h)throw Error('Head reference dimensions do not match the image.');return {...m,...dim,bytes}});
 return {selected:p.selected,views};
}
export async function saveHeadReferenceSet(views,selected){
 const records=[];let total=0;
 for(const v of views){const blob=await new Promise((resolve,reject)=>v.image.toBlob(b=>b?resolve(b):reject(Error('Could not encode reference PNG.')),'image/png'));total+=blob.size;if(total>LIMIT*.70)throw Error('Head reference set exceeds 32 MiB. Use fewer or smaller photos.');records.push({...meta(v),bytes:new Uint8Array(await blob.arrayBuffer())})}
 return encodeHeadReferenceText(records,selected);
}
export async function readHeadReferenceSet(file,decodePhoto){
 if(!file||file.size>LIMIT)throw Error('Choose a .poseheadrefs file under 32 MiB.');
 const pack=parseHeadReferenceText(await file.text()),views=[];
 for(const v of pack.views){const canvas=await decodePhoto(new File([v.bytes],v.name+'.png',{type:'image/png'}));if(canvas.width!==v.w||canvas.height!==v.h)throw Error('Saved head image could not be restored at its exact size.');views.push({...meta(v),image:canvas,detected:null})}
 return {selected:pack.selected,views};
}
