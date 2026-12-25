// Portable glTF FK rig: actual 64 GNM control joints and all 88 deformation
// joints (including separately evaluated swing/twist). No proprietary solver,
// IK/pins/shape sliders exported. Own meshes use their aligned studio metres.
import * as T from './vendor/three.module.js';
import {buildPosedGLB,canonicalMesh} from './posed-glb.js?v=P10.2';
import {OWN_K} from './own-rig.js';
const matrix=(r,t,i)=>new T.Matrix4().set(
 r[i*9],r[i*9+1],r[i*9+2],t[i*3],
 r[i*9+3],r[i*9+4],r[i*9+5],t[i*3+1],
 r[i*9+6],r[i*9+7],r[i*9+8],t[i*3+2],0,0,0,1);
function pivotTransforms(s,r,skin){
 const t=new Float64Array(s.numDeformationJoints*3);
 for(let d=0;d<s.numDeformationJoints;d++){
  const c=s.rigCtrlIdx[d]*3,b=d*9;
  for(let k=0;k<3;k++)t[d*3+k]=skin[d*3+k]+r[b+k*3]*s.jBind[c]+r[b+k*3+1]*s.jBind[c+1]+r[b+k*3+2]*s.jBind[c+2];
 }
 return t;
}
function node(name,m){
 // Use TRS rather than a matrix so external DCC joints are directly editable.
 const p=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3();m.decompose(p,q,scale);
 if(!p.toArray().every(Number.isFinite)||!q.toArray().every(Number.isFinite)||scale.toArray().some(x=>Math.abs(x-1)>1e-5))throw Error('Invalid rig transform.');
 return {name,translation:p.toArray(),rotation:q.normalize().toArray(),children:[]};
}
export function rigExportData(s,own=null){
 if(own&&!own.binding)throw Error('Bind your character before exporting a rig.');
 const J=s.numControlJoints,D=s.numDeformationJoints;
 const control=Array.from({length:J},(_,i)=>matrix(s.worldR,s.worldT,i));
 const nodes=control.map((m,i)=>node(s.jointNames[i],s.jointParents[i]<0?m:control[s.jointParents[i]].clone().invert().multiply(m)));
 for(let i=0;i<J;i++)if(s.jointParents[i]>=0)nodes[s.jointParents[i]].children.push(i);
 const current=pivotTransforms(s,s.rigR,s.skinT);
 let bindR,bindT;
 if(own){bindR=own.binding.rotations;bindT=pivotTransforms(s,bindR,own.binding.translations)}
 else{
  bindR=new Float64Array(D*9);for(let d=0;d<D;d++)bindR[d*9]=bindR[d*9+4]=bindR[d*9+8]=1;
  bindT=new Float64Array(D*3);for(let d=0;d<D;d++)bindT.set(s.jBind.subarray(s.rigCtrlIdx[d]*3,s.rigCtrlIdx[d]*3+3),d*3);
 }
 const inverseBind=new Float32Array(D*16);
 for(let d=0;d<D;d++){
  const c=s.rigCtrlIdx[d],world=matrix(s.rigR,current,d),local=control[c].clone().invert().multiply(world);
  nodes[c].children.push(J+d);
  nodes.push(node('Skin_'+s.jointNames[c]+'_'+d,local));
  matrix(bindR,bindT,d).invert().toArray(inverseBind,d*16);
 }
 for(const n of nodes)if(!n.children.length)delete n.children;
 return {nodes,inverseBind,jointIndices:Array.from({length:D},(_,i)=>J+i),joints:own?own.binding.joints:s.sparseJ,weights:own?own.binding.weights:s.sparseW,stride:own?OWN_K:5};
}
export function buildRiggedGLB(s,top,own=null,{fourWeights=false}={}){
 const mesh=own?.mesh||canonicalMesh(top),v=own?.rest||s.vBind;
 return buildPosedGLB(mesh,v,{skin:{...rigExportData(s,own),maxInfluences:fourWeights?4:8}});
}
