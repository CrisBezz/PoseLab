import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {decode,extendModel} from '../Studio/model.js';
import {newState,applyPreset} from '../Studio/pose.js';
import {buildRiggedGLB} from '../Studio/rigged-export.js';
import {canonicalMesh} from '../Studio/posed-glb.js';
import {parseOwnOBJ} from '../Studio/own-mesh.js';
import {makeAlignment,alignmentMatrix,transformVertices,transferWeights,fitDriverWrists,bounds,bindTransforms,skinOwn} from '../Studio/own-rig.js';
import {makeStroke,weightAdjacency,paintDab} from '../Studio/own-weights.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))))),st=newState(s);
const t=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/topology.json.gz'))),top={quads:decode(t.quads,Uint16Array),uvs:decode(t.uvs,Float32Array),uvFaces:decode(t.uvFaces,Uint32Array)};
const ev=()=>s.evaluate(st.identity,st.expression,st.rotations,st.translation);
function read(bytes){
 const dv=new DataView(bytes.buffer),jlen=dv.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jlen))),bin=28+jlen;
 const access=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],T={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];return new T(bytes.buffer,bin+v.byteOffset,a.count*n)};
 return {j,access};
}
function verify(m,bytes,expected,rest,label){
 const {j,access}=read(bytes),skin=j.skins[0],ib=access(skin.inverseBindMatrices),world=[];
 assert.equal(skin.joints.length,88);assert.equal(j.nodes.length,153);
 function traverse(i,parent){const n=j.nodes[i],local=new T.Matrix4().compose(new T.Vector3(...(n.translation||[0,0,0])),new T.Quaternion(...(n.rotation||[0,0,0,1])),new T.Vector3(1,1,1));world[i]=parent.clone().multiply(local);for(const k of n.children||[])traverse(k,world[i])}
 for(const r of j.scenes[0].nodes)traverse(r,new T.Matrix4());
 const transforms=skin.joints.map((i,k)=>world[i].clone().multiply(new T.Matrix4().fromArray(ib,k*16)));
 let max=0,maxRest=0,counts=0,groups=0;
 for(let g=0;g<m.groups.length;g++){
  if(!m.faceGroups.includes(g))continue;
  const pr=j.meshes[0].primitives[groups++],attr=pr.attributes,positions=access(attr.POSITION),idx=access(pr.indices),j0=access(attr.JOINTS_0),j1=access(attr.JOINTS_1),w0=access(attr.WEIGHTS_0),w1=access(attr.WEIGHTS_1);
  const out=new Float32Array(positions.length),v=new T.Vector3(),p=new T.Vector3(),sum=new T.Vector3();
  for(let k=0;k<positions.length/3;k++){
   v.fromArray(positions,k*3);sum.set(0,0,0);let total=0;
   for(let h=0;h<8;h++){const at=k*4+h%4,weight=(h<4?w0:w1)[at],joint=(h<4?j0:j1)[at];if(weight){p.copy(v).applyMatrix4(transforms[joint]);sum.addScaledVector(p,weight);total+=weight}}
   assert(Math.abs(total-1)<1e-5);sum.toArray(out,k*3);
  }
  let at=0;
  for(let f=0;f<m.faceOffsets.length-1;f++)if(m.faceGroups[f]===g){const a=m.faceOffsets[f],b=m.faceOffsets[f+1];for(const c of b-a===4?[a,a+1,a+2,a,a+2,a+3]:[a,a+1,a+2]){
   const src=m.faceIndices[c]*3,dst=idx[at++]*3;
   for(let k=0;k<3;k++){max=Math.max(max,Math.abs(out[dst+k]-expected[src+k]));maxRest=Math.max(maxRest,Math.abs(positions[dst+k]-rest[src+k]))}
  }}
  assert.equal(at,idx.length);counts+=at;
 }
 assert(max<2e-6,label+': '+max);assert.equal(maxRest,0);
 console.log(label,'skin-evaluated coordinate maximum error',max,'triangle corners',counts);
 if(process.env.POSEL_GLB_FOLDER)fs.writeFileSync(process.env.POSEL_GLB_FOLDER+'/'+label+'.glb',bytes);
 return j;
}
st.identity[10]=.8;st.expression[3]=.35;applyPreset(s,st.rotations,'stride');st.rotations[s.jointMap.left_arm*3+2]=.5;st.rotations[s.jointMap.right_hand*3+2]=-.45;st.translation.set([.2,-.15,.3]);ev();
const gnm=s.vOut.slice(),neutral=s.vBind.slice(),canonical=canonicalMesh(top),glb=buildRiggedGLB(s,top);
verify(canonical,glb.bytes,gnm,neutral,'GNM-rigged');assert.deepEqual(s.vOut,gnm);
const four=buildRiggedGLB(s,top,null,{fourWeights:true}),fourData=read(four.bytes);
assert(four.maxDroppedWeight>0&&four.maxDroppedWeight<.2);
for(const pr of fourData.j.meshes[0].primitives){
 const at=pr.attributes;assert(!('JOINTS_1' in at));const w=fourData.access(at.WEIGHTS_0);
 for(let i=0;i<w.length;i+=4)assert(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<1e-6);
}
if(process.env.POSEL_GLB_FOLDER)fs.writeFileSync(process.env.POSEL_GLB_FOLDER+'/GNM-rigged-4.glb',four.bytes);
console.log('4-weight compatibility mode, max discarded total weight',four.maxDroppedWeight);
st.rotations.fill(0);st.translation.fill(0);ev();
const mesh=parseOwnOBJ(gunzipSync(fs.readFileSync('Studio/assets/own-example.obj.gz')).toString(),'MakeHuman');const alignment=makeAlignment(mesh.positions,s.vOut),rest=transformVertices(mesh.positions,alignmentMatrix(alignment));
fitDriverWrists(s,st,rest);ev();const binding={...transferWeights({target:rest,reference:s.vOut,triangles:s.visibleTriangles,skinJ:s.sparseJ,skinW:s.sparseW,height:bounds(s.vOut).size[1],faces:mesh.faceIndices,offsets:mesh.faceOffsets}),...bindTransforms(s)};
const own={mesh,alignment,rest,binding};
const stroke=makeStroke();paintDab(binding,s,weightAdjacency(mesh),[[100,.95],[101,.9]],s.jointMap.left_hand,'add',.5,stroke);assert(stroke.size>0);
verify(mesh,buildRiggedGLB(s,top,own).bytes,rest,rest,'Own-bind-rigged');
applyPreset(s,st.rotations,'wave');st.rotations[s.jointMap.left_arm*3+2]=.45;st.translation.set([.1,.2,-.05]);ev();
const posed=skinOwn(rest,binding,s);verify(mesh,buildRiggedGLB(s,top,own).bytes,posed,rest,'Own-posed-rigged');assert.throws(()=>buildRiggedGLB(s,top,{mesh,rest}),/Bind/);
console.log('P10.2 genuine skin weights, actual FK hierarchy, twist transforms, non-neutral bind, painted weight and pose parity.');
