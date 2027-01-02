// Dedicated bounded fibre packing: all tubes already have exclusive vertices.
// Avoid general UV/group split Map and multiple copies of dense source quads.
// Hair only; no changes to Body/Head shared exporters or editable project.
const encoder=new TextEncoder(),align4=n=>Math.ceil(n/4)*4;
const MAX_BYTES=128*1024*1024,MAX_QUADS=2200000;
function validate(m,roughness){
 const v=m.positions,faces=m.faceIndices,fc=m.faceGroups?.length,vc=v?.length/3;
 if(!(v instanceof Float32Array)||!Number.isInteger(vc)||vc<4||!v.every(Number.isFinite)||!(faces instanceof Uint32Array)||!Number.isInteger(fc)||fc<1||fc>MAX_QUADS||faces.length!==fc*4||!(m.faceGroups instanceof Uint16Array)||m.faceOffsets?.length!==fc+1||m.faceOffsets[fc]!==fc*4||!faces.every(i=>i<vc)||!Array.isArray(m.groups)||m.groups.length<1||m.groups.length>8||!m.faceGroups.every(x=>x<m.groups.length)||!Number.isFinite(roughness)||roughness<0||roughness>1||m.colors&&(!(m.colors instanceof Uint8Array)||m.colors.length!==vc*4))throw Error('Invalid dense fibre export.');
 if(m.groupRoughness!==undefined&&(!Array.isArray(m.groupRoughness)||m.groupRoughness.length!==m.groups.length||!m.groupRoughness.every(x=>Number.isFinite(x)&&x>=.15&&x<=1)))throw Error('Invalid fibre layer roughness.');
 return {v,faces,fc,vc};
}
function bounds(v){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<v.length;i+=3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[i+k]);hi[k]=Math.max(hi[k],v[i+k]);}
 return {lo,hi};
}
export function fibreExportBudget(plan,colored=true,layerRoughness=false){
 // Output bytes (not RAM), conservative overestimate including headers and u32 indexes.
 return {nom:plan.vertices*((colored?16:12)+(layerRoughness?1:0))+plan.faces*18+16384,glb:plan.vertices*(colored?28:24)+plan.faces*24+16384};
}
export function buildFibreNOM(m,{roughness=.73}={}){
 const {v,faces,fc,vc}=validate(m,roughness),parts=[];let offset=0;
 function field(a,type,channels){
  const data=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),entry={count:a.length/channels,type,offset,length:data.length,lz4:false};parts.push([offset,data]);offset+=align4(data.length);return entry;
 }
 const mesh={mesh_type:'mesh',count_vertex:vc,count_face:fc,count_uv:0,vertices:field(v,'f32vec3',3),faces:field(faces,'i32vec4',4),faces_group:field(m.faceGroups,'u16',1),groups:m.groups.map(name=>({name,color:[.65,.65,.65]})),material:0,layers:[]};
 // Optional Blender interoperability UVs. Original fibre exports still have none.
 if(m.completeUV){
  if(!(m.uvs instanceof Float32Array)||m.uvs.length%2||!m.uvs.length||!m.uvs.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||!(m.uvIndices instanceof Int32Array)||m.uvIndices.length!==faces.length||!m.uvIndices.every(x=>x>=0&&x<m.uvs.length/2))throw Error('Invalid Blender fibre UVs.');
  mesh.count_uv=m.uvs.length/2;mesh.uvs=field(m.uvs.map((v,i)=>i%2?1-v:v),'f32vec2',2);mesh.faces_uv=field(m.uvIndices,'i32vec4',4);
 }
 if(m.colors)mesh.colors=field(m.colors,'u8rgbm',4);
 if(m.groupRoughness){
  const paint=new Uint8Array(vc),values=m.groupRoughness.map(x=>Math.round(x*255));
  // Every face of each capped tube has the same layer; painterly roughness in the
  // native mesh retains the single editable hair object & exact H30 topology.
  for(let i=0;i<fc;i++){const x=values[m.faceGroups[i]];for(let j=0;j<4;j++)paint[faces[i*4+j]]=x}
  mesh.roughness=field(paint,'u8',1);
 }
 const {lo,hi}=bounds(v),project={meshes:[mesh],materials:[{version:1,material_type:'opaque',color:m.colors?[1,1,1]:[.64,.64,.64],opacity:1,roughness,metalness:0,smooth_shading:1}],scene:[{name:m.name,mesh:0,matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],selected:true,selected_main:true,children:[]}],settings:{camera_pivot:lo.map((x,i)=>(x+hi[i])/2),camera_rotation:[0,0,0,1],camera_translation:[0,0,1.5*Math.hypot(...lo.map((x,i)=>hi[i]-x))]}};
 const json=encoder.encode(JSON.stringify(project)),binAt=align4(72+json.length),size=binAt+offset;
 if(size>MAX_BYTES)throw Error('Fibre NOM would exceed 128 MiB. Choose a lower quad cap or path detail.');
 const out=new Uint8Array(size),h=new DataView(out.buffer);
 out.set(encoder.encode('Nomad Sculpt'));h.setUint32(12,7,true);[size,72,json.length,binAt,offset,0,0].forEach((n,i)=>h.setBigUint64(16+i*8,BigInt(n),true));out.set(json,72);out.fill(32,72+json.length,binAt);for(const [at,data] of parts)out.set(data,binAt+at);return out;
}
export function buildFibreGLB(m,{roughness=.73}={}){
 const {v,faces,fc,vc}=validate(m,roughness),normals=new Float32Array(v.length),groups=m.groupStarts;
 if(!(groups instanceof Uint32Array)||groups.length!==m.groups.length+1||groups[0]!==0||groups[groups.length-1]!==vc||!groups.every((n,i)=>!i||n>=groups[i-1]))throw Error('Invalid compact fibre group ranges.');
 // Area-weighted normals as in the original posed GLB path; no per-vertex
 // JS arrays or hash-map remapping.
 function tri(a,b,c){
  a*=3;b*=3;c*=3;
  const ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],vx=v[c]-v[a],vy=v[c+1]-v[a+1],vz=v[c+2]-v[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  normals[a]+=x;normals[a+1]+=y;normals[a+2]+=z;
  normals[b]+=x;normals[b+1]+=y;normals[b+2]+=z;
  normals[c]+=x;normals[c+1]+=y;normals[c+2]+=z;
 }
 const counts=new Uint32Array(m.groups.length),starts=new Uint32Array(m.groups.length+1);
 for(let i=0;i<fc;i++)counts[m.faceGroups[i]]+=6;
 for(let i=0;i<counts.length;i++)starts[i+1]=starts[i]+counts[i];
 const offsets=starts.slice(0,-1),indices=new Uint32Array(fc*6);
 for(let f=0;f<fc;f++){
  const i=f*4,a=faces[i],b=faces[i+1],c=faces[i+2],d=faces[i+3],g=m.faceGroups[f],o=offsets[g];
  tri(a,b,c);tri(a,c,d);
  const base=groups[g],end=groups[g+1];if(a<base||b<base||c<base||d<base||a>=end||b>=end||c>=end||d>=end)throw Error('Invalid compact fibre group index.');
  indices[o]=a-base;indices[o+1]=b-base;indices[o+2]=c-base;indices[o+3]=a-base;indices[o+4]=c-base;indices[o+5]=d-base;offsets[g]+=6;
 }
 for(let i=0;i<normals.length;i+=3){const n=Math.hypot(normals[i],normals[i+1],normals[i+2]);if(n>1e-15){normals[i]/=n;normals[i+1]/=n;normals[i+2]/=n;}else normals[i+1]=1;}
 const json={asset:{version:'2.0',generator:'PoseLab HairLab'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:m.name,mesh:0}],meshes:[{name:m.name,primitives:[]}],materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]},parts=[];let length=0;
 function accessor(arr,componentType,type,count,target,extra={}){
  const data=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength),at=length;
  length=align4(at+data.byteLength);if(length>MAX_BYTES)throw Error('Fibre GLB exceeds 128 MiB. Choose a lower quad cap or path detail.');
  const bufferView=json.bufferViews.length,id=json.accessors.length;
  json.bufferViews.push({buffer:0,byteOffset:at,byteLength:data.length,target});json.accessors.push({bufferView,componentType,count,type,...extra});parts.push([at,data]);return id;
 }
 for(let i=0;i<counts.length;i++){
  if(!counts[i])continue;
  const start=groups[i],end=groups[i+1],count=end-start,p=v.subarray(start*3,end*3),{lo,hi}=bounds(p);
  const attributes={POSITION:accessor(p,5126,'VEC3',count,34962,{min:lo,max:hi}),NORMAL:accessor(normals.subarray(start*3,end*3),5126,'VEC3',count,34962)};
  if(m.colors)attributes.COLOR_0=accessor(m.colors.subarray(start*4,end*4),5121,'VEC4',count,34962,{normalized:true});
  const material=json.materials.length;
  json.materials.push({name:m.groups[i],pbrMetallicRoughness:{baseColorFactor:m.colors?[1,1,1,1]:[.66,.66,.66,1],metallicFactor:0,roughnessFactor:m.groupRoughness?.[i]??roughness},doubleSided:true});
  json.meshes[0].primitives.push({attributes,indices:accessor(indices.subarray(starts[i],starts[i+1]),5125,'SCALAR',counts[i],34963),material,mode:4});
 }
 json.buffers[0].byteLength=length;
 const j=encoder.encode(JSON.stringify(json)),jlen=align4(j.length),size=28+jlen+length;
 if(size>MAX_BYTES)throw Error('Fibre GLB exceeds 128 MiB. Choose a lower quad cap or path detail.');
 const bytes=new Uint8Array(size),dv=new DataView(bytes.buffer);
 dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,size,true);dv.setUint32(12,jlen,true);dv.setUint32(16,0x4e4f534a,true);bytes.fill(32,20,20+jlen);bytes.set(j,20);
 dv.setUint32(20+jlen,length,true);dv.setUint32(24+jlen,0x004e4942,true);for(const [at,data] of parts)bytes.set(data,28+jlen+at);
 return {bytes,vertexCount:vc,triangleCount:fc*2};
}
