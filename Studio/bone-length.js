import {isStylised,coefficientBounds} from './shape-mode.js?v=P51.0';
// Real neutral-bind skeletal measurements computed from the same GNM joint
// identity basis as the pose solver. Only the selected existing coefficient
// is adjusted; no joint dragging, guessed scale or separate skeleton state.
function terms(s,control){
 const z=control.zone,name=z.label;
 if(name==='Shoulder Width'||name==='Hip Width (skeletal)'){
  const child=name==='Shoulder Width'?'arm':'leg';
  return [{j:s.jointMap['left_'+child],p:s.jointMap['right_'+child],w:1}];
 }
 // Sum segments belonging to each anatomical chain, then average bilateral
 // limbs/fingers. Centre-spine controls use the full affected chain.
 const chains=new Map();
 for(const {j,p} of control.bones){
  const n=s.jointNames[j],finger=n.match(/^(left|right)_hand_(thumb|index|middle|ring|pinky)_\d+$/);
  const key=finger?finger[1]+'_'+finger[2]:/^(left|right)_/.test(n)?n.split('_')[0]:'center';
  if(!chains.has(key))chains.set(key,[]);chains.get(key).push({j,p});
 }
 return [...chains.values()].flatMap(chain=>chain.map(({j,p})=>({j,p,w:1/chains.size})));
}
function joints(s,identity){
 const out=Float64Array.from(s.templateJoints),stride=out.length;
 for(let k=0;k<identity.length;k++){const c=identity[k];if(c)for(let i=0;i<stride;i++)out[i]+=c*s.idJointBasis[k*stride+i]}
 return out;
}
export function boneLengthCm(s,control,identity){
 const p=joints(s,identity);return 100*terms(s,control).reduce((sum,t)=>sum+t.w*Math.hypot(...[0,1,2].map(a=>p[t.j*3+a]-p[t.p*3+a])),0);
}
export function boneLengthKind(control){
 const n=control.zone.label;
 if(n==='Shoulder Width'||n==='Hip Width (skeletal)')return 'Joint-to-joint span';
 if(n==='Palm length'||n==='Finger length')return 'Mean of the eight finger chains';
 if(n.startsWith('Spine')||n.includes('torso'))return 'Combined mapped spine length';
 if(n==='Neck Length'||n==='Neck base length')return 'Mapped bone length';
 return 'Mean left/right mapped chain length';
}
// Determine safe coefficient domain by intersecting the existing canonical
// skeletal guard's .18..3 relative rest direction range for every joint.
function coefficientDomain(s,control,identity,base,delta){
 const z=control.zone,c=identity[z.index],rest=s.templateJoints;
 let [min,max]=coefficientBounds(z.min,z.max,isStylised(identity));min=Math.min(min,c);max=Math.max(max,c);
 for(let j=1;j<s.numControlJoints;j++){
  if(s.jointNames[j].endsWith('_eye'))continue;
  const p=s.jointParents[j];let r=0,d=0,len=0;
  for(let a=0;a<3;a++){const q=rest[3*j+a]-rest[3*p+a],b=base[3*j+a]-base[3*p+a],g=delta[3*j+a]-delta[3*p+a];r+=q*b;d+=q*g;len+=q*q}
  if(len<=1e-10)continue;r/=len;d/=len;
  if(Math.abs(d)<1e-10){if(r<.18||r>3)return [c,c];continue}
  const a=c+(.18001-r)/d,b=c+(2.99999-r)/d;min=Math.max(min,Math.min(a,b));max=Math.min(max,Math.max(a,b));
 }
 return min<=max?[min,max]:[c,c];
}
export function boneLengthFit(s,control,identity,targetCm=null){
 const z=control.zone,c=identity[z.index],base=joints(s,identity),stride=base.length,delta=s.idJointBasis.subarray(z.index*stride,(z.index+1)*stride);
 const [lo,hi]=coefficientDomain(s,control,identity,base,delta),segments=terms(s,control).map(t=>({w:t.w,v:[0,1,2].map(a=>base[3*t.j+a]-base[3*t.p+a]),d:[0,1,2].map(a=>delta[3*t.j+a]-delta[3*t.p+a])}));
 const f=x=>100*segments.reduce((sum,t)=>sum+t.w*Math.hypot(...t.v.map((v,a)=>v+(x-c)*t.d[a])),0);
 // Sum of affine-vector lengths is convex, not assumed monotonic under
 // unusual pre-existing shapes. Find its minimum then solve either branch.
 let a=lo,b=hi;for(let i=0;i<48;i++){const l=a+(b-a)/3,r=b-(b-a)/3;if(f(l)<f(r))b=r;else a=l}
 const mid=(a+b)/2,vals=[f(lo),f(mid),f(hi)],min=Math.min(...vals),max=Math.max(...vals),current=f(c);
 const result={min,max,current,coefficient:c,ok:false,kind:boneLengthKind(control)};
 if(targetCm===null)return result;
 if(!Number.isFinite(targetCm)||targetCm<min-.0001||targetCm>max+.0001)return result;
 const target=Math.max(min,Math.min(max,targetCm)),roots=[];
 for(let [l,r] of [[lo,mid],[mid,hi]]){
  let vl=f(l)-target,vr=f(r)-target;if(Math.abs(vl)<1e-7)roots.push(l);if(Math.abs(vr)<1e-7)roots.push(r);
  if(vl*vr>0)continue;
  for(let i=0;i<56;i++){const m=(l+r)/2,vm=f(m)-target;if(vl*vm<=0){r=m;vr=vm}else{l=m;vl=vm}}
  roots.push((l+r)/2);
 }
 if(!roots.length)return result;roots.sort((a,b)=>Math.abs(a-c)-Math.abs(b-c));
 return {...result,ok:true,coefficient:roots[0],length:f(roots[0])};
}
