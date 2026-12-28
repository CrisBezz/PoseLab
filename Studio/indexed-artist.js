// The GNM artist round trip only applies to exact oriented polygon/index
// correspondence. Never transfer by index to an unrelated or remeshed model.
import {canonicalMesh} from './posed-glb.js?v=P10.2';
import {alignmentMatrix,transformVertices,bindTransforms,bounds,OWN_K} from './own-rig.js?v=P6.1';
import {configureFit,validFit} from './own-fit.js?v=P8.0';
import {ownNOM} from './own-export.js?v=P33.0';
import {headRest,posedIndexedAttachment,unifiedVertices,mappedIndexedHeadBinding} from './head-assembly.js?v=P60.0';
import {skinOwn} from './own-rig.js?v=P6.1';
export function indexedCompatibility(mesh,top){
 if(!mesh||mesh.artistIndexIssue||mesh.positions.length!==37105*3||mesh.faceOffsets.length!==37001||mesh.faceIndices.length!==top.quads.length||
  !mesh.faceOffsets.every((x,i)=>x===i*4)||!mesh.faceIndices.every((x,i)=>x===top.quads[i]))return false;
 // Require the original indexed UV layout too, including float tolerance
 // for Nomad's exported V-axis conversion. Sculpt edits must not remap UVs.
 return mesh.completeUV&&!mesh.partialUV&&mesh.uvIndices.length===top.uvFaces.length&&mesh.uvIndices.every((x,i)=>x===top.uvFaces[i])&&mesh.uvs.length===top.uvs.length&&mesh.uvs.every((x,i)=>Math.abs(x-top.uvs[i])<2e-6);
}
const meanDistance=(a,b)=>Math.sqrt(a.reduce((sum,x,i)=>sum+(x-b[i])**2,0)/a.length*3);
function solve4(A,b){
 const m=A.map((row,i)=>[...row,b[i]]);
 for(let i=0;i<4;i++){let p=i;for(let j=i+1;j<4;j++)if(Math.abs(m[j][i])>Math.abs(m[p][i]))p=j;[m[i],m[p]]=[m[p],m[i]];const a=m[i][i];if(Math.abs(a)<1e-12)return null;for(let k=i;k<=4;k++)m[i][k]/=a;for(let j=0;j<4;j++)if(j!==i){const f=m[j][i];for(let k=i;k<=4;k++)m[j][k]-=f*m[i][k]}}
 return m.map(x=>x[4]);
}
// Weighted local affine displacement estimate at the original joint centre.
// The intercept handles translations; slope terms account for symmetric
// thickness changes and uniform artistic scaling without pushing the joint
// towards one side of an unevenly sampled surface.
export function estimateIndexedFit(s,state,rest){
 if(rest.length!==s.numVertices*3||!rest.every(Number.isFinite))throw Error('Indexed sculpt geometry mismatch.');
 const prior=s.fitOffsets,zero=new Float32Array(state.rotations.length),expr=new Float32Array(state.expression.length),root=new Float32Array(3);
 try{
  configureFit(s,null);const base=s.evaluate(state.identity,expr,zero,root).slice(),joints=s.jBind.slice(),height=bounds(base).size[1],before=meanDistance(base,rest),candidate=new Float64Array(s.numControlJoints*3);
  const membership=Array.from({length:s.numControlJoints},(_,j)=>new Set([j,s.jointParents[j],...Array.from(s.jointParents).flatMap((p,k)=>p===j?[k]:[])]));
  for(let j=0;j<s.numControlJoints;j++){
   const at=j*3,parent=s.jointParents[j];let bone=parent>=0?Math.hypot(joints[at]-joints[parent*3],joints[at+1]-joints[parent*3+1],joints[at+2]-joints[parent*3+2]):height*.07;
   if(!Number.isFinite(bone)||bone<=0)bone=height*.06;const radius=Math.max(height*.009,Math.min(height*.105,bone*.68)),A=Array.from({length:4},()=>new Float64Array(4)),B=Array.from({length:3},()=>new Float64Array(4));let sum=0;
   for(let i=0;i<s.numVertices;i++){
    const k=i*3,x=(base[k]-joints[at])/radius,y=(base[k+1]-joints[at+1])/radius,z=(base[k+2]-joints[at+2])/radius,d2=x*x+y*y+z*z;
    if(d2>16)continue;
    let influence=0;for(let w=0;w<5;w++){const ctrl=s.rigCtrlIdx[s.sparseJ[i*5+w]];if(ctrl===j)influence+=s.sparseW[i*5+w];else if(membership[j].has(ctrl))influence+=s.sparseW[i*5+w]*.28}
    if(influence<.001)continue;const weight=influence*Math.exp(-d2*.5),p=[1,x,y,z];sum+=weight;
    for(let a=0;a<4;a++){for(let b=0;b<4;b++)A[a][b]+=weight*p[a]*p[b];for(let axis=0;axis<3;axis++)B[axis][a]+=weight*p[a]*(rest[k+axis]-base[k+axis])}
   }
   if(sum<1e-8)continue;for(let a=1;a<4;a++)A[a][a]+=sum*.001;
   for(let axis=0;axis<3;axis++){const fitted=solve4(A,B[axis]);candidate[at+axis]=fitted?Math.max(-height*.25,Math.min(height*.25,fitted[0])):0}
  }
  let best={offsets:null,before,after:before};for(const strength of [1,.75,.5,.25]){
   const offsets=Float64Array.from(candidate,x=>x*strength);configureFit(s,offsets);const guide=s.evaluate(state.identity,expr,zero,root);
   if(!validFit(s))continue;const after=meanDistance(guide,rest);if(after<best.after)best={offsets:offsets.slice(),before,after};
  }
  if(!best.offsets||best.after>before*.98||before-best.after<height*.001)throw Error('No reliable indexed joint adjustment. Inspect and edit fitting nodes if needed.');
  return best;
 }finally{configureFit(s,prior);s.evaluate(state.identity,state.expression,state.rotations,state.translation)}
}
export function indexedBinding(s,rest){
 if(rest.length!==s.numVertices*3||!rest.every(Number.isFinite))throw Error('Indexed sculpt geometry mismatch.');
 const n=s.numVertices,joints=new Uint8Array(n*OWN_K),weights=new Float32Array(n*OWN_K),dist=new Float32Array(n),height=bounds(s.vOut).size[1];let total=0,max=0;
 for(let i=0;i<n;i++){let sum=0;for(let k=0;k<5;k++)sum+=s.sparseW[i*5+k];if(sum<.99||sum>1.01)throw Error('Invalid canonical influence weights.');
  for(let k=0;k<5;k++){joints[i*OWN_K+k]=s.sparseJ[i*5+k];weights[i*OWN_K+k]=s.sparseW[i*5+k]/sum}
  const d=Math.hypot(rest[i*3]-s.vOut[i*3],rest[i*3+1]-s.vOut[i*3+1],rest[i*3+2]-s.vOut[i*3+2]);dist[i]=d;total+=d;max=Math.max(max,d)
 }
 dist.sort();return {joints,weights,...bindTransforms(s),report:{method:'indexed-gnm',coverage:1,mean:total/n,max,p95:dist[Math.floor((n-1)*.95)],height,count:n}};
}
export function neutralArtistNOM(s,state,top){
 const prior=s.fitOffsets;
 try{configureFit(s,null);const v=s.evaluate(state.identity,new Float32Array(state.expression.length),new Float32Array(state.rotations.length),new Float32Array(3)).slice();return ownNOM({...canonicalMesh(top),name:'PoseLab Artist Sculpt Base',positions:v},v,{artistRoundtrip:true})}
 finally{configureFit(s,prior);s.evaluate(state.identity,state.expression,state.rotations,state.translation)}
}
// Authoritative zero-identity source coordinates shared by export and
// non-destructive artist morph previews.
export function artistNeutralSource(own,s,state){
 const prior=s.fitOffsets;
 try{configureFit(s,null);const neutral=s.evaluate(new Float32Array(state.identity.length),new Float32Array(state.expression.length),new Float32Array(state.rotations.length),new Float32Array(3)).slice();return transformVertices(neutral,alignmentMatrix(own.alignment).invert())}
 finally{configureFit(s,prior);s.evaluate(state.identity,state.expression,state.rotations,state.translation)}
}
export function artistLayerNOM(own,s,state,top,posed,poseLayer){
 if(!indexedCompatibility(own.mesh,top))throw Error('Artist PHYSIQUE requires the exact original GNM quad/vertex correspondence and indexed UVs.');
 const base=artistNeutralSource(own,s,state),sculpt=own.mesh.positions,v=poseLayer?posed:sculpt,layers=[{name:'PHYSIQUE',from:base,to:sculpt}];
 if(poseLayer)layers.push({name:'BODY POSE',from:sculpt,to:v});
 return ownNOM(own.mesh,v,{sculptLayers:layers});
}

