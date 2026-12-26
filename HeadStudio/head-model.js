// Official Apache-2.0 Google GNM Head v4 data; verified before parsing.
// Read only known numeric NPY arrays from NPZ; no object deserialization.
export const MODEL_URL='https://huggingface.co/google/gnm-v4/resolve/8d61589a34a9d2edbaf29a36bf280421f3aab632/v4_0/gnm_head.npz';
export const GLR_ROOT='https://huggingface.co/google/glr-v4/resolve/e7139c988ea7c1c6f0fc481fc0a5d7198f0f217a/v4_0/tflite/glr_head_small/';
export const MODEL_SHA='89bfb586614cf9baf7afbbe552877d6e96ea9d1877117fb8d01ebca0b0a2fc44',GLR_SHA='3bc19356b095dd4973e9781c771eb0838787f7dc5c3e1544b56c7670d01cb174',META_SHA='6e3426d4e9d84eeef0fc6fd29b00ed01ce7ea57d7da85e729a00c16bf41102b2';
export const V=17821,Q=17662,ID=100,EX_IDS=[...Array.from({length:12},(_,i)=>i),...Array.from({length:12},(_,i)=>100+i),...Array.from({length:32},(_,i)=>200+i)];
export async function verifiedAsset(url,sha,size,max=120*1024*1024,progress=()=>{}){
 if(!Number.isSafeInteger(size)||size<1||size>max)throw Error('Unexpected head asset size');
 let cache;try{cache=await caches.open('poselab-head-p12-assets-v1')}catch{}
 let response=cache&&await cache.match(url),fromCache=!!response;
 if(!response)response=await fetch(url,{mode:'cors',credentials:'omit'});
 if(!response.ok)throw Error('Head asset download failed: '+response.status);
 let bytes;
 try{
  progress({loaded:0,total:size,cached:fromCache,stage:'read'});
  if(response.body?.getReader){
   const reader=response.body.getReader();let at=0;bytes=new Uint8Array(size);
   try{while(true){const {done,value}=await reader.read();if(done)break;if(at+value.length>size){await reader.cancel();throw Error('Unexpected head asset size')}bytes.set(value,at);at+=value.length;progress({loaded:at,total:size,cached:fromCache,stage:'read'})}}
   finally{reader.releaseLock()}
   if(at!==size)throw Error('Unexpected head asset size');
  }else{bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length!==size)throw Error('Unexpected head asset size')}
  progress({loaded:size,total:size,cached:fromCache,stage:'verify'});
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==sha)throw Error('Head asset checksum mismatch. Retry installation.');
 }catch(e){if(fromCache)try{await cache.delete(url)}catch{}throw e}
 if(cache&&!fromCache){progress({loaded:size,total:size,cached:false,stage:'cache'});try{await cache.put(url,new Response(bytes,{headers:{'content-type':'application/octet-stream'}}))}catch{}}
 return bytes;
}
function zipDirectory(data){
 const d=new DataView(data.buffer,data.byteOffset,data.byteLength);let end=-1;
 for(let i=data.length-22;i>=Math.max(0,data.length-65557);i--)if(d.getUint32(i,true)===0x06054b50){end=i;break}
 if(end<0)throw Error('Invalid GNM NPZ directory.');
 const count=d.getUint16(end+10,true),entries=new Map();let p=d.getUint32(end+16,true);
 if(count>100)throw Error('Unexpected NPZ entry count.');
 for(let k=0;k<count;k++){
  if(d.getUint32(p,true)!==0x02014b50)throw Error('Invalid NPZ central entry');
  const method=d.getUint16(p+10,true),compressed=d.getUint32(p+20,true),size=d.getUint32(p+24,true),nl=d.getUint16(p+28,true),xl=d.getUint16(p+30,true),cl=d.getUint16(p+32,true),local=d.getUint32(p+42,true);
  const name=new TextDecoder().decode(data.subarray(p+46,p+46+nl));
  if(d.getUint32(local,true)!==0x04034b50||size>100*1024*1024||![0,8].includes(method))throw Error('Invalid bounded NPZ asset');
  const start=local+30+d.getUint16(local+26,true)+d.getUint16(local+28,true);
  if(start+compressed>data.length||entries.has(name))throw Error('Invalid NPZ bounds');
  entries.set(name,{method,size,data:data.subarray(start,start+compressed)});p+=46+nl+xl+cl;
 }
 return entries;
}
async function numeric(entries,name,shape,dtype){
 const e=entries.get(name+'.npy');if(!e)throw Error('Missing '+name);
 const bytes=e.method===0?e.data:new Uint8Array(await new Response(new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
 if(bytes.length!==e.size||bytes[0]!==147||String.fromCharCode(...bytes.subarray(1,6))!=='NUMPY')throw Error('Invalid NPY '+name);
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),headerStart=bytes[6]===1?10:12,length=bytes[6]===1?view.getUint16(8,true):view.getUint32(8,true);
 const header=new TextDecoder().decode(bytes.subarray(headerStart,headerStart+length)),actual=header.match(/'shape':\s*\(([^)]*)\)/)?.[1].split(',').map(s=>s.trim()).filter(Boolean).map(Number);
 if(!actual||actual.join(',')!==shape.join(',')||!header.includes("'descr': '"+dtype+"'")||!header.includes("'fortran_order': False"))throw Error('Unexpected NPY shape '+name);
 const count=shape.reduce((a,b)=>a*b,1),offset=headerStart+length;
 if(offset+count*4!==bytes.length)throw Error('Unexpected NPY length');
 const raw=bytes.buffer.slice(bytes.byteOffset+offset,bytes.byteOffset+offset+count*4);
 return dtype==='<f4'?new Float32Array(raw):new Int32Array(raw);
}
function selectModes(full,modes){let out=new Float32Array(modes.length*V*3);for(let i=0;i<modes.length;i++)out.set(full.subarray(modes[i]*V*3,(modes[i]+1)*V*3),i*V*3);return out;}
export async function readHeadModel(data,meta){
 const entries=zipDirectory(data),indices=meta?.signatures?.[0]?.tasks?.[0]?.landmarks?.landmark_indices;
 if(indices?.length!==729||indices.some(i=>!Number.isInteger(i)||i<0||i>=V))throw Error('Invalid official GLR vertex mapping.');
 const base=await numeric(entries,'template_vertex_positions',[V,3],'<f4'),quads=await numeric(entries,'quads',[Q,4],'<i4'),uvs=await numeric(entries,'quad_uvs',[Q,4,2],'<f4'),triangles=await numeric(entries,'triangles',[Q*2,3],'<i4');
 const identity=selectModes(await numeric(entries,'vertex_identity_basis',[253,V,3],'<f4'),Array.from({length:ID},(_,i)=>i));
 const expression=selectModes(await numeric(entries,'expression_basis',[383,V,3],'<f4'),EX_IDS);
 const groups=await numeric(entries,'vertex_groups',[46,V],'<f4');
 // Official group order: skin_exterior is 1. Omit hidden internal eyes,
 // teeth and tongue from P12.0 geometric fit rather than guessing motion.
 const active=indices.map((v,i)=>groups[V+v]>.5?i:-1).filter(i=>i>=0);
 if(active.length!==621)throw Error('Unexpected GNM skin landmark mapping.');
 const n=active.length,landmarkBase=new Float64Array(n*3),landmarkId=new Float32Array(ID*n*3),landmarkEx=new Float32Array(EX_IDS.length*n*3);
 const centre=[0,.26,.025];
 for(let a=0;a<n;a++){
  const k=indices[active[a]]*3;for(let j=0;j<3;j++){landmarkBase[a*3+j]=base[k+j]-centre[j];
   for(let m=0;m<ID;m++)landmarkId[(m*n+a)*3+j]=identity[m*V*3+k+j];
   for(let m=0;m<EX_IDS.length;m++)landmarkEx[(m*n+a)*3+j]=expression[m*V*3+k+j];}
 }
 if(!base.every(Number.isFinite)||!quads.every(x=>x>=0&&x<V)||!triangles.every(x=>x>=0&&x<V)||!uvs.every(Number.isFinite))throw Error('Invalid verified GNM geometry.');
 return {base,identity,expression,quads,uvs,triangles,indices,active,centre,landmarkBase,landmarkId,landmarkEx,ni:ID,ne:EX_IDS.length,n};
}
export function evaluateHead(m,id,ex=null,strength=1,expressionStrength=strength){
 if(!Number.isFinite(strength)||strength<0||strength>1||!Number.isFinite(expressionStrength)||expressionStrength<0||expressionStrength>1)throw Error("Invalid head strength.");
 if(id.length!==m.ni||!id.every(x=>Number.isFinite(x)&&Math.abs(x)<=3.001)||ex&&(ex.length!==m.ne||!ex.every(x=>Number.isFinite(x)&&Math.abs(x)<=3.001)))throw Error('Invalid head coefficients');
 const out=m.base.slice(),stride=out.length;
 for(let k=0;k<id.length;k++){const c=id[k]*strength;if(c)for(let i=0;i<stride;i++)out[i]+=m.identity[k*stride+i]*c}
 if(ex)for(let k=0;k<ex.length;k++){const c=ex[k]*expressionStrength;if(c)for(let i=0;i<stride;i++)out[i]+=m.expression[k*stride+i]*c}
 return out;
}
export function headMesh(m){return {name:'GNM Head',positions:m.base,faceIndices:m.quads,faceOffsets:Int32Array.from({length:Q+1},(_,i)=>i*4),uvIndices:Int32Array.from({length:Q*4},(_,i)=>i),uvs:m.uvs,faceGroups:new Uint16Array(Q),groups:['GNM Head'],completeUV:true,partialUV:false}}
