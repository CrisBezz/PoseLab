import {verifiedModel,verifiedPhysique,extendModel} from './model.js';
import {fitPosedPhysique,posedPhysiqueSample} from './posed-physique-fit.js?v=P62.0';
import './vendor/gnm-body.js';
self.onmessage=async e=>{
 try{
  self.postMessage({stage:'Loading verified local GNM geometry…'});
  const [raw,extra]=await Promise.all([verifiedModel(),verifiedPhysique()]),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra));
  if(e.data.sample){const result=posedPhysiqueSample(s,e.data);self.postMessage({sample:result},result.samples.map(v=>v.mask.buffer));return}
  const result=fitPosedPhysique(s,e.data,(stage,i,n)=>self.postMessage({stage:stage+' · '+(i+1)+' / '+n,progress:i/n}));
  self.postMessage({result},result.comparisons.flatMap(c=>[c.before.buffer,c.after.buffer]));
 }catch(err){self.postMessage({error:err.message||String(err)})}
};
