// Actual Body Studio GNM expression response projected by verified canonical
// head correspondence. This is local artistic refinement, not a second photo
// predictor or a guess about the Head Studio coefficient basis.
import {headMap,seamFade,HEAD_V} from './head-transfer.js?v=P13.1';
import {buildFaceZones} from './face-zones.js?v=P40.3';
export const FACE_DETAIL_COUNT=43;
export const zeroFaceDetail=()=>new Float32Array(FACE_DETAIL_COUNT);
export function validateFaceDetail(values){
 if(values===undefined||values===null)return null;
 if((!Array.isArray(values)&&!ArrayBuffer.isView(values))||values.length!==FACE_DETAIL_COUNT||!Array.from(values).every(x=>Number.isFinite(x)&&Math.abs(x)<=3))throw Error('Invalid attached facial refinement coefficients.');
 return Array.from(values).some(x=>x!==0)?Array.from(Float32Array.from(values)):null;
}
const cache=new WeakMap();
function attachedBasis(s){
 if(cache.has(s))return cache.get(s);
 if(s.exSparse?.length!==FACE_DETAIL_COUNT||s.numVertices!==37105)throw Error('Unsupported attached expression basis.');
 const inverse=new Int32Array(37105).fill(-1);headMap.forEach((b,i)=>inverse[b]=i);
 // Keep sparse mapped rows. Sparse GNM deltas are genuine local metre offsets.
 const basis=s.exSparse.map(b=>{
  const indices=[],delta=[],lookup=new Map();
  for(let j=0;j<b.count;j++){
   const i=inverse[b.indices[j]];if(i<0||!seamFade[i])continue;
   lookup.set(i,indices.length*3);indices.push(i);
   for(let k=0;k<3;k++)delta.push(b.deltas[j*3+k]*seamFade[i]/255);
  }
  return {indices:Uint16Array.from(indices),delta:Float32Array.from(delta),lookup};
 });
 const result={inverse,basis};cache.set(s,result);return result;
}
export function attachedFaceDelta(s,values,scale=1){
 const face=validateFaceDetail(values);if(!face)return null;
 if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid fitted head scale.');
 const out=new Float32Array(HEAD_V*3),{basis}=attachedBasis(s);
 for(let i=0;i<face.length;i++){const c=face[i];if(!c)continue;const b=basis[i];for(let j=0;j<b.indices.length;j++)for(let a=0;a<3;a++)out[b.indices[j]*3+a]+=c*b.delta[j*3+a]}
 // Bound the extra artistic displacement alone. The original fitted pose is
 // retained and can be recovered independently. This does not claim that
 // arbitrary extreme facial combinations avoid self-intersection.
 for(let i=0;i<out.length;i+=3)if(Math.hypot(out[i],out[i+1],out[i+2])>.075)throw Error('Facial refinement limit reached. Reduce the expression intensity.');
 if(scale!==1)for(let i=0;i<out.length;i++)out[i]*=scale;
 return out;
}
export function attachedFaceZones(s,pack){
 const {inverse,basis}=attachedBasis(s),zones=buildFaceZones({base:pack.neutral,labels:s.raw.expressionLabels,vertex:i=>inverse[i],delta:(k,i,a)=>{const b=basis[k],n=b.lookup.get(i);return n===undefined?0:b.delta[n+a]}});
 return zones;
}
