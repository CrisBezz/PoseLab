// NOM v7 raw-array profile adapted from CrisBezz/MorphLab nomad-export.mjs and BoxLab share pattern.
const enc=new TextEncoder(),align4=n=>Math.ceil(n/4)*4;
export function objBytes(v,{quads,uvs,uvFaces}){let lines=['# PoseLab - Google GNM Body v4 (metres)','o PoseLab_GNM'];for(let i=0;i<v.length;i+=3)lines.push('v '+v.slice(i,i+3).join(' '));for(let i=0;i<uvs.length;i+=2)lines.push('vt '+uvs.slice(i,i+2).join(' '));for(let i=0;i<quads.length;i+=4)lines.push('f '+Array.from({length:4},(_,j)=>(quads[i+j]+1)+'/'+(uvFaces[i+j]+1)).join(' '));return enc.encode(lines.join('\n')+'\n')}
export function nomBytes(v,{quads,uvs,uvFaces},{baseVertices=null}={}){if(v.length!==37105*3||v.some(n=>!Number.isFinite(n)))throw Error('Invalid posed mesh');let offset=0,parts=[];function field(a,type,channels,write,width){let bytes=new Uint8Array(a.length*width),dv=new DataView(bytes.buffer);for(let i=0;i<a.length;i++)dv[write](i*width,a[i],true);let desc={count:a.length/channels,type,offset,length:bytes.length,lz4:false};parts.push([offset,bytes]);offset+=align4(bytes.length);return desc}
 let uv=uvs.map((n,i)=>i%2?1-n:n),mesh={mesh_type:'mesh',count_vertex:v.length/3,count_uv:uv.length/2,count_face:quads.length/4,vertices:field(v,'f32vec3',3,'setFloat32',4),uvs:field(uv,'f32vec2',2,'setFloat32',4),faces:field(quads,'i32vec4',4,'setInt32',4),faces_uv:field(uvFaces,'i32vec4',4,'setInt32',4),faces_group:field(new Uint16Array(quads.length/4),'u16',1,'setUint16',2),groups:[{name:'GNM Body',color:[.65,.65,.65]}],material:0,layers:[]};
 if(baseVertices!==null){
  if(baseVertices.length!==v.length||!baseVertices.every(Number.isFinite))throw Error('Invalid neutral GNM geometry.');
  const offsets=Float32Array.from(v,(x,i)=>Math.fround(x)-Math.fround(baseVertices[i]));
  if(!offsets.some(x=>x!==0))throw Error('Make a pose change first; a zero-offset sculpt layer has no effect.');
  mesh.active_layer=0;mesh.layers=[{name:'POSE',factor:1,factor_offset:1,visible:true,visible_offset:true,offsets:field(offsets,'f32vec3',3,'setFloat32',4)}];
 }
 let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<v.length;i++){let k=i%3;lo[k]=Math.min(lo[k],v[i]);hi[k]=Math.max(hi[k],v[i]);}let project={meshes:[mesh],materials:[{version:1,material_type:'opaque',color:[.64,.64,.64],opacity:1,roughness:.6,metalness:0,smooth_shading:1}],scene:[{name:'PoseLab GNM',mesh:0,matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],selected:true,selected_main:true,children:[]}],settings:{camera_pivot:lo.map((n,i)=>(n+hi[i])/2),camera_rotation:[0,0,0,1],camera_translation:[0,0,1.5*Math.hypot(...lo.map((n,i)=>hi[i]-n))]}};let json=enc.encode(JSON.stringify(project)),jsonAt=72,binAt=align4(jsonAt+json.length),size=binAt+offset,out=new Uint8Array(size),head=new DataView(out.buffer);out.set(enc.encode('Nomad Sculpt'));head.setUint32(12,7,true);[size,jsonAt,json.length,binAt,offset,0,0].forEach((n,i)=>head.setBigUint64(16+i*8,BigInt(n),true));out.set(json,jsonAt);out.fill(32,jsonAt+json.length,binAt);for(let [at,data] of parts)out.set(data,binAt+at);return out}
export const NOM_NAME='PoseLab-GNM.nom';
export const NOM_MIME='application/x-nomad-sculpt';
export function download(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
export function downloadNomad(bytes,name=NOM_NAME){download(bytes,name,NOM_MIME)}
// A successful Web Share only means iPadOS accepted the file for sharing.
// It cannot tell the page which applications are offered or were chosen.
// Prefer generic binary metadata, then an extension-only file or the legacy
// native MIME. A separate fresh-tap alternate is available if Nomad is absent.
// Keep the actual .nom filename and binary bytes identical to normal export.
export async function openNomad(bytes,{alternate=false,name=NOM_NAME}={}){
 const types=alternate?['',NOM_MIME,'application/octet-stream']:['application/octet-stream','',NOM_MIME];
 if(typeof navigator.share==='function'&&typeof File!=='undefined'){
  for(const type of types){
   const file=new File([bytes],name,{type});
   try{if(navigator.canShare&&!navigator.canShare({files:[file]}))continue}catch{continue}
   if(navigator.userActivation?.isActive===false)return {status:'retry',type};
   try{await navigator.share({files:[file]});return {status:'shared',type}}
   catch(e){if(e.name==='AbortError')return {status:'cancelled',type};return {status:'retry',type}}
  }
 }
 downloadNomad(bytes,name);return {status:'downloaded'};
}
