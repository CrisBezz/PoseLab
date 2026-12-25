// Bilateral GNM manual posing. Mirror a rotation in the template anatomical
// coordinate system, not by guessing the signs of bone-aligned XYZ sliders.
// Reflection S=diag(-1,1,1) maps a proper rotation to S R S; corresponding
// quaternion axial components are (qx, -qy, -qz, qw). Convert into the paired
// joint's actual bone-aligned basis before writing its local axis-angle.
import * as T from './vendor/three.module.js';
import {axisAngle,quatAt,matrixAt,chainFor,solveIK} from './pose.js';
export function pairedJoint(s,j){
 const n=s.jointNames[j];if(!n)return -1;
 const other=n.startsWith('left_')?'right_'+n.slice(5):n.startsWith('right_')?'left_'+n.slice(6):null;
 const idx=other===null?undefined:s.jointMap[other];
 return Number.isInteger(idx)?idx:-1;
}
function boneBasis(s,j){
 const e=matrixAt(s.boneOrientations,j).elements;
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1)).normalize();
}
export function reflectRotation(s,rot,j,other){
 const src=quatAt(rot,j);
 if(Math.abs(src.x)+Math.abs(src.y)+Math.abs(src.z)<1e-10)return new T.Vector3();
 const from=boneBasis(s,j),to=boneBasis(s,other);
 const q=from.clone().multiply(src).multiply(from.clone().invert());
 const mirror=new T.Quaternion(q.x,-q.y,-q.z,q.w);
 return axisAngle(to.clone().invert().multiply(mirror).multiply(to));
}
export function mirrorJointRotation(s,rot,j){
 const other=pairedJoint(s,j);if(other<0)return -1;
 reflectRotation(s,rot,j,other).toArray(rot,other*3);
 return other;
}
export function mirroredIK(s,state,j,target){
 const chain=chainFor(s,j);if(!chain)return Infinity;
 const error=solveIK(s,state,j,target);
 // Mirror the actual two solved joint rotations, preserving bend direction
 // and limb lengths instead of independently guessing a second IK plane.
 // The wrist/ankle's own FK twist is not modified by positional IK.
 for(const i of chain.slice(0,2))mirrorJointRotation(s,state.rotations,i);
 s.evaluate(state.identity,state.expression,state.rotations,state.translation);
 return error;
}
export function mirroredLegEditBlocked(s,j,pins){
 return pairedJoint(s,j)>=0&&/^((left|right)_(leg|knee|foot|toe_base))$/.test(s.jointNames[j])&&!!(pins.left_foot||pins.right_foot);
}