// A deliberately authored, smooth indexed test sculpt (not claimed to be a
// photo-generated character). Used to exercise the actual round-trip.
export function artistSampleTransform(v){
 const out=v.slice();for(let i=0;i<out.length;i+=3){const x=v[i],y=v[i+1],z=v[i+2];
  const shoulder=Math.exp(-(((y-1.35)/.22)**2)),low=Math.max(0,Math.min(.9,y));
  out[i]=x*(1.17+.18*shoulder);out[i+1]=y+.13*low;out[i+2]=z*1.13;
 }
 return out;
}
export function indexedArtistSampleNOM(s,state,top){
 const prior=s.fitOffsets;
 try{configureFit(s,null);const v=s.evaluate(new Float32Array(state.identity.length),new Float32Array(state.expression.length),new Float32Array(state.rotations.length),new Float32Array(3)).slice(),sculpt=artistSampleTransform(v);return ownNOM({...canonicalMesh(top),name:'Indexed Artist Sample',positions:sculpt},sculpt)}
 finally{configureFit(s,prior);s.evaluate(state.identity,state.expression,state.rotations,state.translation)}
}

export function indexedArtistAssemblyNOM(own,s,state,top,pack,settings,layer,physique,components=false){
 if(!own?.binding||!indexedCompatibility(own.mesh,top))throw Error('Indexed head assembly requires the verified original GNM artist topology and binding.');
 if((physique||components)&&!layer)throw Error('Enable BODY POSE and EXPRESSION for the editable shape layers.');
 if(components&&(physique||!own.artistMix))throw Error('Choose the artist contributions or PHYSIQUE, not both.');
 const prior=s.fitOffsets,placement={...settings,custom:true,indexed:true,expression:layer?1:settings.expression},matrix=alignmentMatrix(own.alignment).invert();
 const currentBody=skinOwn(own.rest,own.binding,s),binding=mappedIndexedHeadBinding(own),head=posedIndexedAttachment(pack,s,placement,own,binding);
 const base=transformVertices(unifiedVertices(own.rest,head.neutral),matrix),posed=transformVertices(unifiedVertices(currentBody,head.posedNeutral),matrix),photo=transformVertices(unifiedVertices(currentBody,head.posedPhoto),matrix),final=transformVertices(unifiedVertices(currentBody,head.posedExpression),matrix);
 let original=base,layers=layer?[{name:'BODY POSE',from:base,to:posed},{name:'EXPRESSION',from:posed,to:photo},...(settings.face?.some(Boolean)?[{name:'FACE DETAIL',from:photo,to:final}]:[])]:[];
 if(components){
  // Keep the exact committed source-space palette endpoints. HEAD FIT is
  // the additional neutral head replacement atop the selected mixed sculpt;
  // seam fading belongs to that existing attachment operation. These are
  // additive deltas, not a second rig or live refit at partial slider values.
  const mix=own.artistMix,sculpt=own.mesh.positions;
  original=mix.base;
  const shape=[];
  if(mix.a)shape.push({name:'ARTIST A '+mix.a+'%',from:mix.base,to:mix.mid});
  if(mix.b)shape.push({name:'ARTIST B '+mix.b+'%',from:mix.mid,to:sculpt});
  shape.push({name:'HEAD FIT',from:sculpt,to:base});
  layers.unshift(...shape);
 }
 if(physique)try{
  configureFit(s,null);const zero=s.evaluate(new Float32Array(state.identity.length),new Float32Array(state.expression.length),new Float32Array(state.rotations.length),new Float32Array(3)).slice();
  original=transformVertices(zero,matrix);layers.unshift({name:'PHYSIQUE',from:original,to:settings.splitFit?own.mesh.positions:base});
 }finally{configureFit(s,prior);s.evaluate(state.identity,state.expression,state.rotations,state.translation)}
 if(layer&&settings.splitFit&&!components){if(!physique)original=own.mesh.positions;layers.splice(physique?1:0,0,{name:'HEAD FIT',from:own.mesh.positions,to:base})}
 return ownNOM({...own.mesh,name:'PoseLab indexed artist + fitted head',positions:original},final,{sculptLayers:layers});
}
