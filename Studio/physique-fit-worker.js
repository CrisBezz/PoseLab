import {verifiedModel,verifiedPhysique,extendModel} from './model.js';
import {fitCalibrated} from './physique-fit.js?v=P15.0';
import './vendor/gnm-body.js';
self.onmessage=async e=>{
 try{
  const {target,pose,identity,extraAngles=[]}=e.data;self.postMessage({stage:'Loading local GNM physique solver…'});
  const [raw,extra]=await Promise.all([verifiedModel(),verifiedPhysique()]);
  const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra));
  const result=fitCalibrated(s,target,pose,identity,pose==='standing'?8:6,(i,n)=>self.postMessage({stage:(extraAngles.length?(i<n/2?'Front/side starting fit · ':'Refining all reference views · '):pose==='standing'?'Calibrating standing stance + physique · ':'Fitting genuine body morphs · ')+(i+1)+' / '+n,progress:i/n}),extraAngles);
  self.postMessage({result});
 }catch(e){self.postMessage({error:e.message||String(e)})}
};
