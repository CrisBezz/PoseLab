// Developer/test-only densification of the existing verified CC0 MakeHuman
// sample. Bilinear subdivided quads retain shared geometric/UV edge indices;
// seams duplicate vertices only as required by GLB's single-index layout.
// This is a real humanoid stress fixture, not runtime geometry replacement.
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import {parseOwnOBJ} from '../Studio/own-mesh.js';
export function denseGLB(sub=6){
 const m=parseOwnOBJ(gunzipSync(fs.readFileSync('Studio/assets/own-example.obj.gz')).toString(),'MakeHuman dense stress fixture'),verts=[],uvs=[],shared=new Map(),indices=new Uint32Array((m.faceOffsets.length-1)*sub*sub*6);let at=0;
 const cornerKey=(v,u)=>v+':'+u;
 const edgeKey=(v0,u0,v1,u1,k)=>{const a=cornerKey(v0,u0),b=cornerKey(v1,u1);return a<b?'e'+a+'|'+b+'|'+k:'e'+b+'|'+a+'|'+(sub-k)};
 for(let f=0;f<m.faceOffsets.length-1;f++){
  const a=m.faceOffsets[f],z=m.faceOffsets[f+1];if(z-a!==4)throw Error('Expected source quads.');
  const v=m.faceIndices.slice(a,z),t=m.uvIndices.slice(a,z),grid=new Uint32Array((sub+1)**2);
  for(let y=0;y<=sub;y++)for(let x=0;x<=sub;x++){
   let key=null;
   if((x===0||x===sub)&&(y===0||y===sub)){const k=y===0?(x===0?0:1):(x===0?3:2);key='c'+cornerKey(v[k],t[k])}
   else if(y===0)key=edgeKey(v[0],t[0],v[1],t[1],x);
   else if(y===sub)key=edgeKey(v[3],t[3],v[2],t[2],x);
   else if(x===0)key=edgeKey(v[0],t[0],v[3],t[3],y);
   else if(x===sub)key=edgeKey(v[1],t[1],v[2],t[2],y);
   let i=key!==null?shared.get(key):undefined;
   if(i===undefined){
    i=verts.length/3;const u=x/sub,w=y/sub,weights=[(1-u)*(1-w),u*(1-w),u*w,(1-u)*w];
    for(let k=0;k<3;k++)verts.push(weights.reduce((sum,b,j)=>sum+b*m.positions[v[j]*3+k],0));
    for(let k=0;k<2;k++){const n=weights.reduce((sum,b,j)=>sum+b*m.uvs[t[j]*2+k],0);uvs.push(k?1-n:n)}
    if(key!==null)shared.set(key,i);
   }
   grid[y*(sub+1)+x]=i;
  }
  for(let y=0;y<sub;y++)for(let x=0;x<sub;x++){
   const i=y*(sub+1)+x,a=grid[i],b=grid[i+1],c=grid[i+sub+2],d=grid[i+sub+1];indices.set([a,b,c,a,c,d],at);at+=6
  }
 }
 const p=Float32Array.from(verts),uv=Float32Array.from(uvs),bin=Buffer.concat([Buffer.from(p.buffer),Buffer.from(uv.buffer),Buffer.from(indices.buffer)]);
 const meta={asset:{version:'2.0',generator:'PoseLab CC0 MakeHuman dense stress fixture'},buffers:[{byteLength:bin.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:p.byteLength},{buffer:0,byteOffset:p.byteLength,byteLength:uv.byteLength},{buffer:0,byteOffset:p.byteLength+uv.byteLength,byteLength:indices.byteLength}],accessors:[{bufferView:0,componentType:5126,count:p.length/3,type:'VEC3'},{bufferView:1,componentType:5126,count:uv.length/2,type:'VEC2'},{bufferView:2,componentType:5125,count:indices.length,type:'SCALAR'}],meshes:[{primitives:[{attributes:{POSITION:0,TEXCOORD_0:1},indices:2}]}],nodes:[{mesh:0,name:'Dense MakeHuman'}],scenes:[{nodes:[0]}],scene:0};
 let j=Buffer.from(JSON.stringify(meta));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const glb=Buffer.alloc(28+j.length+bin.length);glb.writeUInt32LE(0x46546c67);glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8);glb.writeUInt32LE(j.length,12);glb.writeUInt32LE(0x4e4f534a,16);j.copy(glb,20);glb.writeUInt32LE(bin.length,20+j.length);glb.writeUInt32LE(0x004e4942,24+j.length);bin.copy(glb,28+j.length);
 return {glb,vertices:p.length/3,triangles:indices.length/3,positions:p,uvs:uv,indices};
}
if(process.argv[1]?.endsWith('prepare-dense-example.mjs')){const f=denseGLB(Number(process.argv[3]||6));fs.writeFileSync(process.argv[2]||'/tmp/poselab-dense.glb',f.glb);console.log(f.vertices,'vertices',f.triangles,'triangles',f.glb.length,'bytes')}
