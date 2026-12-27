// Native editable NOM v7, same raw-array layout tested in MorphLab's FIT
// exporter. Custom meshes retain original triangle/quad and UV corner order.
import {ARTIST_INDEX_TAG,ARTIST_INDEX_COUNT,artistIndexOffsets} from './artist-index-tag.js';
const enc=new TextEncoder(),align4=n=>Math.ceil(n/4)*4;
export const ownName=(m,ext)=>'PoseLab-'+m.name.replace(/[^a-zA-Z0-9 _-]/g,'_').trim().slice(0,70)+ext;
export function ownOBJ(mesh,v){
 if(v.length!==mesh.positions.length||!v.every(Number.isFinite))throw Error('Invalid posed mesh.');
 const lines=['# PoseLab Own Character – source coordinate system','o '+mesh.name];
 for(let i=0;i<v.length;i+=3)lines.push('v '+v[i]+' '+v[i+1]+' '+v[i+2]);
 for(let i=0;i<mesh.uvs.length;i+=2)lines.push('vt '+mesh.uvs[i]+' '+mesh.uvs[i+1]);
 let g=-1;for(let i=0;i<mesh.faceOffsets.length-1;i++){
  if(mesh.faceGroups[i]!==g){g=mesh.faceGroups[i];lines.push('g '+mesh.groups[g])}
  const face=[];for(let j=mesh.faceOffsets[i];j<mesh.faceOffsets[i+1];j++){const n=mesh.faceIndices[j]+1,u=mesh.uvIndices[j];face.push(u<0?String(n):n+'/'+(u+1))}
  lines.push('f '+face.join(' '));
 }return enc.encode(lines.join('\n')+'\n');
}
export function ownNOM(mesh,v,{layer=false,layerName="POSE",sculptLayers=null,artistRoundtrip=false,nativeSculptOffsets=null,multiresIndexTag=null,nativeUV=null}={}){
 if(v.length!==mesh.positions.length||!v.every(Number.isFinite))throw Error('Invalid posed mesh.');
 if(mesh.partialUV)throw Error('NOM requires a complete UV map or no UVs. OBJ retains partial UVs without loss.');
 let offset=0,parts=[];
 function field(values,type,channels,width,method){
  const direct=((method==='setFloat32'&&values instanceof Float32Array)||(method==='setInt32'&&(values instanceof Int32Array||values instanceof Uint32Array))||(method==='setUint16'&&values instanceof Uint16Array))&&new Uint8Array(new Uint16Array([1]).buffer)[0]===1;
  const data=direct?new Uint8Array(values.buffer,values.byteOffset,values.byteLength):new Uint8Array(values.length*width);if(!direct){const view=new DataView(data.buffer);for(let i=0;i<values.length;i++)view[method](i*width,values[i],true)}
  const entry={count:values.length/channels,type,offset,length:data.length,lz4:false};parts.push([offset,data]);offset+=align4(data.length);return entry;
 }
 const count=mesh.faceOffsets.length-1,quadNative=multiresIndexTag!==null&&mesh.faceOffsets.every((x,i)=>x===i*4)&&mesh.faceIndices.length===count*4&&mesh.uvIndices.length===count*4,faces=quadNative?mesh.faceIndices:new Int32Array(count*4),facesUV=quadNative?mesh.uvIndices:new Int32Array(count*4);if(!quadNative){faces.fill(-1);facesUV.fill(-1);}
 if(!quadNative)for(let i=0;i<count;i++)for(let j=mesh.faceOffsets[i];j<mesh.faceOffsets[i+1];j++){
  let k=i*4+j-mesh.faceOffsets[i];faces[k]=mesh.faceIndices[j];facesUV[k]=mesh.uvIndices[j]
 }
 const native={mesh_type:'mesh',count_vertex:v.length/3,count_face:count,count_uv:mesh.completeUV?mesh.uvs.length/2:0,vertices:field(v,'f32vec3',3,4,'setFloat32'),faces:field(faces,'i32vec4',4,4,'setInt32'),faces_group:field(mesh.faceGroups,'u16',1,2,'setUint16'),groups:mesh.groups.map(name=>({name,color:[.65,.65,.65]})),material:0,layers:[]};
 if(mesh.completeUV){const uv=nativeUV||mesh.uvs.map((x,i)=>i%2?1-x:x);native.uvs=field(uv,'f32vec2',2,4,'setFloat32');native.faces_uv=field(facesUV,'i32vec4',4,4,'setInt32')}
 if(layer){
  if(typeof layerName!=="string"||!layerName.trim()||layerName.length>64||/[\u0000-\u001f]/.test(layerName))throw Error("Invalid sculpt layer name.");
  const offsets=Float32Array.from(v,(x,i)=>Math.fround(x)-Math.fround(mesh.positions[i]));
  if(!offsets.some(x=>x!==0))throw Error('Make a pose change first; a zero-offset sculpt layer has no effect.');
  native.active_layer=0;native.layers=[{name:layerName,factor:1,factor_offset:1,visible:true,visible_offset:true,offsets:field(offsets,'f32vec3',3,4,'setFloat32')}];
  // NOM v7 stores evaluated vertices alongside current-factor offsets.
  // At factor 0 Nomad subtracts the full delta to recover source vertices.
 }
 if(sculptLayers!==null){
  if(layer||!Array.isArray(sculptLayers)||sculptLayers.length>8)throw Error('Invalid distinct sculpt layers.');
  for(const {name,from,to} of sculptLayers){
   if(typeof name!=='string'||!name.trim()||name.length>64||/[\u0000-\u001f]/.test(name)||from?.length!==v.length||to?.length!==v.length||!from.every(Number.isFinite)||!to.every(Number.isFinite))throw Error('Invalid sculpt layer endpoints.');
   const offsets=Float32Array.from(to,(x,i)=>Math.fround(x)-Math.fround(from[i]));
   if(!offsets.some(x=>x!==0))continue;
   native.layers.push({name,factor:1,factor_offset:1,visible:true,visible_offset:true,offsets:field(offsets,'f32vec3',3,4,'setFloat32')});
  }
  if(native.layers.length)native.active_layer=native.layers.length-1;
 }

 if(nativeSculptOffsets!==null||multiresIndexTag!==null){
  if(layer||sculptLayers!==null||artistRoundtrip||![148199,592387,2368763].includes(v.length/3)||![148000,592000,2368000].includes(count)||!Array.isArray(nativeSculptOffsets)||nativeSculptOffsets.length>12||!multiresIndexTag||multiresIndexTag.length!==v.length||!multiresIndexTag.every(Number.isFinite)||!nativeUV||nativeUV.length!==mesh.uvs.length)throw Error('Invalid verified multires sculpt export.');
  for(const l of nativeSculptOffsets){if(typeof l.name!=='string'||!l.name||l.name.length>64||l.name===ARTIST_INDEX_TAG||!Number.isFinite(l.factor)||l.factor<0||l.factor>1||l.offsets?.length!==v.length||!l.offsets.every(Number.isFinite))throw Error('Invalid multires sculpt layer.');
   native.layers.push({name:l.name,factor:l.factor,factor_offset:1,visible:!!l.visible,visible_offset:true,offsets:field(l.offsets,'f32vec3',3,4,'setFloat32')});}
  native.active_layer=native.layers.length-1;
  native.layers.push({name:ARTIST_INDEX_TAG,factor:0,factor_offset:1,visible:false,visible_offset:true,offsets:field(multiresIndexTag,'f32vec3',3,4,'setFloat32')});
 }
 if(artistRoundtrip){
  if(v.length!==ARTIST_INDEX_COUNT*3||count!==37000||!mesh.completeUV||mesh.uvs.length!==38655*2||!mesh.faceOffsets.every((x,i)=>x===i*4)||layer||native.layers.length)throw Error('A round-trip sculpt source must be an original indexed GNM mesh without active sculpt layers.');
  // Vertices above already contain the chosen evaluated sculpt. The tag
  // carries no active deformation: both visibility off and factor zero.
  native.layers.push({name:ARTIST_INDEX_TAG,factor:0,factor_offset:1,visible:false,visible_offset:true,offsets:field(artistIndexOffsets(),'f32vec3',3,4,'setFloat32')});
 }

 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<v.length;i++){let k=i%3;lo[k]=Math.min(lo[k],v[i]);hi[k]=Math.max(hi[k],v[i])}
 const project={meshes:[native],materials:[{version:1,material_type:'opaque',color:[.64,.64,.64],opacity:1,roughness:.6,metalness:0,smooth_shading:1}],scene:[{name:mesh.name,mesh:0,matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],selected:true,selected_main:true,children:[]}],settings:{camera_pivot:lo.map((x,i)=>(x+hi[i])/2),camera_rotation:[0,0,0,1],camera_translation:[0,0,1.5*Math.hypot(...lo.map((x,i)=>hi[i]-x))]}};
 const json=enc.encode(JSON.stringify(project)),binAt=align4(72+json.length),size=binAt+offset,out=new Uint8Array(size),h=new DataView(out.buffer);
 out.set(enc.encode('Nomad Sculpt'));h.setUint32(12,7,true);[size,72,json.length,binAt,offset,0,0].forEach((n,i)=>h.setBigUint64(16+8*i,BigInt(n),true));out.set(json,72);out.fill(32,72+json.length,binAt);for(const [at,data] of parts)out.set(data,binAt+at);return out;
}
