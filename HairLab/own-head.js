// Portable geometry-only reference head. Reuses the Studio's actual static
// OBJ/GLB/NOM parser, preserves triangles/quads and UV corners, and never
// pretends an arbitrary sculpt has the canonical indexed GNM correspondence.
import {validateOwnMesh} from '../Studio/own-mesh.js';
import * as T from '../Studio/vendor/three.module.js';
export const OWN_HEAD_LIMITS=Object.freeze({vertices:60000,triangles:120000,uvs:180000,bytes:32*1024*1024});
const finite=a=>a.every(Number.isFinite);
function pack(a){
 const bytes=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(s);
}
function unpack(s,Type,max,component=1){
 if(typeof s!=='string'||s.length>4*Math.ceil(max*Type.BYTES_PER_ELEMENT/3)||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw Error('Invalid saved reference head array.');
 let raw;try{raw=atob(s)}catch{throw Error('Invalid saved reference head data.')}
 if(raw.length%(Type.BYTES_PER_ELEMENT*component)||btoa(raw)!==s)throw Error('Invalid saved reference head length.');
 const b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
 return new Type(b.buffer);
}
function validate(m){
 validateOwnMesh(m);
 if(m.positions.length/3>OWN_HEAD_LIMITS.vertices||m.triangleIndices.length/3>OWN_HEAD_LIMITS.triangles||m.uvs.length/2>OWN_HEAD_LIMITS.uvs)throw Error('Reference head limit: 60,000 vertices / 120,000 triangles / 180,000 UVs. Decimate a copy in Nomad first.');
 return m;
}
function box(positions){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<positions.length;i++){const k=i%3;lo[k]=Math.min(lo[k],positions[i]);hi[k]=Math.max(hi[k],positions[i]);}
 return {lo,hi,size:hi.map((x,i)=>x-lo[i]),center:hi.map((x,i)=>(x+lo[i])/2)};
}
export function alignOwnHead(mesh,{height=.345,rx=0,ry=0,rz=0}={}){
 validate(mesh);
 if(!Number.isFinite(height)||height<.12||height>.65||![rx,ry,rz].every(x=>Number.isInteger(x)&&x%90===0&&Math.abs(x)<=270))throw Error('Set a head height of 12–65 cm and quarter-turn rotations.');
 const source=box(mesh.positions),p=new Float32Array(mesh.positions.length),v=new T.Vector3(),
  rotation=new T.Euler(rx*Math.PI/180,ry*Math.PI/180,rz*Math.PI/180,'XYZ'),c=new T.Vector3(...source.center);
 for(let i=0;i<p.length;i+=3)v.fromArray(mesh.positions,i).sub(c).applyEuler(rotation).toArray(p,i);
 const b=box(p);
 if(b.size.some(x=>!Number.isFinite(x)||x<1e-8))throw Error('Reference needs a three-dimensional head mesh.');
 const scale=height/b.size[1],center=b.center;
 if(b.size[0]*scale>1||b.size[2]*scale>1)throw Error('Reference is too wide/deep for a head. Check upright orientation or isolate the head.');
 for(let i=0;i<p.length;i++)p[i]=(p[i]-center[i%3])*scale;
 // Geometry is aligned in scene metres with +Y up, +Z facing forward.
 const result={...mesh,positions:p};
 return buildOwnHead(result);
}
export function buildOwnHead(mesh){
 validate(mesh);
 const b=box(mesh.positions),{size,center}=b;
 if(!finite(size)||size[1]<.1199||size[1]>.6501||size[0]<.001||size[2]<.001||size[0]>1.001||size[2]>1.001||center.some(x=>Math.abs(x)>1e-5))throw Error('Invalid aligned reference head dimensions.');
 const triangles=mesh.triangleIndices;
 // Explicit rejection instead of passing degenerate surfaces to the nearest
 // triangle collision and brush solver. A triangle is never padded inside
 // that solver; only the legacy per-vertex area/adjacency representation.
 for(let i=0;i<triangles.length;i+=3){
  const a=triangles[i]*3,b=triangles[i+1]*3,c=triangles[i+2]*3,p=mesh.positions;
  const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
  if(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)<1e-12)throw Error('Reference contains degenerate faces. Clean the source mesh first.');
 }
 const quads=new Uint32Array((mesh.faceOffsets.length-1)*4);
 for(let f=0;f<mesh.faceOffsets.length-1;f++){
  const a=mesh.faceOffsets[f],b=mesh.faceOffsets[f+1];for(let j=0;j<4;j++)quads[f*4+j]=mesh.faceIndices[Math.min(a+j,b-1)];
 }
 return {positions:mesh.positions,quads,triangles,mesh};
}
export function serializeOwnHead(data){
 const m=data.mesh;return {version:1,name:m.name,groups:m.groups,positions:pack(m.positions),uvs:pack(m.uvs),faceOffsets:pack(m.faceOffsets),faceIndices:pack(m.faceIndices),uvIndices:pack(m.uvIndices),faceGroups:pack(m.faceGroups)};
}
export function readOwnHead(raw){
 if(raw?.version!==1||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>96||!Array.isArray(raw.groups)||!raw.groups.length||raw.groups.length>32768||raw.groups.some(x=>typeof x!=='string'||!x.trim()||x.length>96))throw Error('Invalid saved own head.');
 const {vertices,triangles,uvs}=OWN_HEAD_LIMITS;
 return buildOwnHead({name:raw.name,groups:raw.groups.slice(),format:'HairLab',warnings:[],positions:unpack(raw.positions,Float32Array,vertices*3,3),uvs:unpack(raw.uvs,Float32Array,uvs*2,2),faceOffsets:unpack(raw.faceOffsets,Uint32Array,triangles+1),faceIndices:unpack(raw.faceIndices,Uint32Array,triangles*3),uvIndices:unpack(raw.uvIndices,Int32Array,triangles*3),faceGroups:unpack(raw.faceGroups,Uint16Array,triangles)});
}
