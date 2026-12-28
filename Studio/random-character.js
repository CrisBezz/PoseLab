// Generate a complete new canonical GNM character, not a new rig or pose.
// Start from the existing authentic editable physique/expression library,
// then perturb every actual coefficient within conservative regional ranges.
import {measureValue,validatePhysique} from './physique.js?v=P48.0';
import {expressionPresets} from './expression-presets.js?v=P43.0';
const expressionCache=new WeakMap(),rangeCache=new WeakMap();
const clamp=(v,max)=>Math.max(-max,Math.min(max,v));
function group(i,kinds){
 if(i<8)return 'skeletal';if(i<16)return 'proportion';if(i<24)return 'body';if(i<34)return 'face';if(i<42)return 'hand';return kinds[i-42];
}
const NOISE={skeletal:.38,proportion:.48,body:.58,face:.78,hand:.52};
const bounds={skeletal:1.75,proportion:2.4,body:2.65,face:2.2,hand:1.5};
function limits(s){let rows=rangeCache.get(s);if(!rows){const p=s.raw.physique;rows=p.measurements.map(m=>{
 const span=p.presets.map(q=>measureValue(m,q.identity));
 return [m,.9*Math.min(m.min,...span),1.1*Math.max(m.max,...span)];
 });rangeCache.set(s,rows)}return rows}
// `rng` is injectable for repeatable stress tests; the real UI uses Math.random.
export function randomCharacterValues(s,state,zones,rng=Math.random){
 const p=s.raw.physique,count=s.numIdentity,n=s.numExpression;
 if(count!==96||n!==43||p?.presets?.length<2||!zones?.length)throw Error('Randomise character is available for the standard GNM character only.');
 const draw=(lo,hi)=>lo+(hi-lo)*rng(),pick=rows=>Math.min(rows.length-1,Math.floor(rng()*rows.length));
 let expressions=expressionCache.get(s);if(!expressions){expressions=expressionPresets(zones,n).filter(v=>v.key!=='neutral');expressionCache.set(s,expressions)}
 // Select two distinct starters; the resultant body has recognizable shared
 // proportions, but all 96 joint/surface modes also get their own random value.
 const choosePair=rows=>{const i=pick(rows),j=(i+1+pick(rows.slice(1)))%rows.length;return [rows[i],rows[j]]};
 try{
  for(let attempt=0;attempt<18;attempt++){
   const [a,b]=choosePair(p.presets),[e,f]=choosePair(expressions),blend=draw(.12,.38),gain=draw(.85,1.15),strength=draw(.78,1.18),faceStrength=draw(.38,.88),faceBlend=draw(.06,.20);
   const identity=new Float32Array(count),expression=new Float32Array(n);
   for(let i=0;i<count;i++){
    const kind=group(i,p.identityKinds),v=gain*((1-blend)*a.identity[i]+blend*b.identity[i])+strength*NOISE[kind]*draw(-1,1);
    identity[i]=clamp(v,bounds[kind]);
   }
   for(let i=0;i<n;i++){
    // The preset expression remains coherent. In particular, small tongue
    // adjustments do not turn a neutral or closed mouth into an extreme pose.
    const noise=s.raw.expressionLabels[i]?.startsWith('tongue') ? .06 : .14;
    expression[i]=clamp(faceStrength*((1-faceBlend)*e.values[i]+faceBlend*f.values[i])+draw(-noise,noise),2.4);
   }
   if(!limits(s).every(([m,lo,hi])=>{const v=measureValue(m,identity);return v>=lo&&v<=hi}))continue;
   // Existing real GNM rest-joint guard, without changing the live state's
   // identity, expression, rotations, translation, or history.
   if(validatePhysique(s,{...state,identity,expression}))return {identity,expression};
  }
  throw Error('Could not find a safe random character. Tap again; your current character is unchanged.');
 }finally{s.evaluate(state.identity,state.expression,state.rotations,state.translation,true)}
}
