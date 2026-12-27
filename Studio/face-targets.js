// The visible control target is intentionally NOT the full PCA influence.
// The same compact anatomical ownership follows both GNM meshes through pose
// and identity changes. See prepare-face-targets.py for the verified source.
import {FACE_TARGET_DATA} from './face-targets-data.js?v=P38.1';
import {headMap} from './head-transfer.js?v=P13.1';
const bytes=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
const ids=b64=>new Uint16Array(bytes(b64).buffer);
export function faceTargets(zones,count){
 const inverse=count===headMap.length?new Int32Array(37105).fill(-1):null;
 if(inverse)headMap.forEach((b,i)=>inverse[b]=i);
 else if(count!==37105)throw Error('Face targets require verified GNM topology');
 const owner=new Uint8Array(count),weight=new Float32Array(count),visible=new Float32Array(count),colors=[];
 zones.forEach((z,k)=>{
  const data=FACE_TARGET_DATA[z.key];if(!data)throw Error('Unknown facial target');
  colors[k]=data.color;const index=k+1,src=ids(data.ids),w=bytes(data.weights);
  if(src.length!==w.length)throw Error('Invalid facial target');
  src.forEach((id,i)=>{const v=inverse?inverse[id]:id;if(v<0||v>=count||owner[v])throw Error('Invalid overlapping facial target');owner[v]=index;visible[v]=weight[v]=w[i]/255});
  ids(data.aperture).forEach(id=>{const v=inverse?inverse[id]:id;if(v>=0&&v<count&&!owner[v]){owner[v]=index;weight[v]=.8}});
 });
 return {owner,weight,visible,colors,zones};
}
export function hitFaceTarget(targets,indices,bary,forced=''){
 const score=new Float32Array(targets.zones.length);for(let i=0;i<3;i++){const v=indices[i],id=targets.owner[v]-1;if(id>=0)score[id]+=Math.max(0,bary[i])*targets.weight[v]}
 let best=-1,high=.12;for(let k=0;k<score.length;k++)if(score[k]>high&&(!forced||targets.zones[k].key===forced)){best=k;high=score[k]}
 return best<0?null:targets.zones[best];
}
