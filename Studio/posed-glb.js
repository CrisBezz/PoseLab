// Baked glTF 2.0 interchange. Original OBJ/NOM remain the authoritative quad
// and indexed UV formats; glTF needs triangles and per-vertex UVs/normals.
// Split only at UV and group boundaries; no positional welding/decimation.
const enc=new TextEncoder(),align4=n=>(n+3)&~3;
const MAX_VERTICES=1500000,MAX_BYTES=128*1024*1024;
export function canonicalMesh(top){
 const n=top.quads.length/4;
 return {name:'PoseLab GNM',faceOffsets:Uint32Array.from({length:n+1},(_,i)=>i*4),faceIndices:top.quads,uvIndices:top.uvFaces,uvs:top.uvs,completeUV:true,partialUV:false,faceGroups:new Uint16Array(n),groups:['GNM Body']};
}
function normals(v,m){
 const n=new Float32Array(v.length);
 const tri=(a,b,c)=>{
  a*=3;b*=3;c*=3;
  const ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],vx=v[c]-v[a],vy=v[c+1]-v[a+1],vz=v[c+2]-v[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  for(const i of [a,b,c]){n[i]+=x;n[i+1]+=y;n[i+2]+=z}
 };
 for(let f=0;f<m.faceOffsets.length-1;f++){const a=m.faceOffsets[f],b=m.faceOffsets[f+1],p=m.faceIndices;tri(p[a],p[a+1],p[a+2]);if(b-a===4)tri(p[a],p[a+2],p[a+3])}
 for(let i=0;i<n.length;i+=3){const len=Math.hypot(n[i],n[i+1],n[i+2]);if(len>1e-15&&Number.isFinite(len)){n[i]/=len;n[i+1]/=len;n[i+2]/=len}else{n[i]=0;n[i+1]=1;n[i+2]=0}}
 return n;
}
export function buildPosedGLB(m,v){
 if(m.partialUV)throw Error('GLB needs complete UVs or no UVs. Use OBJ to retain this partial UV mapping.');
 if(v.length%3||!v.every(Number.isFinite)||v.length<9)throw Error('Invalid posed mesh.');
 const n=normals(v,m),hasUV=m.completeUV,uvStride=m.uvs.length/2+1;
 // Partition source polygon indices without duplicating the underlying mesh.
 const groupCount=m.groups.length,fc=m.faceOffsets.length-1;
 const counts=new Uint32Array(groupCount),starts=new Uint32Array(groupCount+1);
 for(let f=0;f<fc;f++)counts[m.faceGroups[f]]++;
 for(let g=0;g<groupCount;g++)starts[g+1]=starts[g]+counts[g];
 const order=new Uint32Array(fc),cursor=starts.slice(0,groupCount);
 for(let f=0;f<fc;f++)order[cursor[m.faceGroups[f]]++]=f;
 const json={asset:{version:'2.0',generator:'PoseLab'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:m.name,mesh:0}],meshes:[{name:m.name,primitives:[]}],materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]};
 let length=0,vertexCount=0,triangleCount=0;
 const parts=[];
 function accessor(arr,componentType,type,count,target,extra={}){
  const at=length,bytes=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength);length=align4(at+bytes.length);
  if(length>MAX_BYTES)throw Error('GLB would exceed 128 MiB. Use OBJ/NOM or a smaller mesh.');
  const view=json.bufferViews.length;json.bufferViews.push({buffer:0,byteOffset:at,byteLength:bytes.length,target});
  const idx=json.accessors.length;json.accessors.push({bufferView:view,componentType,count,type,...extra});parts.push([at,bytes]);return idx;
 }
 for(let g=0;g<groupCount;g++){
  if(!counts[g])continue;
  const map=new Map(),source=[],tex=[];
  let indexCount=0;
  for(let k=starts[g];k<starts[g+1];k++){const f=order[k],c=m.faceOffsets[f+1]-m.faceOffsets[f];indexCount+=(c-2)*3}
  const ix=new Uint32Array(indexCount);let o=0;
  function get(i){
   const a=m.faceIndices[i],u=hasUV?m.uvIndices[i]:-1;
   const key=hasUV?a*uvStride+u+1:a;
   let dest=map.get(key);
   if(dest===undefined){dest=source.length;if(++vertexCount>MAX_VERTICES)throw Error('GLB needs more than 1,500,000 vertices after UV/group splitting. Use OBJ or NOM to preserve the indexed mesh.');map.set(key,dest);source.push(a);if(hasUV)tex.push(u)}
   return dest;
  }
  for(let k=starts[g];k<starts[g+1];k++){
   const f=order[k],a=m.faceOffsets[f],b=m.faceOffsets[f+1],i=get(a),j=get(a+1),l=get(a+2);
   ix[o++]=i;ix[o++]=j;ix[o++]=l;if(b-a===4){ix[o++]=i;ix[o++]=l;ix[o++]=get(a+3)}
  }
  triangleCount+=indexCount/3;
  const positions=new Float32Array(source.length*3),norm=new Float32Array(source.length*3),uv=hasUV?new Float32Array(source.length*2):null,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<source.length;i++){
   const a=source[i]*3,b=i*3;for(let k=0;k<3;k++){const x=v[a+k];positions[b+k]=x;norm[b+k]=n[a+k];lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)}
   if(uv){uv[2*i]=m.uvs[2*tex[i]];uv[2*i+1]=1-m.uvs[2*tex[i]+1]}
  }
  const attributes={POSITION:accessor(positions,5126,'VEC3',source.length,34962,{min:lo,max:hi}),NORMAL:accessor(norm,5126,'VEC3',source.length,34962)};
  if(uv)attributes.TEXCOORD_0=accessor(uv,5126,'VEC2',source.length,34962);
  const material=json.materials.length;json.materials.push({name:m.groups[g],pbrMetallicRoughness:{baseColorFactor:[.66,.66,.66,1],metallicFactor:0,roughnessFactor:.78},doubleSided:true});
  const short=source.length<=65535,indices=accessor(short?Uint16Array.from(ix):ix,short?5123:5125,'SCALAR',ix.length,34963);
  json.meshes[0].primitives.push({attributes,indices,material,mode:4});
 }
 json.buffers[0].byteLength=length;
 const j=enc.encode(JSON.stringify(json)),jlen=align4(j.length),size=28+jlen+length;
 if(size>MAX_BYTES)throw Error('GLB would exceed 128 MiB.');
 const bytes=new Uint8Array(size),dv=new DataView(bytes.buffer);
 dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,size,true);
 dv.setUint32(12,jlen,true);dv.setUint32(16,0x4e4f534a,true);bytes.fill(32,20,20+jlen);bytes.set(j,20);
 dv.setUint32(20+jlen,length,true);dv.setUint32(24+jlen,0x004e4942,true);
 for(const [at,data] of parts)bytes.set(data,28+jlen+at);
 return {bytes,vertexCount,triangleCount};
}
