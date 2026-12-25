// Reuse the actual GNM joint names and existing anatomical reflection basis.
// A region replaces rotations only; partial poses never move the root.
import {makePose} from './pose-library.js?v=P10.0';
import {pairedJoint,reflectRotation} from './pose-symmetry.js?v=P10.0';
export const POSE_REGIONS={
 all:'Full pose',arms:'Both arms + hands',leftArm:'Left arm + hand',rightArm:'Right arm + hand',
 hands:'Both hands (fingers)',leftHand:'Left fingers',rightHand:'Right fingers',
 legs:'Both legs + feet',leftLeg:'Left leg + foot',rightLeg:'Right leg + foot',
 head:'Neck, head + eyes',torso:'Spine + hips'
};
export function regionJoints(s,region){
 const arm=n=>/^(left|right)_(shoulder|arm|elbow|hand)(_|$)/.test(n);
 const fingers=n=>/^(left|right)_hand_/.test(n);
 const leg=n=>/^(left|right)_(leg|knee|foot|toe_base)$/.test(n);
 const sided=(n,p,side)=>p(n)&&n.startsWith(side+'_');
 const rules={all:()=>true,arms:arm,leftArm:n=>sided(n,arm,'left'),rightArm:n=>sided(n,arm,'right'),
 hands:fingers,leftHand:n=>sided(n,fingers,'left'),rightHand:n=>sided(n,fingers,'right'),
 legs:leg,leftLeg:n=>sided(n,leg,'left'),rightLeg:n=>sided(n,leg,'right'),
 head:n=>/^(neck|head|left_eye|right_eye)$/.test(n),torso:n=>/^(hips|spine_[123])$/.test(n)};
 if(!Object.hasOwn(rules,region))throw Error('Unknown pose region.');
 return s.jointNames.flatMap((n,i)=>rules[region](n)?[i]:[]);
}
export function composePose(s,from,to,region){
 const out=makePose(to.name,to);
 if(region==='all')return out;
 const base=makePose(to.name,from);
 for(const j of regionJoints(s,region))base.rotations.splice(j*3,3,...out.rotations.slice(j*3,j*3+3));
 return base;
}
export function resetRegion(s,state,region){
 const target=makePose('Reset '+POSE_REGIONS[region],state);
 for(const j of regionJoints(s,region))target.rotations.fill(0,j*3,j*3+3);
 if(region==='all')target.translation.fill(0);
 return target;
}
export function reflectPose(s,state,action){
 if(!['flip','leftToRight','rightToLeft'].includes(action))throw Error('Unknown reflection.');
 const src=Float32Array.from(state.rotations),out=makePose('Reflected pose',state);
 for(let j=0;j<s.jointNames.length;j++){
  const name=s.jointNames[j],other=pairedJoint(s,j);
  if(action!=='flip'&&(other<0||!name.startsWith(action==='leftToRight'?'left_':'right_')))continue;
  const dest=other<0?j:other;
  reflectRotation(s,src,j,dest).toArray(out.rotations,dest*3);
 }
 return out;
}
