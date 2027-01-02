// BL2: Native Blender/Nomad Link fibre mesh + compact curve data.
// Use exact existing rendered-fibre bake; no independent strand generator.
import {bakeFibres,fibreBakePlan} from './fibre-bake.js?v=H53.2';
export const BLENDER_FIBRE_BUDGET=360000;
export function blenderFibrePlan(guides,options,opts={}){
 return fibreBakePlan(guides.filter(g=>!(opts.hidden??[]).includes(g.group)),options,{...opts,budget:Math.min(opts.budget??BLENDER_FIBRE_BUDGET,BLENDER_FIBRE_BUDGET),compact:true});
}
export function buildBlenderFibreMesh(guides,options,opts={}){
 const m=bakeFibres(guides,options,{...opts,budget:Math.min(opts.budget??BLENDER_FIBRE_BUDGET,BLENDER_FIBRE_BUDGET),compact:true});
 const {segments,count,faces}=m.plan,rings=segments+1,perTube=rings*5+8,sideFaces=segments*4,perFace=sideFaces+2;
 // Reuse one seam-split UV strip for every strand, with separate radial caps.
 // Root V=0 and tip V=1 in our internal UV convention. UVs are non-atlased.
 const uvs=new Float32Array(perTube*2),uvIndices=new Int32Array(faces*4);
 for(let i=0;i<rings;i++)for(let j=0;j<=4;j++){const at=(i*5+j)*2;uvs[at]=j/4;uvs[at+1]=i/segments;}
 for(let cap=0;cap<2;cap++)for(let j=0;j<4;j++){const at=(rings*5+cap*4+j)*2,a=2*Math.PI*j/4;uvs[at]=.5+.5*Math.cos(a);uvs[at+1]=.5+.5*Math.sin(a);}
 for(let tube=0;tube<count;tube++){
  const base=tube*perFace*4;
  for(let i=0;i<segments;i++)for(let j=0;j<4;j++){const a=i*5+j;uvIndices.set([a,a+1,a+6,a+5],base+(i*4+j)*4);}
  const cap=rings*5,at=base+sideFaces*4;
  uvIndices.set([cap+3,cap+2,cap+1,cap,cap+4,cap+5,cap+6,cap+7],at);
 }
 return {...m,uvs,uvIndices,completeUV:true,blenderRoughness:opts.appearance?.roughness??.73,name:'HairLab Blender Fibres'};
}
export function buildBlenderCurveData(m){
 const {segments,count}=m.plan,rings=segments+1,perVert=rings*4,perFace=segments*4+2;
 if(m.positions.length!==count*perVert*3)throw Error('Invalid fibre mesh for curve export.');
 const curves=[];
 for(let i=0;i<count;i++){
  const path=[],rgba=m.colors?[]:null;
  for(let s=0;s<rings;s++){
   const start=(i*perVert+s*4)*3,x=[0,0,0];
   for(let j=0;j<4;j++)for(let k=0;k<3;k++)x[k]+=m.positions[start+j*3+k]*.25;
   // Ring centres and actual mean radius, including short-segment/tip cap.
   let r=0;for(let j=0;j<4;j++)r+=Math.hypot(...x.map((v,k)=>v-m.positions[start+j*3+k]))*.25;
   path.push(...x.map(Math.fround),Math.fround(r),Math.fround(s/segments));
   if(rgba)for(let k=0;k<4;k++)rgba.push(m.colors[(i*perVert+s*4)*4+k]);
  }
  curves.push({group:m.faceGroups[i*perFace],path,...(rgba?{rgba}: {})});
 }
 return {format:'PoseLab HairLab Blender Curves',version:1,units:'metres',up:'Y',handedness:'right',pathStride:5,pathFields:['x','y','z','radius','rootToTip'],colorEncoding:'linear RGBA8',groups:m.groups,groupRoughness:m.groupRoughness??m.groups.map(()=>m.blenderRoughness??.73),segments,curves};
}
export function encodeBlenderCurveData(m){
 const bytes=new TextEncoder().encode(JSON.stringify(buildBlenderCurveData(m)));
 if(bytes.length>32*1024*1024)throw Error('Blender curve data exceeds 32 MiB. Lower the density or path detail.');
 return bytes;
}
