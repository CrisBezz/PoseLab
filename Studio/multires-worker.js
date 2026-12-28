import {readMultiresFile,prepareMultires,multiresNOM} from './multires.js?v=P60.0';
let prepared=null;
self.onmessage=async({data:d})=>{try{
 if(d.action==='open'){
  const source=await readMultiresFile(d.file),reference=d.reference?await readMultiresFile(d.reference):null;
  prepared=prepareMultires(source,d.top,d.skinJ,d.skinW,reference,progress=>self.postMessage({progress}));
  self.postMessage({ready:{preview:prepared.preview,level:prepared.level,provenance:prepared.provenance,vertices:prepared.high.positions.length/3,faces:prepared.high.faceOffsets.length-1,layers:prepared.layers.map(x=>x.name)}});
 }else if(d.action==='export'&&prepared){
  const bytes=multiresNOM(prepared,d.bind,d.current,d.poseLayer);self.postMessage({exportId:d.id,bytes},[bytes.buffer]);
 }
}catch(e){self.postMessage({error:e.message,exportId:d.id})}};
