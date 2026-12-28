import {hasLocalShape,LOCAL_MIN,LOCAL_MAX} from './local-shape.js?v=P51.0';
// Stylised editing uses the very same 96 genuine GNM identity coefficients.
// Keep the opt-in as non-enumerable metadata on the existing identity array:
// all pose-state copying/iteration still sees exactly four numerical arrays.
export const NORMAL_SHAPE_LIMIT=3,STYLISED_SHAPE_LIMIT=6;
export const isStylised=identity=>identity?.stylised===true;
export function setStylised(identity,on){
 if(on){if(identity.length!==96)throw Error('Stylised mode needs the expanded GNM identity.');Object.defineProperty(identity,'stylised',{value:true,writable:true,configurable:true,enumerable:false})}
 else {delete identity.stylised;delete identity.localShape}
 return identity;
}
export const identityLimit=identity=>isStylised(identity)?STYLISED_SHAPE_LIMIT:NORMAL_SHAPE_LIMIT;
export const coefficientBounds=(lo,hi,stylised=false)=>stylised?[lo*2,hi*2]:[lo,hi];
export function measurementBounds(m,stylised=false,identity){if(stylised&&m.localDelta){const baseline=m.base+m.gradient.reduce((sum,v,i)=>sum+v*(identity?.[i]||0),0)+(identity?.localShape?m.localResponses.reduce((sum,v,i)=>sum+(i===m.localIndex?0:v*identity.localShape[i]),0):0);return [baseline+m.localDelta*LOCAL_MIN,baseline+m.localDelta*LOCAL_MAX]}return stylised?[Math.max(m.base*.08,m.base+2*(m.min-m.base)),m.base+2*(m.max-m.base)]:[m.min,m.max]}
// The eight added named proportions have narrower normal UI ranges (±2),
// while the normal global identity guard remains ±3 for file compatibility.
export const normalControlLimit=index=>index>=50&&index<=57?2:3;
export const exceedsNormal=identity=>hasLocalShape(identity)||identity.some((v,i)=>Math.abs(v)>normalControlLimit(i)+1e-6);
export function normalizedIdentity(identity){let factor=1;for(let i=0;i<identity.length;i++)if(Math.abs(identity[i])>normalControlLimit(i))factor=Math.min(factor,normalControlLimit(i)/Math.abs(identity[i]));return Float32Array.from(identity,v=>v*factor)}
