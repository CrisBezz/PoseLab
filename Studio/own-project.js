import {normalizeFit,configureFit,validFit} from './own-fit.js?v=P8.0';
// Custom project holds the unchanged original geometry, UV/group data, exact
// alignment and binding, and the existing GNM pose arrays. No source video,
// photo, textures or capture data. Pose-only history remains small.
import {validateOwnMesh,LIMITS} from './own-mesh.js?v=P33.0';
import {alignmentMatrix,transformVertices,OWN_K} from './own-rig.js?v=P6.1';
import {newState,deserialize,serialize} from './pose.js?v=P51.0';
const encode=a=>{const bytes=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(''))};
function decode(s,T,max){if(typeof s!=='string'||s.length>Math.ceil(max*T.BYTES_PER_ELEMENT/3)*4+4)throw Error('Oversized custom project array.');const raw=atob(s);if(raw.length%T.BYTES_PER_ELEMENT||raw.length/T.BYTES_PER_ELEMENT>max)throw Error('Invalid custom project array.');const bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new T(bytes.buffer)}
export function serializeOwnProject(own,state){
 const m=own.mesh,b=own.binding,report=b?.report;
 const mix=own.artistMix;return JSON.stringify({format:'PoseLab own',version:mix?3:own.fitOffsets?2:1,...(mix?{artistMix:{base:encode(mix.base),mid:encode(mix.mid),a:mix.a,b:mix.b}}:{}),...(own.fitOffsets?{fitOffsets:Array.from(own.fitOffsets)}:{}),basis:'gnm-p4-physique-v1',driver:JSON.parse(serialize(state)),
  mesh:{name:m.name,format:m.format,positions:encode(m.positions),uvs:encode(m.uvs),faceOffsets:encode(m.faceOffsets),faceIndices:encode(m.faceIndices),uvIndices:encode(m.uvIndices),faceGroups:encode(m.faceGroups),groups:m.groups,warnings:m.warnings},
  alignment:own.alignment,bindPose:own.bindPose?JSON.parse(own.bindPose):null,
  binding:b?{joints:encode(b.joints),weights:encode(b.weights),rotations:encode(b.rotations),translations:encode(b.translations),report,...(own.fitOffsets?{fitKey:JSON.stringify(Array.from(own.fitOffsets))}:{})}:null});
}
export function deserializeOwnProject(text,solver){
 if(text.length>LIMITS.projectBytes)throw Error('Custom project is too large.');
 const p=JSON.parse(text);if(p.format!=='PoseLab own'||![1,2,3].includes(p.version)||p.basis!=='gnm-p4-physique-v1'||!p.mesh||!p.driver)throw Error('Unsupported own-character project.');
 const m=p.mesh,mesh=validateOwnMesh({name:m.name,format:m.format,positions:decode(m.positions,Float32Array,LIMITS.vertices*3),uvs:decode(m.uvs,Float32Array,LIMITS.uvs*2),faceOffsets:decode(m.faceOffsets,Uint32Array,LIMITS.faces+1),faceIndices:decode(m.faceIndices,Uint32Array,LIMITS.faces*4),uvIndices:decode(m.uvIndices,Int32Array,LIMITS.faces*4),faceGroups:decode(m.faceGroups,Uint16Array,LIMITS.faces),groups:Array.isArray(m.groups)?m.groups:[],warnings:Array.isArray(m.warnings)?m.warnings.slice(0,8).map(x=>String(x).slice(0,256)):[]});
 const state=newState(solver);deserialize(state,JSON.stringify(p.driver));if(state.identity.stylised)throw Error('Stylised drivers are not supported in Own projects.');
 const fitOffsets=normalizeFit(p.fitOffsets);if((p.version===1&&!!fitOffsets)||(p.version===2&&!fitOffsets)||(p.version<3&&p.artistMix)||(p.version===3&&!p.artistMix))throw Error('Invalid fitted project version.');
 let artistMix=null;
 if(p.version===3){
  const m=p.artistMix,n=37105*3,a=m.a,b=m.b;
  if(mesh.positions.length!==n||mesh.faceOffsets.length!==37001||!mesh.completeUV||mesh.uvs.length!==38655*2||!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a+b<1||a+b>100)throw Error('Invalid artist contribution metadata.');
  const base=decode(m.base,Float32Array,n),mid=decode(m.mid,Float32Array,n);
  if(base.length!==n||mid.length!==n||!base.every(Number.isFinite)||!mid.every(Number.isFinite)||(!a&&!mid.every((x,i)=>x===base[i]))||(!b&&!mid.every((x,i)=>x===mesh.positions[i])))throw Error('Invalid artist contribution coordinates.');
  artistMix={base,mid,a,b};
 }
 const priorFit=solver.fitOffsets;
 const alignment=p.alignment,settings=alignment?.settings;
 if(!settings||!['y','z'].includes(settings.up)||![0,90,180,270].includes(settings.yaw)||!Number.isFinite(settings.relativeScale)||settings.relativeScale<.5||settings.relativeScale>1.5||!Array.isArray(settings.offset)||settings.offset.length!==3||!settings.offset.every(v=>Number.isFinite(v)&&Math.abs(v)<=.5))throw Error('Invalid saved alignment settings.');
 const matrix=alignmentMatrix(alignment),rest=transformVertices(mesh.positions,matrix);if(!rest.every(Number.isFinite))throw Error('Invalid aligned geometry.');
 let binding=null,bindPose=null;
 if(p.binding){
  if(fitOffsets&&p.binding.fitKey!==JSON.stringify(Array.from(fitOffsets)))throw Error('Saved fitted GNM offsets differ from the original binding.');
  if(!p.bindPose)throw Error('Missing original bind pose.');
  const bindState=newState(solver);deserialize(bindState,JSON.stringify(p.bindPose));if(bindState.identity.stylised)throw Error('Stylised bind rigs are not supported in Own projects.');
  if(!bindState.identity.every((v,i)=>v===state.identity[i]))throw Error('Driver physique differs from bound rig.');
  const n=mesh.positions.length/3,x=p.binding,r=x.report;
  if(!r||r.count!==n||!['coverage','mean','max','p95','height'].every(k=>Number.isFinite(r[k])&&r[k]>=0)||r.coverage<.55||r.coverage>1||r.height<=0||r.mean>r.max||r.p95>r.max+1e-6)throw Error('Invalid saved alignment report.');
  binding={joints:decode(x.joints,Uint8Array,n*OWN_K),weights:decode(x.weights,Float32Array,n*OWN_K),rotations:decode(x.rotations,Float64Array,88*9),translations:decode(x.translations,Float64Array,88*3),report:x.report};
  if(binding.joints.length!==n*OWN_K||binding.weights.length!==n*OWN_K||binding.rotations.length!==88*9||binding.translations.length!==88*3||!binding.rotations.every(Number.isFinite)||!binding.translations.every(Number.isFinite)||binding.joints.some(i=>i>=88))throw Error('Invalid saved rig binding.');
  for(let i=0;i<n;i++){let sum=0;for(let k=0;k<OWN_K;k++){const w=binding.weights[i*OWN_K+k];if(!Number.isFinite(w)||w<0||w>1)throw Error('Invalid saved skin weight.');sum+=w}if(Math.abs(sum-1)>1e-4)throw Error('Unnormalized saved skin weights.')}
  // Validate saved transform matrices against genuine driver evaluation.
  try{configureFit(solver,fitOffsets);solver.evaluate(bindState.identity,bindState.expression,bindState.rotations,bindState.translation);
   if(!validFit(solver)||!solver.rigR.every((v,i)=>Math.abs(v-binding.rotations[i])<1e-7)||!solver.skinT.every((v,i)=>Math.abs(v-binding.translations[i])<1e-7))throw Error('Saved bind transforms do not match fitted GNM.');
  }finally{configureFit(solver,priorFit)}
  bindPose=serialize(bindState);
 }
 if(fitOffsets&&!binding){try{configureFit(solver,fitOffsets);solver.evaluate(state.identity,state.expression,state.rotations,state.translation,true);if(!validFit(solver))throw Error('Invalid fitted skeleton.')}finally{configureFit(solver,priorFit)}}
 return {own:{mesh,alignment,rest,binding,bindPose,fitOffsets,...(artistMix?{artistMix}:{})},state};
}
