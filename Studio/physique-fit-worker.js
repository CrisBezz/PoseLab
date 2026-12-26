import {verifiedModel,verifiedPhysique,extendModel} from './model.js';
import {fitCalibrated,standingReferencePose,STANCE_INITIAL} from './physique-fit.js?v=P18.0';
import {newState,applyPreset} from './pose.js';
import {buildComparison} from './physique-compare.js?v=P19.0';
import {fitArtistMorph,artistMorphSample} from './artist-fit.js?v=P31.0';
import './vendor/gnm-body.js';
self.onmessage=async e=>{
 try{
  const {artist,artistSample,artistSampleOffset,artistMasks,target,pose,identity,extraAngles=[],refineCamera=false,regions=[],frames=[]}=e.data;
  if(artist){
   if(artistSample){const samples=artistMorphSample(artist,undefined,artistSampleOffset?[12,79]:[0,90]);self.postMessage({samples},samples.map(v=>v.data.buffer));return}
   const result=fitArtistMorph(artist,target,extraAngles,frames,(t,phase)=>self.postMessage({stage:phase==='outline'?'Checking every reference pixel…':phase==='camera'?'Refining camera angles and authored blend · '+Math.round(t*100)+'%':'Searching authored artist blend · '+Math.round(t*100)+' / 100%',progress:t}),artistMasks,refineCamera);
   const transfers=[];for(const c of result.comparison||[])transfers.push(c.before.buffer,c.after.buffer);self.postMessage({result},transfers);return;
  }self.postMessage({stage:'Loading local GNM physique solver…'});
  const [raw,extra]=await Promise.all([verifiedModel(),verifiedPhysique()]);
  const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra));
  const result=fitCalibrated(s,target,pose,identity,pose==='standing'?8:6,(i,n)=>self.postMessage({stage:((extraAngles.length||refineCamera||regions.length)?(i<n/2?'Front/side starting fit · ':(refineCamera?'Refining camera angles + physique · ':regions.length?'Refining anatomical limb + torso spans · ':'Refining all reference views · ')):pose==='standing'?'Calibrating standing stance + physique · ':'Fitting genuine body morphs · ')+(i+1)+' / '+n,progress:i/n}),extraAngles,refineCamera,regions);
  // Optional diagnostics never determine fit acceptance or alter the fitted identity.
  const transfers=[];
  if(frames.length===2+extraAngles.length)try{
   const st=newState(s),evaluate=(id,stance)=>{st.identity.set(id);if(pose==='standing')standingReferencePose(s,st.rotations,stance);else applyPreset(s,st.rotations,pose);return Float32Array.from(s.evaluate(st.identity,st.expression,st.rotations,st.translation))};
   const before=evaluate(identity,STANCE_INITIAL),after=evaluate(result.identity,result.referenceStance),angles=[0,90,...extraAngles],fitted=result.cameraAngles??angles;
   result.comparison=frames.map((f,i)=>buildComparison(before,after,s.visibleTriangles,f,angles[i],fitted[i]));
   for(const c of result.comparison)transfers.push(c.before.buffer,c.after.buffer);
  }catch(err){result.comparisonError=err.message}
  self.postMessage({result},transfers);
 }catch(e){self.postMessage({error:e.message||String(e)})}
};
