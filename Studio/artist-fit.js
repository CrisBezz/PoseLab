// Calibrated fit in the convex range of two or three authored GNM sculpts.
// Existing one-slider exhaustive search is retained; two sliders use a
// bounded coarse-to-fine simplex search and conservative full pixel refinement.
import {mixArtistPositions} from './artist-morph.js?v=P27.0';
import {features,ROWS} from './physique-fit.js?v=P18.0';
import {buildComparison,fullSilhouetteIoU} from './physique-compare.js?v=P26.0';
const rms=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/a.length);
export function fitArtistMorph({base,target:sculpt,third=null,triangles,initialStrength,initialThirdStrength=0},reference,extraAngles=[],frames=[],progress=()=>{},masks=[]){
 const n=2+extraAngles.length;if(!Array.isArray(reference)||reference.length!==n*ROWS.length*3+1||reference.some(x=>!Number.isFinite(x))||n<2||n>4||!extraAngles.every(x=>Number.isFinite(x)&&x>=-180&&x<=180)||!Number.isFinite(initialStrength)||initialStrength<0||initialStrength>1)throw Error('Invalid calibrated artist references.');
 if(!triangles||triangles.length%3||triangles.some(x=>x<0||x>=37105))throw Error('Invalid original artist topology.');
 const mix=(a,b=0)=>mixArtistPositions(base,sculpt,third,a,b),goal=reference.slice(0,-1),width=ROWS.length*3,initial=mix(initialStrength,initialThirdStrength),initialFeatures=features(initial,triangles,extraAngles),before=rms(initialFeatures.slice(0,-1),goal);
 let best=null;const trials=[],seen=new Set();
 function evaluate(a,b){
  if(a<0||b<0||a+b>100||seen.has(a+','+b))return;seen.add(a+','+b);
  const v=mix(a/100,b/100),f=features(v,triangles,extraAngles),err=rms(f.slice(0,-1),goal),trial={strength:a/100,thirdStrength:b/100,error:err,features:f};trials.push(trial);if(!best||err<best.error)best=trial;
 }
 if(!third){
  for(let pct=0;pct<=100;pct++){evaluate(pct,0);if(pct%5===0)progress(pct/100,'rows')}
 }else{
  // Coarse 10-point triangular grid, local 2-point grid, then 1-point
  // refinement. Maximum 212 unique evaluations; no unbounded optimizer.
  for(let a=0;a<=100;a+=10){for(let b=0;b<=100-a;b+=10)evaluate(a,b);progress(a/100*.35,'rows')}
  const around=(radius,step)=>{const a0=Math.round(best.strength*100),b0=Math.round(best.thirdStrength*100);for(let a=a0-radius;a<=a0+radius;a+=step)for(let b=b0-radius;b<=b0+radius;b+=step)evaluate(a,b)};
  around(10,2);progress(.8,'rows');around(2,1);progress(1,'rows');
 }
 const angles=[0,90,...extraAngles],sampledStrength=best.strength,sampledThirdStrength=best.thirdStrength;let fullOverlapBefore=null,fullOverlapAfter=null;
 if(frames.length===n&&masks.length===n){
  progress(1,'outline');const overlaps=v=>frames.map((f,i)=>fullSilhouetteIoU(v,triangles,f,masks[i],angles[i])),mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
  fullOverlapBefore=overlaps(initial);const sampled=best,sampledOverlap=overlaps(mix(best.strength,best.thirdStrength));fullOverlapAfter=sampledOverlap;
  const candidates=trials.filter(c=>c!==sampled&&Math.abs(c.strength-sampled.strength)<=.0500001&&Math.abs(c.thirdStrength-sampled.thirdStrength)<=.0500001&&c.error<=sampled.error+.001);
  if(third)candidates.sort((a,b)=>a.error-b.error);
  for(const candidate of (third?candidates.slice(0,25):candidates)){
   const coverage=overlaps(mix(candidate.strength,candidate.thirdStrength));if(coverage.some((x,i)=>x<sampledOverlap[i]-.003)||mean(coverage)<=mean(fullOverlapAfter)+.0002)continue;best=candidate;fullOverlapAfter=coverage;
  }
 }
 const viewRMSAfter=Array.from({length:n},(_,i)=>rms(best.features.slice(i*width,(i+1)*width),goal.slice(i*width,(i+1)*width)));
 const result={artistStrength:best.strength,artistThirdStrength:best.thirdStrength,shapeRMSBefore:before,shapeRMSAfter:best.error,initialFeatures,fitFeatures:best.features,heightError:0,viewRMSAfter,sampledStrength,sampledThirdStrength,fullOverlapBefore,fullOverlapAfter,evaluations:trials.length};
 if(frames.length===n)try{const fitted=mix(best.strength,best.thirdStrength);result.comparison=frames.map((f,i)=>buildComparison(initial,fitted,triangles,f,angles[i],angles[i]))}catch(e){result.comparisonError=e.message}
 return result;
}
export function artistMorphSample({base,target,third=null,triangles},strength=third ? .35 : .62,angles=[0,90],thirdStrength=third ? .25 : 0){
 const v=mixArtistPositions(base,target,third,strength,thirdStrength);
 return angles.map(angle=>{
  const frame={w:512,h:512,x0:80,x1:431,y0:36,y1:475,height:440,flip:false},c=buildComparison(v,v,triangles,frame,angle,angle);
  if(c.w>768||c.h>768)throw Error('Sample overflows safe reference size; use your own complete views.');
  const data=new Uint8ClampedArray(c.w*c.h*4);for(let i=0;i<c.after.length;i++)if(c.after[i])data.set([180,185,194,255],i*4);
  return {width:c.w,height:c.h,data};
 });
}
