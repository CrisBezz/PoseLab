// Independently reconstruct the actual GNM joint and camera coordinates from
// a saved project; use numeric pose deltas, not screenshot appearance alone.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {Vector3, Matrix3, Matrix4, Box3, PerspectiveCamera, Quaternion} from '../Studio/vendor/three.module.js';
import {extendModel} from '../Studio/model.js';
import {newState, deserialize, vectorAt, matrixAt, axisAngle} from '../Studio/pose.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const extra=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,extra));
function pose(path){
 const a=newState(s);deserialize(a,fs.readFileSync(path,'utf8'));s.evaluate(a.identity,a.expression,a.rotations,a.translation);return a;
}
const [action,before,mode,joint,...rest]=process.argv.slice(2);const a=pose(before),j=s.jointMap[joint];
assert(Number.isInteger(j));
const axis=mode==='front'?new Vector3(0,0,1):new Vector3(.18,0,1).normalize();
if(action==='coords'||action==='center'){
 const [x,y,w,h]=rest.map(Number);
 const box=new Box3().setFromArray(s.vOut),center=box.getCenter(new Vector3()),size=box.getSize(new Vector3());
 const camera=new PerspectiveCamera(33,w/h,.01,30);
 const dist=Math.max(size.y,size.x/(w/h),.4)*.62/Math.tan(Math.PI*33/360);
 camera.position.copy(center).add(new Vector3(mode==='front'?0:dist*.18,0,dist));camera.lookAt(center);camera.updateMatrixWorld();camera.updateProjectionMatrix();
 const pivot=vectorAt(s.worldT,j),factor=pivot.distanceTo(camera.position)*Math.min(1.9*Math.tan(Math.PI*33/360),7);
 const radius=.75*factor*.65/4;
 const right=new Vector3(1,0,0).applyQuaternion(camera.quaternion),up=new Vector3(0,1,0).applyQuaternion(camera.quaternion);
 if(action==='center'){const p=pivot.clone().project(camera);const u=x+(p.x+1)*w/2,v=y+(1-p.y)*h/2;console.log(JSON.stringify([[u+7,v-5],[u+24,v+19]]));process.exit(0)}
 const points=[];
 for(let i=0;i<=12;i++){
  const t=(100-i*6)*Math.PI/180;
  const p=pivot.clone().addScaledVector(right,radius*Math.cos(t)).addScaledVector(up,radius*Math.sin(t)).project(camera);
  points.push([x+(p.x+1)*w/2,y+(1-p.y)*h/2]);
 }
 console.log(JSON.stringify(points))
}else if(action==='verify'||action==='verifyfree'){
 const r0=matrixAt(s.worldR,j),b=pose(rest[0]),r1=matrixAt(s.worldR,j);
 const e=r1.clone().multiply(r0.clone().invert()).elements;
 const aa=axisAngle(new Quaternion().setFromRotationMatrix(new Matrix4().set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1)));
 const angle=aa.length(),dot=Math.abs(aa.clone().normalize().dot(axis));
 if(action==='verifyfree'){assert(angle>.08,'free centre did not rotate');assert(dot<.25,'free centre incorrectly used the E axis '+dot)}else{assert(angle>.35&&angle<2.0,'screen ring did not produce intended drag '+angle);assert(dot>0.999995,'not parallel to camera axis: '+dot)}
 const mirrored=rest[1]==='mirror';
 const k=s.jointMap[joint.replace('left_','right_')];
 for(let i=0;i<s.numControlJoints;i++)if(i!==j&&(!mirrored||i!==k))assert.deepEqual(a.rotations.slice(i*3,i*3+3),b.rotations.slice(i*3,i*3+3),'unrelated joint changed: '+i);
 if(mirrored){
  const S=new Matrix3().set(-1,0,0,0,1,0,0,0,1),expected=S.clone().multiply(matrixAt(s.localR,j)).multiply(S);
  assert(Math.max(...matrixAt(s.localR,k).elements.map((v,i)=>Math.abs(v-expected.elements[i])))<2e-6,'mirrored local rotation mismatch');
 }
 console.log(mode+' '+(action==='verifyfree'?'free-centre':'screen-space')+' rotation '+(angle*180/Math.PI).toFixed(2)+'°; camera-axis alignment '+dot.toFixed(8)+(mirrored?' with exact reflected pair':''))
}else throw new Error('Unknown screen ring check');
