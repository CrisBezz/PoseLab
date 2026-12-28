// Calibrated fit in the convex range of two or three authored GNM sculpts.
// Existing one-slider exhaustive search is retained; two sliders use a
// bounded coarse-to-fine simplex search and conservative full pixel refinement.
import {mixArtistPositions} from './artist-morph.js?v=P60.0';
import {features,ROWS,yawSilhouette,bodyHeight} from './physique-fit.js?v=P60.0';
import {buildComparison,fullSilhouetteIoU} from './physique-compare.js?v=P60.0';
const rms=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/a.length);
export function fitArtistMorph({base,target:sculpt,third=null,triangles,initialStrength,initialThirdStrength=0},reference,extraAngles=[],frames=[],progress=()=>{},masks=[],refineCamera=false){
 const n=2+extraAngles.length;if(!Array.isArray(reference)||reference.length!==n*ROWS.length*3+1||reference.some(x=>!Number.isFinite(x))||n<2||n>4||!extraAngles.every(x=>Number.isFinite(x)&&x>=-180&&x<=180)||!Number.isFinite(initialStrength)||initialStrength<0||initialStrength>1)throw Error('Invalid calibrated artist references.');
 if(!triangles||triangles.length%3||triangles.some(x=>x<0||x>=37105))throw Error('Invalid original artist topology.');
 const mix=(a,b=0)=>mixArtistPositions(base,sculpt,third,a,b),goal=reference.slice(0,-1),width=ROWS.length*3,initial=mix(initialStrength,initialThirdStrength),nominal=[0,90,...extraAngles],project=(v,angles)=>[...angles.flatMap(angle=>yawSilhouette(v,triangles,angle)),bodyHeight(v)*.7],initialFeatures=project(initial,nominal),before=rms(initialFeatures.slice(0,-1),goal);
 function search(angles,phase){
  let best=null;const trials=[],seen=new Set();
  function evaluate(a,b){
   if(a<0||b<0||a+b>100||seen.has(a+','+b))return;seen.add(a+','+b);
   const v=mix(a/100,b/100),f=project(v,angles),err=rms(f.slice(0,-1),goal),trial={strength:a/100,thirdStrength:b/100,error:err,features:f};trials.push(trial);if(!best||err<best.error)best=trial;
  }
  if(!third){for(let pct=0;pct<=100;pct++){evaluate(pct,0);if(pct%5===0)progress(pct/100,phase)}}
  else{for(let a=0;a<=100;a+=10){for(let b=0;b<=100-a;b+=10)evaluate(a,b);progress(a/100*.35,phase)}
   const around=(r,step)=>{const a0=Math.round(best.strength*100),b0=Math.round(best.thirdStrength*100);for(let a=a0-r;a<=a0+r;a+=step)for(let b=b0-r;b<=b0+r;b+=step)evaluate(a,b)};
   around(10,2);progress(.8,phase);around(2,1);progress(1,phase);
  }return {best,trials};
 }
 let angles=nominal.slice(),{best,trials}=search(angles,'rows'),evaluations=trials.length;const fixed={best,trials,angles:angles.slice()};
 // Camera is a nuisance parameter only. Explore per-view orthographic yaw
 // inside ±15 degrees and re-fit authored weights; do not infer perspective.
 if(refineCamera){
  for(let round=0;round<2;round++){
   const v=mix(best.strength,best.thirdStrength);
   const refined=angles.map((current,i)=>{const wanted=goal.slice(i*width,(i+1)*width);let bestAngle=current,bestLoss=Infinity;
    const test=a=>{if(Math.abs(a-nominal[i])>15)return;const e=rms(yawSilhouette(v,triangles,a),wanted),loss=e*e+1e-6*((a-nominal[i])/15)**2;if(loss<bestLoss){bestAngle=a;bestLoss=loss}};
    test(current);for(let o=-15;o<=15;o+=3)test(nominal[i]+o);const coarse=bestAngle;for(let o=-2;o<=2;o++)test(coarse+o);return bestAngle});
   if(refined.every((a,i)=>a===angles[i]))break;
   const proposed=search(refined,'camera');evaluations+=proposed.trials.length;
   if(proposed.best.error>=best.error-.00005||nominal.some((_,i)=>rms(proposed.best.features.slice(i*width,(i+1)*width),goal.slice(i*width,(i+1)*width))>rms(best.features.slice(i*width,(i+1)*width),goal.slice(i*width,(i+1)*width))+.001))break;
   angles=refined;best=proposed.best;trials=proposed.trials;
  }
 }
 // Retain fixed-angle fit if camera nuisance estimates lose actual mask
 // overlap. This also prevents a worse view being hidden by mean RMS.
 if(refineCamera&&frames.length===n&&masks.length===n&&!angles.every((a,i)=>a===nominal[i])){
  const overlap=(candidate,dirs)=>frames.map((f,i)=>fullSilhouetteIoU(mix(candidate.strength,candidate.thirdStrength),triangles,f,masks[i],dirs[i]));
  const beforeCoverage=overlap(fixed.best,fixed.angles),afterCoverage=overlap(best,angles);
  if(afterCoverage.some((v,i)=>v<beforeCoverage[i]-.01)||afterCoverage.reduce((s,x,i)=>s+x-beforeCoverage[i],0)<-.003*n){best=fixed.best;trials=fixed.trials;angles=fixed.angles}
 }
 const sampledStrength=best.strength,sampledThirdStrength=best.thirdStrength;let fullOverlapBefore=null,fullOverlapAfter=null;
 if(frames.length===n&&masks.length===n){
  progress(1,'outline');const overlaps=(v,views)=>frames.map((f,i)=>fullSilhouetteIoU(v,triangles,f,masks[i],views[i])),mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
  fullOverlapBefore=overlaps(initial,nominal);const sampled=best,sampledOverlap=overlaps(mix(best.strength,best.thirdStrength),angles);fullOverlapAfter=sampledOverlap;
  const candidates=trials.filter(c=>c!==sampled&&Math.abs(c.strength-sampled.strength)<=.0500001&&Math.abs(c.thirdStrength-sampled.thirdStrength)<=.0500001&&c.error<=sampled.error+.001);
  if(third)candidates.sort((a,b)=>a.error-b.error);
  for(const candidate of (third?candidates.slice(0,25):candidates)){
   const coverage=overlaps(mix(candidate.strength,candidate.thirdStrength),angles);if(coverage.some((x,i)=>x<sampledOverlap[i]-.003)||mean(coverage)<=mean(fullOverlapAfter)+.0002)continue;best=candidate;fullOverlapAfter=coverage;
  }
 }
 const viewRMSAfter=Array.from({length:n},(_,i)=>rms(best.features.slice(i*width,(i+1)*width),goal.slice(i*width,(i+1)*width)));
 const result={artistStrength:best.strength,artistThirdStrength:best.thirdStrength,shapeRMSBefore:before,shapeRMSAfter:best.error,initialFeatures,fitFeatures:best.features,heightError:0,viewRMSAfter,sampledStrength,sampledThirdStrength,fullOverlapBefore,fullOverlapAfter,evaluations,cameraAngles:refineCamera?angles:null};
 if(frames.length===n)try{const fitted=mix(best.strength,best.thirdStrength);result.comparison=frames.map((f,i)=>buildComparison(initial,fitted,triangles,f,nominal[i],angles[i]))}catch(e){result.comparisonError=e.message}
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
