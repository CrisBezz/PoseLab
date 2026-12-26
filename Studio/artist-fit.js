// Bounded one-dimensional fit of an explicitly authored indexed morph pair.
// Reuse the same calibrated GNM silhouette sampling/projection. No new skin
// solver, no free vertex warp, no inferred posture or arbitrary identity.
import {blendArtistPositions} from './artist-morph.js?v=P24.0';
import {features,ROWS} from './physique-fit.js?v=P18.0';
import {buildComparison,fullSilhouetteIoU} from './physique-compare.js?v=P26.0';
const rms=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/a.length);
export function fitArtistMorph({base,target:sculpt,triangles,initialStrength},reference,extraAngles=[],frames=[],progress=()=>{},masks=[]){
 const n=2+extraAngles.length;if(!Array.isArray(reference)||reference.length!==n*ROWS.length*3+1||reference.some(x=>!Number.isFinite(x))||n<2||n>4||!extraAngles.every(x=>Number.isFinite(x)&&x>=-180&&x<=180)||!Number.isFinite(initialStrength)||initialStrength<0||initialStrength>1)throw Error('Invalid calibrated artist references.');
 if(!triangles||triangles.length%3||triangles.some(x=>x<0||x>=37105))throw Error('Invalid original artist topology.');
 const goal=reference.slice(0,-1),width=ROWS.length*3,initial=blendArtistPositions(base,sculpt,initialStrength),initialFeatures=features(initial,triangles,extraAngles),before=rms(initialFeatures.slice(0,-1),goal);
 let best=null;const trials=[];
 // Exhaustively search the exact integer slider domain. No extrapolation.
 for(let pct=0;pct<=100;pct++){const v=blendArtistPositions(base,sculpt,pct/100),f=features(v,triangles,extraAngles),err=rms(f.slice(0,-1),goal);const trial={strength:pct/100,error:err,features:f};trials.push(trial);if(!best||err<best.error)best=trial;if(pct%5===0)progress(pct/100,'rows')}
 const angles=[0,90,...extraAngles],sampledStrength=best.strength;let fullOverlapBefore=null,fullOverlapAfter=null;
 if(frames.length===n&&masks.length===n){
  progress(1,'outline');
  const overlaps=v=>frames.map((f,i)=>fullSilhouetteIoU(v,triangles,f,masks[i],angles[i])),mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
  fullOverlapBefore=overlaps(initial);const sampled=best,sampledOverlap=overlaps(blendArtistPositions(base,sculpt,best.strength));fullOverlapAfter=sampledOverlap;
  // Refine within five percentage points, never allowing a substantial
  // sampled-contour or individual-view regression. Require a real IoU gain.
  for(const candidate of trials){
   if(Math.abs(candidate.strength-sampled.strength)>.0500001||candidate===sampled||candidate.error>sampled.error+.001)continue;
   const coverage=overlaps(blendArtistPositions(base,sculpt,candidate.strength));
   if(coverage.some((x,i)=>x<sampledOverlap[i]-.003)||mean(coverage)<=mean(fullOverlapAfter)+.0002)continue;
   best=candidate;fullOverlapAfter=coverage;
  }
 }
 const viewRMSAfter=Array.from({length:n},(_,i)=>rms(best.features.slice(i*width,(i+1)*width),goal.slice(i*width,(i+1)*width)));
 const result={artistStrength:best.strength,shapeRMSBefore:before,shapeRMSAfter:best.error,initialFeatures,fitFeatures:best.features,heightError:0,viewRMSAfter,sampledStrength,fullOverlapBefore,fullOverlapAfter};
 if(frames.length===n)try{const fitted=blendArtistPositions(base,sculpt,best.strength),angles=[0,90,...extraAngles];result.comparison=frames.map((f,i)=>buildComparison(initial,fitted,triangles,f,angles[i],angles[i]))}catch(e){result.comparisonError=e.message}
 return result;
}
export function artistMorphSample({base,target,triangles},strength=.62,angles=[0,90]){
 const v=blendArtistPositions(base,target,strength);
 return angles.map(angle=>{
  const frame={w:512,h:512,x0:80,x1:431,y0:36,y1:475,height:440,flip:false},c=buildComparison(v,v,triangles,frame,angle,angle);
  if(c.w>768||c.h>768)throw Error('Sample overflows safe reference size; use your own complete views.');
  const data=new Uint8ClampedArray(c.w*c.h*4);for(let i=0;i<c.after.length;i++)if(c.after[i])data.set([180,185,194,255],i*4);
  return {width:c.w,height:c.h,data};
 });
}
