import * as T from './vendor/three.module.js';
import {fitPhotoPose} from './photo-pose.js';
import {newState,vectorAt} from './pose.js';
import {TriangleNearest,bounds} from './own-rig.js';
import {detectPhoto} from './photo-detector.js?v=P9.1';
import {photoLandmarks} from './photo-pose.js';
const V=(...v)=>new T.Vector3(...v);
const core=[11,12,13,14,15,16,23,24,25,26,27,28];
const conf=p=>p?.confidence||0;
export function triangulateViews(views,height){
 const points=[];
 for(let j=0;j<33;j++){
  const obs=[];
  for(const v of views){
   const p=v.points?.[j];if(conf(p)<.65)continue;
   const a=v.deg*Math.PI/180,r=[Math.cos(a),-Math.sin(a)],c=v.center;
   obs.push({r,x:(p.image.x-.5)*2*v.half+r[0]*c[0]+r[1]*c[2],y:c[1]+(.5-p.image.y)*2*v.half,w:p.confidence});
  }
  const solve=os=>{
   let aa=0,ab=0,bb=0,ax=0,bx=0,sy=0,w=0;
   for(const o of os){let [a,b]=o.r;aa+=o.w*a*a;ab+=o.w*a*b;bb+=o.w*b*b;ax+=o.w*a*o.x;bx+=o.w*b*o.x;sy+=o.w*o.y;w+=o.w}
   const det=aa*bb-ab*ab;if(!w||det/(w*w)<.025)return null;
   return V((bb*ax-ab*bx)/det,sy/w,(aa*bx-ab*ax)/det);
  };
  let best=null;
  const residual=(p,o)=>Math.hypot(p.x*o.r[0]+p.z*o.r[1]-o.x,p.y-o.y);
  for(let a=0;a<obs.length;a++)for(let b=a+1;b<obs.length;b++){
   const guess=solve([obs[a],obs[b]]);if(!guess)continue;
   const keep=obs.filter(o=>residual(guess,o)<height*.065);
   const pred=solve(keep);if(!pred)continue;
   const w=keep.reduce((x,o)=>x+o.w,0),error=keep.reduce((x,o)=>x+residual(pred,o)*o.w,0)/w;
   const score=w-error/height*4;
   if(!best||score>best.score)best={pred,keep,score,error};
  }
  const p=best?.pred||V(),reliable=!!best&&best.keep.length>=2&&best.error<height*.045;
  points.push({world:{x:p.x,y:-p.y,z:-p.z},confidence:reliable?Math.min(...best.keep.map(o=>o.w)):0,edited:false});
 }
 return {points,aspect:1,scale:1,core:core.filter(i=>points[i].confidence>=.65).length};
}
const clone=(s,source)=>{let state=newState(s);for(const k of Object.keys(state))state[k].set(source[k]);return state};
export function proposeRenderedPose(s,source,views,target){
 const height=bounds(target).size[1];if(height<1e-6)throw Error('No usable character height.');
 const data=triangulateViews(views,height);
 if(data.core<10||![11,12,23,24].every(i=>data.points[i].confidence>=.65))throw Error('Not enough matching body joints in multiple views. No change made.');
 const evalState=state=>s.evaluate(state.identity,state.expression,state.rotations,state.translation);
 const sample=[],step=Math.max(1,Math.floor(target.length/3/1800));
 for(let i=0;i<target.length/3;i+=step)sample.push(V().fromArray(target,i*3));
 const score=(bvh,delta=V(0,0,0))=>{let sum=0,near=0;for(const p of sample){const {distance:d}=bvh.query(p.x-delta.x,p.y-delta.y,p.z-delta.z);sum+=d;near+=d<height*.05?1:0}return {mean:sum/sample.length,coverage:near/sample.length}};
 try{
  evalState(source);const initial=score(new TriangleNearest(s.vOut,s.visibleTriangles));
  const neutral=clone(s,source);neutral.rotations.fill(0);neutral.translation.fill(0);
  const result=fitPhotoPose(s,neutral,data,{threshold:.65,ground:false,fastFK:true});
  const candidate=result.state;evalState(candidate);
  const mp=i=>V(data.points[i].world.x,-data.points[i].world.y,-data.points[i].world.z);
  const aim=mp(23).add(mp(24)).multiplyScalar(.5),hips=vectorAt(s.worldT,s.jointMap.left_leg).add(vectorAt(s.worldT,s.jointMap.right_leg)).multiplyScalar(.5);
  const bvh=new TriangleNearest(s.vOut,s.visibleTriangles);
  // Fit only global shift via tightly bounded coordinate search on the actual surface.
  let delta=aim.sub(hips);if(delta.length()>height*.45)throw Error('Detected pose is too far from the aligned mesh.');
  let quality=score(bvh,delta);
  for(const step of [height*.035,height*.0175,height*.00875])for(let a=0;a<3;a++)for(const sign of [-1,1]){
   const d=delta.clone();d.setComponent(a,d.getComponent(a)+sign*step);if(d.length()>height*.45)continue;
   const q=score(bvh,d);if(q.mean<quality.mean){quality=q;delta=d}
  }
  delta.toArray(candidate.translation);evalState(candidate);
  return {state:candidate,initial,quality,core:data.core,skipped:result.skipped,changed:result.changed};
 }finally{evalState(source)}
}

