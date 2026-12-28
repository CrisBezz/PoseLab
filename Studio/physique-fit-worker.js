import {verifiedModel,verifiedPhysique,extendModel} from './model.js';
import {fitCalibrated,standingReferencePose,STANCE_INITIAL} from './physique-fit.js?v=P53.0';
import {newState,applyPreset} from './pose.js';
import {refineLocalPhysique} from './local-physique-fit.js?v=P53.0';
import {setLocalShape} from './local-shape.js?v=P51.0';
import {buildComparison} from './physique-compare.js?v=P19.0';
import {fitArtistMorph,artistMorphSample} from './artist-fit.js?v=P31.0';
import {validateFitFocus,focusOverlap} from './physique-focus.js?v=P53.0';
import './vendor/gnm-body.js';
self.onmessage=async e=>{
 try{
  const {artist,artistSample,artistSampleOffset,artistMasks,target,pose,identity,extraAngles=[],refineCamera=false,regions=[],frames=[],localRefine=false,referenceMasks=[],focus:requestedFocus=null}=e.data;
  if(artist){
   if(artistSample){const samples=artistMorphSample(artist,undefined,artistSampleOffset?[12,79]:[0,90]);self.postMessage({samples},samples.map(v=>v.data.buffer));return}
   const result=fitArtistMorph(artist,target,extraAngles,frames,(t,phase)=>self.postMessage({stage:phase==='outline'?'Checking every reference pixel…':phase==='camera'?'Refining camera angles and authored blend · '+Math.round(t*100)+'%':'Searching authored artist blend · '+Math.round(t*100)+' / 100%',progress:t}),artistMasks,refineCamera);
   const transfers=[];for(const c of result.comparison||[])transfers.push(c.before.buffer,c.after.buffer);self.postMessage({result},transfers);return;
  }self.postMessage({stage:'Loading local GNM physique solver…'});
  const [raw,extra]=await Promise.all([verifiedModel(),verifiedPhysique()]);
  const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra));
  const focus=validateFitFocus(requestedFocus);
  let result=fitCalibrated(s,target,pose,identity,pose==='standing'?8:6,(i,n)=>self.postMessage({stage:((extraAngles.length||refineCamera||regions.length)?(i<n/2?'Front/side starting fit · ':(refineCamera?'Refining camera angles + physique · ':regions.length?'Refining anatomical limb + torso spans · ':'Refining all reference views · ')):pose==='standing'?'Calibrating standing stance + physique · ':'Fitting genuine body morphs · ')+(i+1)+' / '+n,progress:i/n}),extraAngles,refineCamera,regions,focus);
  if(localRefine){
   try{self.postMessage({stage:'Preparing guarded local sculpt refinement…'});result=refineLocalPhysique(s,target,pose,result,extraAngles,regions,frames,referenceMasks,(i,n)=>self.postMessage({stage:'Refining local body sculpt · '+(i+1)+' / '+n,progress:i/n}))}
   catch(err){result.localRefinement={applied:false,reason:'Local refinement unavailable; realistic fit retained. '+err.message,before:result.shapeRMSAfter,after:result.shapeRMSAfter}}
  }
  // Optional diagnostics never determine fit acceptance or alter the fitted identity.
  const transfers=[];
  if(frames.length===2+extraAngles.length)try{
   const st=newState(s),evaluate=(id,stance,local=null)=>{st.identity.set(id);setLocalShape(st.identity,local);if(pose==='standing')standingReferencePose(s,st.rotations,stance);else applyPreset(s,st.rotations,pose);return Float32Array.from(s.evaluate(st.identity,st.expression,st.rotations,st.translation))};
   const before=evaluate(identity,STANCE_INITIAL),after=evaluate(result.identity,result.referenceStance,result.localShape),angles=[0,90,...extraAngles],fitted=result.cameraAngles??angles;
   result.comparison=frames.map((f,i)=>buildComparison(before,after,s.visibleTriangles,f,angles[i],fitted[i]));
   if(focus&&referenceMasks.length===frames.length){
    const metrics=frames.map((f,i)=>{const c=result.comparison[i],ref={...f,mask:referenceMasks[i]};return [focusOverlap(c,ref,c.before,focus),focusOverlap(c,ref,c.after,focus)]});
    result.focusOverlapBefore=metrics.map(x=>x[0]);result.focusOverlapAfter=metrics.map(x=>x[1]);
   }
   for(const c of result.comparison)transfers.push(c.before.buffer,c.after.buffer);
  }catch(err){result.comparisonError=err.message}
  self.postMessage({result},transfers);
 }catch(e){self.postMessage({error:e.message||String(e)})}
};
