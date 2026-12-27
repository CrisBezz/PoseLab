import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {decode,extendModel} from '../Studio/model.js';import {readMultires,prepareMultires,subdivisionStencil,subdivide,multiresNOM,multiresProject,readMultiresProject} from '../Studio/multires.js';
import {newState,applyPreset,serialize} from '../Studio/pose.js';import {bindTransforms} from '../Studio/own-rig.js';import {artistIndexOffsets,ARTIST_INDEX_TAG} from '../Studio/artist-index-tag.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e)),state=newState(s),d=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(d.quads,Uint16Array),uvs:decode(d.uvs,Float32Array),uvFaces:decode(d.uvFaces,Uint32Array)};
s.evaluate(state.identity,state.expression,state.rotations,state.translation);
function child(parent,n,uv=null){
 const edges=new Map(),faces=new Int32Array(parent.length*4),points=uv?Array.from(uv):null;
 let next=n;for(let f=0;f<parent.length;f+=4){const q=parent.subarray(f,f+4),ed=[];for(let j=0;j<4;j++){const a=q[j],b=q[(j+1)%4],key=Math.min(a,b)*n+Math.max(a,b);if(!edges.has(key)){edges.set(key,next++);if(points)for(let k=0;k<2;k++)points.push((uv[a*2+k]+uv[b*2+k])*.5)}ed.push(edges.get(key))}
 const c=next++;if(points)for(let k=0;k<2;k++)points.push(q.reduce((x,i)=>x+uv[i*2+k],0)*.25);const [a,b,d,e]=ed,[x,y,z,w]=q;faces.set([x,a,c,e,a,y,b,c,c,b,z,d,e,c,d,w],f*4)}
 return {n:next,f:faces.length/4,faces,...(points?{uv:Float32Array.from(points)}:{})}
}
function nom(levels,v,tag,sculpt,includeTag=true){
 const fields=[];let at=0;function field(a,type,n){const bytes=Buffer.from(a.buffer,a.byteOffset,a.byteLength),e={type,count:a.length/n,offset:at,length:bytes.length,lz4:false};fields.push(bytes);at+=bytes.length;return e}
 const arrays=levels.map(l=>({count_vertex:l.n,count_face:l.f,count_uv:l.uv.length/2,method:'catmull',ordered:true,faces:field(l.faces,'i32vec4',4),faces_uv:field(l.fu,'i32vec4',4),uvs:field(l.uv,'f32vec2',2)})),last=arrays.at(-1);
 const m={...last,mesh_type:'multiresolution',multires_level:levels.length-1,multires_levels:arrays,vertices:field(v,'f32vec3',3),groups:[{name:'GNM'}],layers:[{name:'DETAIL',factor:1,visible:true,offsets:field(sculpt,'f32vec3',3)}]};
 if(includeTag)m.layers.push({name:ARTIST_INDEX_TAG,visible:false,factor:0,offsets:field(tag,'f32vec3',3)});
 const meta=Buffer.from(JSON.stringify({meshes:[m],scene:[{mesh:0,name:'GNM Multires',matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}]})),ba=(72+meta.length+3)&~3,size=ba+at,header=Buffer.alloc(72);header.write('Nomad Sculpt');header.writeUInt32LE(7,12);[size,72,meta.length,ba,at,0,0].forEach((v,i)=>header.writeBigUInt64LE(BigInt(v),16+8*i));return Buffer.concat([header,meta,Buffer.alloc(ba-72-meta.length,32),...fields])
}
const levels=[{n:37105,f:37000,faces:Int32Array.from(top.quads),uv:top.uvs.map((x,i)=>i%2?1-x:x),fu:Int32Array.from(top.uvFaces)}];let v=s.vOut.slice(),tag=artistIndexOffsets(),lastFile=null,lastResult=null;
for(let level=1;level<=2;level++){
 const prev=levels.at(-1),next=child(prev.faces,prev.n),u=child(prev.fu,prev.uv.length/2,prev.uv);levels.push({...next,uv:u.uv,fu:u.faces});const S=subdivisionStencil(prev,next);v=Float32Array.from(subdivide(S,v));tag=Float32Array.from(subdivide(S,tag));
 const sculpt=Float32Array.from(v,(x,i)=>i%3===2?.0015*Math.sin(i*.013)*Math.exp(-((v[i-i%3+1]-.8)**2)*100):0),high=Float32Array.from(v,(x,i)=>x+sculpt[i]),bytes=nom(levels,high,tag,sculpt),data=readMultires(bytes),p=prepareMultires(data,top,s.sparseJ,s.sparseW,null,console.log);assert.equal(p.high.positions.length/3,level===1?148199:592387);assert.deepEqual(p.high.positions,high);assert.deepEqual(p.high.nativeUV,u.uv);
 const bind=bindTransforms(s);applyPreset(s,state.rotations,'wave');s.evaluate(state.identity,state.expression,state.rotations,state.translation);const result=multiresNOM(p,bind,s,true);let dv=new DataView(result.buffer),[jo,jl,bo]=[24,32,40].map(o=>Number(dv.getBigUint64(o,true))),m=JSON.parse(new TextDecoder().decode(result.subarray(jo,jo+jl))).meshes[0],field=(e,T)=>new T(result.buffer,bo+e.offset,e.length/T.BYTES_PER_ELEMENT);
 assert.equal(m.count_vertex,high.length/3);assert.deepEqual(field(m.faces,Int32Array),next.faces);assert.deepEqual(field(m.uvs,Float32Array),u.uv);assert.deepEqual(field(m.layers[0].offsets,Float32Array),sculpt);
 const pose=m.layers.find(x=>x.name==='BODY POSE'),out=field(m.vertices,Float32Array),off=field(pose.offsets,Float32Array);let err=0,max=0;for(let i=0;i<out.length;i++){err=Math.max(err,Math.abs(out[i]-off[i]-high[i]));max=Math.max(max,Math.abs(off[i]))}assert(err<2e-6&&max>.15);assert.equal(m.layers.at(-1).name,ARTIST_INDEX_TAG);assert.equal(m.layers.at(-1).factor,0);
 console.log('Level',level,'native endpoint error',err,'vertices',m.count_vertex,'faces',m.count_face);
 if(process.env.POSEL_MULTI_FIXTURE)fs.writeFileSync(process.env.POSEL_MULTI_FIXTURE+level+'.nom',bytes);
 if(level===1){lastFile=bytes;const bad=readMultires(bytes);bad.tag[100]+=.0001;assert.throws(()=>prepareMultires(bad,top,s.sparseJ,s.sparseW),/tag|GNM|signature/i);const badFace=readMultires(bytes);badFace.levels[1].faces[1]=0;assert.throws(()=>prepareMultires(badFace,top,s.sparseJ,s.sparseW),/quad|edge|vertex|hierarchy/i)}
 if(level===2){const noTag=readMultires(nom(levels,high,tag,sculpt,false));assert.throws(()=>prepareMultires(noTag,top,s.sparseJ,s.sparseW),/INDEX/);const q=prepareMultires(noTag,top,s.sparseJ,s.sparseW,readMultires(lastFile));assert.deepEqual(q.joints,p.joints);assert.deepEqual(q.weights,p.weights);assert.deepEqual(q.preview.positions,p.preview.positions)}
 state.rotations.fill(0);s.evaluate(state.identity,state.expression,state.rotations,state.translation);
}
const f=new File([lastFile],'Level1.nom'),project=multiresProject(f,null,serialize(state),'Artist test'),restored=await readMultiresProject(new File([project],'test.poselab'));assert.equal(restored.projectName,'Artist test');assert.equal(restored.driver,serialize(state));assert.deepEqual(Buffer.from(await restored.source.arrayBuffer()),lastFile);assert.equal(await readMultiresProject(new File(['{"format":"PoseLab"}'],'other.poselab')),null);
console.log('P37 full GNM native hierarchy, exact tagged/companion provenance, layers, refusal and project container PASS');
