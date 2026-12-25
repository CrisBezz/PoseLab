import assert from 'node:assert/strict';
import {triangulateViews} from '../Studio/own-auto-fit.js';
// Exact calibrated camera projections with synthetic known centres are unit
// math checks only; actual ML runs on independent MakeHuman in browser smoke.
const target=Array.from({length:33},(_,j)=>[.2*Math.sin(j),.15+j*.035,.22*Math.cos(j)]);
const center=[.04,.8,-.03],half=1.12,views=[0,-45,45,-70,70].map((deg,i)=>{
 const a=deg*Math.PI/180,r=[Math.cos(a),-Math.sin(a)];
 return {deg,center,half,points:target.map(([x,y,z],j)=>({confidence:i===4&&j===15?.97:1,image:{x:.5+(r[0]*(x-center[0])+r[1]*(z-center[2]))/(2*half)+(i===4&&j===15?.30:0),y:.5-(y-center[1])/(2*half)}}))};
});
let out=triangulateViews(views,1.7);
assert.equal(out.core,12);out.points.forEach((p,j)=>{assert(p.confidence>=.65);const [x,y,z]=target[j];assert(Math.hypot(p.world.x-x,p.world.y+y,p.world.z+z)<1e-10)});
assert.equal(triangulateViews([views[0]],1.7).core,0);
const low=views.map(v=>({...v,points:v.points.map(p=>({...p,confidence:.2}))}));
assert.equal(triangulateViews(low,1.7).core,0);
console.log('Calibrated multiview triangulation: exact known projections, one high-confidence outlier excluded, single-view and low-confidence refusal.');
