import {verifiedModel,verifiedPhysique,extendModel} from './model.js';
import {fit} from './physique-fit.js?v=P14.5';
import './vendor/gnm-body.js';
self.onmessage=async e=>{
 try{
  const {target,pose,identity}=e.data;self.postMessage({stage:'Loading local GNM physique solver…'});
  const [raw,extra]=await Promise.all([verifiedModel(),verifiedPhysique()]);
  const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra));
  const result=fit(s,target,pose,identity,pose==='standing'?8:6,(i,n)=>self.postMessage({stage:(pose==='standing'?'Calibrating standing stance + physique · ':'Fitting genuine body morphs · ')+(i+1)+' / '+n,progress:i/n}));
  self.postMessage({result});
 }catch(e){self.postMessage({error:e.message||String(e)})}
};
