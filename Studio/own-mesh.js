// PoseLab Own Character: geometry-only import. User vertices / polygon and UV
// corner order survive; no welding, retopology, subdivision or material baking.
import * as T from './vendor/three.module.js';
import {ARTIST_INDEX_TAG,ARTIST_INDEX_COUNT,decodeArtistIndexOffsets} from './artist-index-tag.js';
const INDEX_WARNING='GNM INDEX recovery unavailable: ';
export const LIMITS={vertices:500000,faces:1000000,triangles:1000000,uvs:1500000,bytes:128*1024*1024,projectBytes:128*1024*1024,groups:32768};
const fmt=n=>Number(n).toLocaleString('en-US');
const finite=a=>a.every(Number.isFinite),safeName=(s,fallback='Character')=>String(s??fallback).replace(/[\r\n\t]/g,' ').trim().slice(0,96)||fallback;
export function validateOwnMesh(m){
 const n=m.positions.length/3,f=m.faceOffsets.length-1,uv=m.uvs.length/2;
 if(!Number.isInteger(n)||n<3||n>LIMITS.vertices||f<1||f>LIMITS.faces||!Number.isInteger(uv)||uv>LIMITS.uvs||!finite(m.positions)||!finite(m.uvs))throw Error('Invalid or oversized mesh. Limit: '+fmt(LIMITS.vertices)+' vertices / '+fmt(LIMITS.triangles)+' evaluated triangles.');
 if(m.faceOffsets[0]!==0||m.faceOffsets[f]!==m.faceIndices.length||m.uvIndices.length!==m.faceIndices.length||m.faceGroups.length!==f||!m.groups.length||m.groups.length>LIMITS.groups)throw Error('Invalid mesh topology or groups.');
 let triangles=0,usedUV=0;
 for(let i=0;i<f;i++){
  const a=m.faceOffsets[i],b=m.faceOffsets[i+1],count=b-a;
  if(count!==3&&count!==4)throw Error('Only triangles and quads can be bound without changing topology. Triangulate n-gons in the source app first.');
  if(a<0||b>m.faceIndices.length||m.faceGroups[i]>=m.groups.length)throw Error('Invalid face.');
  for(let j=a;j<b;j++)for(let k=j+1;k<b;k++)if(m.faceIndices[j]===m.faceIndices[k])throw Error('Repeated vertex in face.');
  for(let k=a;k<b;k++){if(m.faceIndices[k]>=n||m.uvIndices[k]<-1||m.uvIndices[k]>=uv)throw Error('Invalid vertex/UV index.');if(m.uvIndices[k]>=0)usedUV++}
  triangles+=count-2;
 }
 if(triangles>LIMITS.triangles)throw Error('Mesh has '+fmt(triangles)+' evaluated triangles; limit '+fmt(LIMITS.triangles)+'. Decimate in the source app.');
 // Preserve a refused tagged import across normal project save/reopen.
 const priorIssue=m.warnings?.find(x=>typeof x==='string'&&x.startsWith(INDEX_WARNING));if(priorIssue&&!m.artistIndexIssue)m.artistIndexIssue=priorIssue.slice(INDEX_WARNING.length);
 m.name=safeName(m.name);m.groups=m.groups.map(x=>safeName(x,'Mesh'));m.completeUV=usedUV===m.faceIndices.length;m.partialUV=usedUV>0&&!m.completeUV;
 m.triangleIndices=triangulateOwn(m,triangles);return m;
}
function triangulateOwn(m,count){
 const out=new Uint32Array(count*3);let at=0;
 for(let i=0;i<m.faceOffsets.length-1;i++){
  const j=m.faceOffsets[i],end=m.faceOffsets[i+1];out[at++]=m.faceIndices[j];out[at++]=m.faceIndices[j+1];out[at++]=m.faceIndices[j+2];
  if(end-j===4){out[at++]=m.faceIndices[j];out[at++]=m.faceIndices[j+2];out[at++]=m.faceIndices[j+3]}
 }return out;
}
export function wireIndices(m){
 const out=new Uint32Array(m.faceIndices.length*2);let at=0;
 for(let f=0;f<m.faceOffsets.length-1;f++){const a=m.faceOffsets[f],b=m.faceOffsets[f+1];for(let j=a;j<b;j++){out[at++]=m.faceIndices[j];out[at++]=m.faceIndices[j+1===b?a:j+1]}}
 return out;
}
// Bounded growable typed storage avoids millions of boxed JS numbers and
// transient face arrays when importing dense sculpt meshes.
class Grow {
 constructor(Type,max){this.Type=Type;this.max=max;this.data=new Type(Math.min(4096,max));this.length=0}
 ensure(n){if(n>this.max)throw Error('Combined mesh arrays exceed the import limit.');if(n>this.data.length){const a=new this.Type(Math.min(this.max,Math.max(n,this.data.length*2)));a.set(this.data);this.data=a}}
 push(...a){this.ensure(this.length+a.length);for(let i=0;i<a.length;i++)this.data[this.length++]=a[i]}
 finish(){return this.data.slice(0,this.length)}
}
function maker(name,format){
 const positions=new Grow(Float32Array,LIMITS.vertices*3),uvs=new Grow(Float32Array,LIMITS.uvs*2),offsets=new Grow(Uint32Array,LIMITS.faces+1),faces=new Grow(Uint32Array,LIMITS.triangles*3),uvFaces=new Grow(Int32Array,LIMITS.triangles*3),faceGroups=new Grow(Uint16Array,LIMITS.faces),groups=[],groupMap=new Map(),warnings=new Set();offsets.push(0);let triangles=0;
 const groupID=n=>{n=safeName(n,'Mesh');if(!groupMap.has(n)){if(groups.length>=LIMITS.groups)throw Error('Too many facegroups.');groupMap.set(n,groups.length);groups.push(n)}return groupMap.get(n)};
 const countFace=n=>{if(offsets.length>LIMITS.faces)throw Error('Too many faces.');triangles+=n-2;if(triangles>LIMITS.triangles)throw Error('Combined mesh exceeds '+fmt(LIMITS.triangles)+' evaluated triangles.')};
 return {positions,uvs,offsets,faces,uvFaces,faceGroups,groups,warnings,groupID,
  get triangles(){return triangles},
  face(indices,uv,group){countFace(indices.length);faces.push(...indices);uvFaces.push(...uv);offsets.push(faces.length);faceGroups.push(groupID(group))},
  face3(a,b,c,ua,ub,uc,group){countFace(3);faces.push(a,b,c);uvFaces.push(ua,ub,uc);offsets.push(faces.length);faceGroups.push(group)},
  done(){return validateOwnMesh({name,format,positions:positions.finish(),uvs:uvs.finish(),faceOffsets:offsets.finish(),faceIndices:faces.finish(),uvIndices:uvFaces.finish(),faceGroups:faceGroups.finish(),groups,warnings:[...warnings]})}
 };
}
export function parseOwnOBJ(text,name='Character.obj'){
 if(typeof text!=='string'||text.length>LIMITS.bytes)throw Error('OBJ exceeds import size limit.');
 const m=maker(name.replace(/\.obj$/i,''),'OBJ');let group='Mesh',object='',material='',paint=false,definedNormals=false;
 const index=(raw,n,label)=>{if(!/^-?\d+$/.test(raw))throw Error('Invalid '+label+' index.');let x=Number(raw);x=x<0?n+x:x-1;if(x<0||x>=n)throw Error('OBJ '+label+' index out of range.');return x};
 for(const line0 of text.replace(/\\\r?\n/g,' ').split(/\r?\n/)){
  const line=line0.split('#')[0].trim();if(!line)continue;const a=line.split(/\s+/),key=a.shift();
  if(key==='v'){
   if(m.positions.length/3>=LIMITS.vertices)throw Error('OBJ has more than '+fmt(LIMITS.vertices)+' vertices.');
   if(a.length<3)throw Error('Invalid OBJ vertex.');const v=a.slice(0,3).map(Number);if(!finite(v))throw Error('Invalid OBJ vertex.');
   if(a.length===4){const w=Number(a[3]);if(!Number.isFinite(w)||Math.abs(w)<1e-12)throw Error('Invalid homogeneous OBJ vertex.');m.positions.push(...v.map(x=>x/w))}
   else{m.positions.push(...v);if(a.length>4)paint=true}
  }else if(key==='vt'){
   if(m.uvs.length/2>=LIMITS.uvs)throw Error('Too many UVs.');let uv=a.slice(0,2).map(Number);if(uv.length!==2||!finite(uv))throw Error('Invalid OBJ UV.');m.uvs.push(...uv)
  }else if(key==='vn'){definedNormals=true}
  else if(key==='g')group=a.join(' ')||'Mesh';
  else if(key==='o')object=a.join(' ');
  else if(key==='usemtl'){material=a.join(' ');paint=true}
  else if(key==='mtllib')paint=true;
  else if(key==='f'){
   if(a.length!==3&&a.length!==4)throw Error('OBJ contains a polygon other than a triangle or quad. Retain topology by triangulating it in the source app first.');
   const f=[],uv=[];for(const token of a){let parts=token.split('/');f.push(index(parts[0],m.positions.length/3,'vertex'));uv.push(parts[1]?index(parts[1],m.uvs.length/2,'UV'):-1)}
   m.face(f,uv,[object,group,material].filter(Boolean).join(' / '));
  }
 }
 if(paint)m.warnings.add('Source materials / vertex paint are not imported; geometry, UVs and groups are retained.');if(definedNormals)m.warnings.add('Normals are recomputed for the posed surface.');
 return m.done();
}
function affine(matrix){
 const e=matrix.elements;if(!finite(e)||Math.abs(e[3])+Math.abs(e[7])+Math.abs(e[11])+Math.abs(e[15]-1)>1e-5||Math.abs(matrix.determinant())<1e-14)throw Error('Invalid or singular mesh placement.');
 return matrix;
}
function transformPositions(positions,matrix,target){
 const p=new T.Vector3();for(let i=0;i<positions.length;i+=3){p.fromArray(positions,i).applyMatrix4(matrix);target.push(p.x,p.y,p.z)}
}
export function parseOwnGLB(input,name='Character.glb'){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<20||bytes.length>LIMITS.bytes||dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==bytes.length)throw Error('Expected complete glTF 2.0 GLB.');
 let json=null,bin=null;
 for(let o=12;o<bytes.length;){if(o+8>bytes.length)throw Error('Truncated GLB.');const n=dv.getUint32(o,true),t=dv.getUint32(o+4,true);o+=8;if(o+n>bytes.length)throw Error('Truncated GLB chunk.');if(t===0x4e4f534a&&!json)json=JSON.parse(new TextDecoder().decode(bytes.subarray(o,o+n)).replace(/\0+$/,''));else if(t===0x004e4942&&!bin)bin=bytes.subarray(o,o+n);o+=n}
 if(!json||!bin||json.asset?.version!=='2.0'||json.buffers?.length!==1||json.buffers[0].uri||json.buffers[0].byteLength>bin.length)throw Error('Use a self-contained static GLB 2.0.');
 if(json.skins?.length||json.animations?.length)throw Error('Export a baked, unrigged rest mesh; existing skin/animation import is not supported.');
 const m=maker(name.replace(/\.glb$/i,''),'GLB'),data=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
 if(json.materials?.length||json.images?.length)m.warnings.add('GLB materials / textures are not imported; UVs and primitive grouping are retained.');
 function accessor(id,type,kind){
  const a=json.accessors?.[id],v=json.bufferViews?.[a?.bufferView];
  if(!a||!v||a.sparse||v.buffer!==0||a.type!==type||v.extensions?.EXT_meshopt_compression||!Number.isInteger(a.count)||a.count<1)throw Error('Unsupported or invalid GLB accessor.');
  const n=type==='VEC3'?3:type==='VEC2'?2:1;
  const comp=a.componentType,table={5121:[1,'getUint8',255],5123:[2,'getUint16',65535],5125:[4,'getUint32',4294967295],5126:[4,'getFloat32',1]},c=table[comp];
  if(!c||(kind==='position'&&comp!==5126)||(kind==='index'&&(comp===5126||a.normalized))||(kind==='uv'&&comp!==5126&&(!a.normalized||comp===5125)))throw Error('Unsupported GLB component type.');
  const max=kind==='index'?LIMITS.triangles*3:kind==='position'?LIMITS.vertices:LIMITS.uvs;
  if(a.count>max)throw Error('GLB '+(kind==='position'?'POSITION vertices':kind==='index'?'indices':'TEXCOORD_0 UVs')+': '+fmt(a.count)+' exceeds '+fmt(max)+' '+(kind==='index'?'('+fmt(LIMITS.triangles)+' triangles)':'')+'. Decimate in the source app.');
  const stride=v.byteStride??(n*c[0]),start=(v.byteOffset??0)+(a.byteOffset??0);
  const integers=[stride,start,v.byteOffset??0,v.byteLength,a.byteOffset??0];if(integers.some(x=>!Number.isInteger(x)||x<0)||stride<n*c[0]||start+(a.count-1)*stride+n*c[0]>(v.byteOffset??0)+v.byteLength||start+(a.count-1)*stride+n*c[0]>bin.length)throw Error('GLB accessor outside buffer.');
  const out=kind==='index'?new Uint32Array(a.count*n):new Float32Array(a.count*n);
  for(let i=0;i<a.count;i++)for(let j=0;j<n;j++)out[i*n+j]=data[c[1]](start+i*stride+j*c[0],true)/(a.normalized?c[2]:1);
  if(kind!=='index'&&!finite(out))throw Error('Nonfinite GLB geometry.');return out;
 }
 function walk(idx,parent,trail){
  const node=json.nodes?.[idx];if(!node||trail.includes(idx)||trail.length>64)throw Error('Invalid GLB scene tree.');
  if(node.skin!==undefined)throw Error('GLB rigged nodes are not supported; bake the rest mesh.');
  let local=new T.Matrix4();if(node.matrix){if(node.matrix.length!==16)throw Error('Invalid GLB matrix.');local.fromArray(node.matrix)}
  else local.compose(new T.Vector3(...(node.translation||[0,0,0])),new T.Quaternion(...(node.rotation||[0,0,0,1])),new T.Vector3(...(node.scale||[1,1,1])));
  const world=affine(parent.clone().multiply(local)),mirrored=world.determinant()<0;
  if(node.mesh!==undefined){
   const mesh=json.meshes?.[node.mesh];if(!mesh||!Array.isArray(mesh.primitives))throw Error('Invalid GLB mesh.');
   for(const [pi,pr] of mesh.primitives.entries()){
    if((pr.mode??4)!==4||pr.targets?.length||pr.extensions?.KHR_draco_mesh_compression)throw Error('GLB requires static uncompressed triangle primitives.');
    const p=accessor(pr.attributes?.POSITION,'VEC3','position'),n=p.length/3,base=m.positions.length/3;
    if(base+n>LIMITS.vertices)throw Error('GLB combined scene has '+fmt(base+n)+' vertices; limit '+fmt(LIMITS.vertices)+'.');
    const uv=pr.attributes?.TEXCOORD_0!==undefined?accessor(pr.attributes.TEXCOORD_0,'VEC2','uv'):null,uvBase=m.uvs.length/2;
    if(uv&&uv.length!==n*2)throw Error('GLB UV count differs from vertex count.');if(uv&&uvBase+n>LIMITS.uvs)throw Error('GLB combined UV count exceeds '+fmt(LIMITS.uvs)+'.');
    const ids=pr.indices!==undefined?accessor(pr.indices,'SCALAR','index'):Uint32Array.from({length:n},(_,i)=>i);
    if(ids.length%3||ids.some(x=>x>=n))throw Error('Invalid GLB triangle indices.');
    transformPositions(p,world,m.positions);if(uv)for(let j=0;j<uv.length;j+=2)m.uvs.push(uv[j],1-uv[j+1]); // glTF top-origin UV → OBJ convention
    const group=safeName(node.name||mesh.name||'Mesh')+' / '+safeName(json.materials?.[pr.material]?.name||'Primitive '+(pi+1));
    if(m.triangles+ids.length/3>LIMITS.triangles)throw Error('GLB combined scene has '+fmt(m.triangles+ids.length/3)+' triangles; limit '+fmt(LIMITS.triangles)+'.');
    const gid=m.groupID(group);for(let j=0;j<ids.length;j+=3){const a=ids[j],b=ids[j+(mirrored?2:1)],c=ids[j+(mirrored?1:2)];m.face3(base+a,base+b,base+c,uv?uvBase+a:-1,uv?uvBase+b:-1,uv?uvBase+c:-1,gid)}
   }
  }
  for(const child of node.children||[])walk(child,world,[...trail,idx]);
 }
 const roots=json.scenes?.[json.scene??0]?.nodes;if(!Array.isArray(roots))throw Error('GLB has no selected scene.');
 for(const r of roots)walk(r,new T.Matrix4(),[]);
 return m.done();
}
// LZ4 block decoder written from the public block-format specification; used
// only for bounded NOM v7 raw/compressed geometry arrays.
export function decodeLZ4Block(src,size){
 const out=new Uint8Array(size);let s=0,d=0;function extend(n){if(n!==15)return n;let b;do{if(s>=src.length)throw Error('Truncated LZ4 length.');b=src[s++];n+=b}while(b===255);return n}
 while(s<src.length){const token=src[s++],literal=extend(token>>4);
  if(s+literal>src.length||d+literal>size)throw Error('Invalid LZ4 literal.');out.set(src.subarray(s,s+literal),d);s+=literal;d+=literal;
  if(s===src.length)break;if(s+2>src.length)throw Error('Invalid LZ4 match.');const off=src[s]|src[s+1]<<8;s+=2;const len=extend(token&15)+4;
  if(!off||off>d||d+len>size)throw Error('Invalid LZ4 match range.');for(let k=0;k<len;k++)out[d+k]=out[d-off+k];d+=len;
 }if(d!==size)throw Error('Truncated LZ4 output.');return out;
}
export function parseOwnNOM(input,name='Character.nom'){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<72||bytes.length>LIMITS.bytes||new TextDecoder().decode(bytes.subarray(0,12))!=='Nomad Sculpt'||dv.getUint32(12,true)!==7)throw Error('Import supports Nomad v7 native editable meshes. Export OBJ/GLB for older files.');
 const [jo,jl,bo,bl]=[24,32,40,48].map(o=>Number(dv.getBigUint64(o,true)));if([jo,jl,bo,bl].some(x=>!Number.isSafeInteger(x)||x<0)||jo<72||jo+jl>bo||bo+bl>bytes.length)throw Error('Invalid NOM blocks.');
 const meta=JSON.parse(new TextDecoder().decode(bytes.subarray(jo,jo+jl))),bin=bytes.subarray(bo,bo+bl),bd=new DataView(bin.buffer,bin.byteOffset,bin.byteLength),m=maker(name.replace(/\.nom$/i,''),'NOM');
 let indexTag=null,indexTagIssue='',visibleMeshCount=0;
 const spec={f32vec3:[3,4,Float32Array,'getFloat32'],f32vec2:[2,4,Float32Array,'getFloat32'],i32vec4:[4,4,Int32Array,'getInt32'],u16:[1,2,Uint16Array,'getUint16']};
 function field(entry,type,max,required=true){
  if(!entry||!entry.count){if(required)throw Error('Native NOM missing editable '+type+' array. Bake the mesh in Nomad first.');return null}
  const [n,w,C,get]=spec[type],count=entry.count,size=count*n*w;
  if(!Number.isInteger(count)||count<1||count>max||(entry.type!==undefined&&entry.type!==type))throw Error('Invalid NOM '+type+' array.');
  if(entry.only_zeros)return new C(count*n);
  const offset=entry.offset,length=entry.length;if(!Number.isInteger(offset)||!Number.isInteger(length)||offset<0||length<0||offset+length>bin.length)throw Error('NOM array outside binary data.');
  let raw;if(entry.lz4){raw=new Uint8Array(size);let at=offset,d=0;
   while(d<size){if(at+8>offset+length)throw Error('Truncated NOM LZ4 header.');const un=bd.getUint32(at,true),co=bd.getUint32(at+4,true);at+=8;if(!un||!co||d+un>size||at+co>offset+length)throw Error('Invalid NOM LZ4 block.');raw.set(decodeLZ4Block(bin.subarray(at,at+co),un),d);at+=co;d+=un}
   if(at!==offset+length)throw Error('Unexpected NOM compressed block length.');
  }else{if(length!==size)throw Error('Invalid NOM raw array size.');raw=bin.subarray(offset,offset+size)}
  const rd=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),out=new C(count*n);for(let k=0;k<out.length;k++)out[k]=rd[get](k*w,true);return out;
 }
 function walk(node,parent,depth){
  if(!node||depth>64)throw Error('Invalid NOM scene hierarchy.');if(node.visible===false){m.warnings.add('Hidden NOM nodes are omitted.');return}
  const world=affine(parent.clone().multiply(node.matrix?new T.Matrix4().fromArray(node.matrix):new T.Matrix4())),mirrored=world.determinant()<0;
  if(node.repeats?.length)throw Error('Bake repeat instances in Nomad before import.');
  if(node.mesh!==undefined){
   const src=meta.meshes?.[node.mesh];if(!src||!['mesh','multiresolution',undefined].includes(src.mesh_type))throw Error('Bake primitive / unsupported NOM objects before import.');
   const level=src.multires_levels?.[src.multires_level??0]||{},p=field(src.vertices,'f32vec3',LIMITS.vertices),faces=field(src.faces||level.faces,'i32vec4',LIMITS.faces),uv=field(src.uvs||level.uvs,'f32vec2',LIMITS.uvs,false),fu=field(src.faces_uv||level.faces_uv,'i32vec4',LIMITS.faces,false),fg=field(src.faces_group||level.faces_group,'u16',LIMITS.faces,false);
   if(src.count_vertex!==undefined&&src.count_vertex!==p.length/3||src.count_face!==undefined&&src.count_face!==faces.length/4||fu&&fu.length!==faces.length||fg&&fg.length!==faces.length/4)throw Error('NOM array count mismatch.');
   const base=m.positions.length/3,uvBase=m.uvs.length/2;if(base+p.length/3>LIMITS.vertices)throw Error('NOM combined scene exceeds '+fmt(LIMITS.vertices)+' vertices.');if(uv&&uvBase+uv.length/2>LIMITS.uvs)throw Error('NOM combined UV count exceeds '+fmt(LIMITS.uvs)+'.');
   visibleMeshCount++;
   const tags=Array.isArray(src.layers)?src.layers.filter(x=>x?.name===ARTIST_INDEX_TAG):[];
   if(tags.length){
    try{
     if(tags.length!==1||visibleMeshCount!==1||src.count_vertex!==ARTIST_INDEX_COUNT||p.length!==ARTIST_INDEX_COUNT*3)throw Error('A tagged GNM source must be one mesh with all original vertices.');
     const tag=tags[0];
     if(tag.factor!==0||tag.offsets?.count!==ARTIST_INDEX_COUNT)throw Error('Set the GNM INDEX layer to 0% and keep its original offsets.');
     indexTag=decodeArtistIndexOffsets(field(tag.offsets,'f32vec3',ARTIST_INDEX_COUNT));
    }catch(e){indexTag=null;indexTagIssue=e.message}
   }
   transformPositions(p,world,m.positions);if(uv)for(let i=0;i<uv.length;i+=2)m.uvs.push(uv[i],1-uv[i+1]);
   if(src.layers?.length)m.warnings.add('Imported saved/evaluated NOM geometry. Original layers and paint are not transferred; no offsets are applied twice.');
   if(meta.materials?.length||src.colors)m.warnings.add('Native materials / paint are not imported; UVs and facegroups are retained.');
   for(let i=0;i<faces.length;i+=4){
    const count=faces[i+3]<0?3:4,order=mirrored?[0,...Array.from({length:count-1},(_,j)=>count-1-j)]:Array.from({length:count},(_,j)=>j);
    const idx=order.map(k=>faces[i+k]);if(idx.some(x=>x<0||x>=p.length/3))throw Error('Invalid NOM face index.');
    const ut=order.map(k=>fu&&uv?fu[i+k]:-1);if(ut.some(x=>x< -1||x>=((uv?.length||0)/2)))throw Error('Invalid NOM UV index.');
    const groupID=fg?.[i/4]??0,group=src.groups?.[groupID]?.name||(fg?'Group '+groupID:'Mesh');
    m.face(idx.map(k=>base+k),ut.map(k=>k<0?-1:uvBase+k),safeName(node.name)+' / '+safeName(group));
   }
  }
  for(const child of node.children||[])walk(child,world,depth+1)
 }
 if(!Array.isArray(meta.scene))throw Error('NOM has no visible scene.');
 for(const node of meta.scene)walk(node,new T.Matrix4(),0);
 const mesh=m.done();if(indexTag&&visibleMeshCount!==1){indexTag=null;indexTagIssue='Use a single original tagged GNM mesh.'}
 if(indexTag)mesh.artistIndexTag=indexTag;
 if(indexTagIssue)markArtistIndexIssue(mesh,indexTagIssue);
 return mesh;
}
export function markArtistIndexIssue(mesh,message){
 mesh.artistIndexIssue=String(message).slice(0,180);mesh.warnings=[INDEX_WARNING+mesh.artistIndexIssue,...mesh.warnings.filter(x=>!x.startsWith(INDEX_WARNING))];return mesh;
}
export async function importOwnFile(file){
 if(!file||file.size>LIMITS.bytes)throw Error('Choose an OBJ, GLB or NOM file under 128 MiB.');
 let n=file.name.toLowerCase();if(n.endsWith('.obj'))return parseOwnOBJ(await file.text(),file.name);
 if(n.endsWith('.glb'))return parseOwnGLB(await file.arrayBuffer(),file.name);
 if(n.endsWith('.nom'))return parseOwnNOM(await file.arrayBuffer(),file.name);
 throw Error('Choose a static OBJ, GLB or Nomad v7 mesh.');
}