export function fitRenderedPose(s,source,views,target){
 const result=proposeRenderedPose(s,source,views,target),{initial,quality}=result,height=bounds(target).size[1];
 // A detection is merely a proposal. Reject high-confidence false positives
 // if the sampled real surface does not actually agree with the fitted guide.
 if(quality.coverage<.60||quality.coverage<initial.coverage-.03||quality.mean>initial.mean*.90||initial.mean-quality.mean<height*.003)throw Error('Estimated pose did not improve the guide fit enough. Existing fit kept.');
 return result;
}

// Render only the imported source, at known orthographic cameras. Reuse the
// live WebGL context, a fixed 512px target and one CPU canvas; no second
// renderer, mesh copy, grid, original textures, or upload.
export async function detectMeshViews(renderer,geometry,{current=()=>true,progress=()=>{}}={}){
 const scene=new T.Scene();scene.background=new T.Color(0xdce1e8);
 scene.add(new T.HemisphereLight(0xffffff,0x777777,2));
 const light=new T.DirectionalLight(0xffffff,2);light.position.set(2,4,5);scene.add(light);
 const mat=new T.MeshStandardMaterial({color:0xa18b7f,roughness:.9,side:T.DoubleSide});
 scene.add(new T.Mesh(geometry,mat));
 const box=new T.Box3().setFromBufferAttribute(geometry.attributes.position),center=box.getCenter(V()),size=box.getSize(V());
 const half=Math.max(size.length()*.52,size.y*.63);
 if(!Number.isFinite(half)||half<1e-6)throw Error('Mesh has no usable size.');
 const distance=Math.max(4,half*4),cam=new T.OrthographicCamera(-half,half,half,-half,.001,distance+half*4);
 const width=512,target=new T.WebGLRenderTarget(width,width,{depthBuffer:true});
 target.texture.colorSpace=T.SRGBColorSpace;
 const pixels=new Uint8Array(width*width*4),canvas=document.createElement('canvas');canvas.width=canvas.height=width;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,width),views=[];
 try{
  for(const [i,deg] of [0,-45,45,-70,70].entries()){
   if(!current())return null;
   progress(i+1,5);await new Promise(r=>setTimeout(r,30));if(!current())return null;
   const a=deg*Math.PI/180;cam.position.copy(center).add(V(Math.sin(a)*distance,0,Math.cos(a)*distance));cam.lookAt(center);cam.updateMatrixWorld();
   const last=renderer.getRenderTarget(),tone=renderer.toneMapping;
   try{renderer.toneMapping=T.NoToneMapping;renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,cam);renderer.readRenderTargetPixels(target,0,0,width,width,pixels)}
   finally{renderer.setRenderTarget(last);renderer.toneMapping=tone}
   for(let y=0;y<width;y++)image.data.set(pixels.subarray(y*width*4,(y+1)*width*4),(width-1-y)*width*4);
   ctx.putImageData(image,0,0);
   const result=await detectPhoto(canvas);if(!current())return null;
   try{const data=photoLandmarks(result,1);views.push({deg,points:data.points,half,center:center.toArray()})}catch(e){/* View lacks a complete detected person; other views can still help. */}
  }
  if(views.length<2)throw Error('Unable to detect the character in multiple views. Try manual fitting or correct source orientation.');
  return views;
 }finally{target.dispose();mat.dispose()}
}
