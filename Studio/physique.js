// P4: all adjustments act on the existing GNM coefficient arrays. The
// measurement directions and starters are derived from actual GNM modes,
// never deformed substitute geometry. Values refer to neutral-bind spans.
import {vectorAt} from './pose.js';
import {applyLocalMeasurement,localMeasurement,installLocalShape,hasLocalShape,setLocalShape} from './local-shape.js?v=P51.0';
import {identityLimit,isStylised,STYLISED_SHAPE_LIMIT} from './shape-mode.js?v=P51.0';
export const PHYSIQUE_VERSION='gnm-p4-physique-v1',MAX_PRESETS=24;
export const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
export const measureValue=(m,identity)=>m.base+dot(m.gradient,identity)+localMeasurement(m,identity);
export const tongueOffset=(m,expression)=>dot(m.gradient,expression);
export function adjustCoefficients(values,direction,delta,limit=3){
 if(direction.length!==values.length||!Number.isFinite(delta)||!direction.every(Number.isFinite))throw Error('Invalid morph adjustment');
 let lo=-Infinity,hi=Infinity;
 for(let i=0;i<values.length;i++){
  const d=direction[i];if(Math.abs(d)<1e-12)continue;
  const a=(-limit-values[i])/d,b=(limit-values[i])/d;
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
 }
 if(lo>hi)return false;
 const change=Math.max(lo,Math.min(hi,delta));
 for(let i=0;i<values.length;i++)if(direction[i])values[i]=Math.max(-limit,Math.min(limit,values[i]+direction[i]*change));
 return Math.abs(change-delta)<1e-6;
}
export function setMeasurement(m,identity,target,measurements){
 if(!Number.isFinite(target))return false;
 if(isStylised(identity)&&measurements)return applyLocalMeasurement(m,identity,target,measureValue(m,identity));
 const current=measureValue(m,identity);
 return adjustCoefficients(identity,m.direction,(target-current)/m.base,identityLimit(identity));
}
export function setTongue(m,expression,target){return adjustCoefficients(expression,m.direction,target-tongueOffset(m,expression))}
export function validatePhysique(s,state){
 if(!state.identity.every(v=>Number.isFinite(v)&&Math.abs(v)<=identityLimit(state.identity)+.000001))return false;
 // Evaluate the exact same GNM joint-binding prefix. Reject only collapsed/
 // inverted/implausibly stretched skeletal segments, not visual preferences.
 s.evaluate(state.identity,state.expression,state.rotations,state.translation,true);
 for(let j=1;j<s.numControlJoints;j++){
  const p=s.jointParents[j];if(s.jointNames[j].endsWith('_eye'))continue;
  const rest=vectorAt(s.templateJoints,j).sub(vectorAt(s.templateJoints,p)),next=vectorAt(s.jBind,j).sub(vectorAt(s.jBind,p)),len=rest.length();
  if(s.fitOffsets)next.sub(vectorAt(s.fitOffsets,j)).add(vectorAt(s.fitOffsets,p));
  if(!next.toArray().every(Number.isFinite)||len>1e-5&&(next.dot(rest)/(len*len)<.18||next.length()/len>3))return false;
 }
 if(isStylised(state.identity)){
  if(hasLocalShape(state.identity))installLocalShape(s);
  // Wider values remain real GNM deformation; finite mesh integrity is
  // checked as well as bones. Self-intersections may still occur.
  const v=s.evaluate(state.identity,state.expression,state.rotations,state.translation);
  if(!v.every(Number.isFinite)||hasLocalShape(state.identity)&&!s.localShapeSafe)return false;
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<v.length;i++){const a=i%3;lo[a]=Math.min(lo[a],v[i]);hi[a]=Math.max(hi[a],v[i])}
  const extent=Math.max(...hi.map((v,a)=>v-lo[a]));if(extent<.35||extent>6)return false;
 }
 return true;
}
export function makePreset(name,identity,stylised=isStylised(identity),local=identity.localShape){
 if(typeof name!=='string')throw Error('Physique needs a name.');name=name.trim();
 if(!name||name.length>48||identity.length!==96||!Array.from(identity).every(v=>Number.isFinite(v)&&Math.abs(v)<=(stylised?STYLISED_SHAPE_LIMIT:3)+.000001))throw Error('Choose a name up to 48 characters and a valid physique.');
 const a=setLocalShape(Float32Array.from(identity),local);if(hasLocalShape(a)&&!stylised)throw Error("Local shape requires Stylised mode");return {name,identity:Array.from(identity),...(stylised?{stylised:true}:{}),...(hasLocalShape(a)?{localShape:Array.from(a.localShape)}:{})};
}
export function physiqueJSON(name,identity){return JSON.stringify({format:'PoseLab physique',version:hasLocalShape(identity)?3:isStylised(identity)?2:1,basis:PHYSIQUE_VERSION,...makePreset(name,identity)})}
export function parsePhysique(text){
 const p=JSON.parse(text);
 if(p.format!=='PoseLab physique'||![1,2,3].includes(p.version)||p.version>=2&&p.stylised!==true||p.version===1&&p.stylised!==undefined||p.version!==3&&p.localShape!==undefined||p.version===3&&!Array.isArray(p.localShape)||p.basis!==PHYSIQUE_VERSION||!Array.isArray(p.identity))throw Error('Unsupported physique file.');
 return makePreset(p.name,p.identity,p.stylised===true,p.localShape);
}
const storageKey='poselab.physiques.v1';
export function readPresetLibrary(storage){
 try{
  storage??=globalThis.localStorage;
  const data=JSON.parse(storage.getItem(storageKey)||'[]');
  if(!Array.isArray(data))return [];
  return data.slice(0,MAX_PRESETS).map(p=>makePreset(p.name,p.identity,p.stylised===true,p.localShape));
 }catch{return []}
}
export function savePresetLibrary(records,storage){
 storage??=globalThis.localStorage;
 if(records.length>MAX_PRESETS)throw Error('Library is full. Remove a preset or export it to Files.');
 const clean=records.map(p=>makePreset(p.name,p.identity,p.stylised===true,p.localShape));
 storage.setItem(storageKey,JSON.stringify(clean));
}

// Relative vertical separation of actual central upper/lower lip vertices
// from the official GNM vertex groups; use only lower-face modes.
export function buildMouthControl(s,support){
 const weights=new Map();
 for(const [name,sign] of [['upper_lip',1],['lower_lip',-1]]){
  const ids=support[name];if(!Array.isArray(ids)||ids.length<10||ids.some(i=>!Number.isInteger(i)||i<0||i>=s.numVertices))throw Error('Mouth support unavailable');
  for(const i of ids)weights.set(i,(weights.get(i)||0)+sign/ids.length);
 }
 const gradient=s.exSparse.map(b=>{let y=0;for(let k=0;k<b.count;k++){const w=weights.get(b.indices[k]);if(w)y+=w*b.deltas[k*3+1]}return y});
 const indices=s.raw.expressionLabels.flatMap((n,i)=>n.startsWith('lower_face_region_')?[i]:[]);
 const sum=indices.reduce((a,i)=>a+gradient[i]**2,0);
 if(sum<1e-9)throw Error('GNM mouth response unavailable');
 const direction=gradient.map((v,i)=>indices.includes(i)?v/sum:0),range=Math.min(.03,2.4/Math.max(...direction.map(Math.abs)));
 return {gradient,direction,range};
}
