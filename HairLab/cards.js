// Original HairLab guide-to-quad ribbons. World metres, Y up, UV origin bottom-left.
// Sisir's documented interchange convention informed the format; no Sisir engine/code used.
import * as T from '../Studio/vendor/three.module.js';
import {validateAppearance,tileFor,atlasUVs} from './appearance.js?v=H3.0';
export const GROUPS=['Fringe','Sides','Crown','Back'], COLORS=['#906745','#785239','#8a6244','#6f4c35'];
export const MAX_GUIDES=240,MAX_POINTS=64;
const vec=p=>new T.Vector3(...p), arr=v=>v.toArray(), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const defaultStyle=()=>({width:.035,taper:.18,twist:0,segments:12,arch:.28});
const range=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const triple=a=>Array.isArray(a)&&a.length===3&&a.every(v=>range(v,-10,10));
export function validateGuide(g){
 if(!g||!Number.isInteger(g.id)||g.id<1||!GROUPS.includes(g.group)||!Array.isArray(g.points)||g.points.length<2||g.points.length>MAX_POINTS||!g.points.every(triple)||!triple(g.normal)||vec(g.normal).length()<.5||vec(g.normal).length()>1.5)throw Error('Invalid hair guide.');
 if(g.points.some((p,i)=>i&&vec(p).distanceTo(vec(g.points[i-1]))<.00001))throw Error('Overlapping hair guide control points.');
 if(g.tile!==undefined&&(!Number.isInteger(g.tile)||!range(g.tile,0,3)))throw Error('Invalid hair texture tile.');
 if(!range(g.width,.004,.12)||!range(g.taper,.04,1)||!range(g.twist,-180,180)||!Number.isInteger(g.segments)||!range(g.segments,3,40)||!range(g.arch,0,1))throw Error('Invalid hair card parameters.');
 const n=vec(g.normal);if(Math.abs(n.length()-1)>1e-12)n.normalize();return {id:g.id,group:g.group,points:g.points.map(p=>p.map(x=>x===0?0:x)),normal:arr(n).map(x=>x===0?0:x),width:g.width,taper:g.taper,twist:g.twist,segments:g.segments,arch:g.arch,...(g.tile!==undefined?{tile:g.tile}:{})};
}
export function makeGuide(id,group,points,normal,style=defaultStyle()){return validateGuide({id,group,points,normal,...style})}
export function ribbon(guide){
 const g=validateGuide(guide),curve=new T.CatmullRomCurve3(g.points.map(vec),false,'centripetal'),positions=[],uvs=[],faces=[];
 const n=vec(g.normal);let side=null,prev=null;
 for(let i=0;i<=g.segments;i++){
  const u=i/g.segments,p=curve.getPointAt(u),t=curve.getTangentAt(u).normalize();
  if(t.lengthSq()<.9)throw Error('Invalid guide tangent.');
  if(!side){side=new T.Vector3().crossVectors(t,n);if(side.lengthSq()<1e-7){const a=Math.abs(t.x)<.8?new T.Vector3(1,0,0):new T.Vector3(0,0,1);side.crossVectors(t,a)}side.normalize()}
  else {side.applyQuaternion(new T.Quaternion().setFromUnitVectors(prev,t));side.addScaledVector(t,-side.dot(t)).normalize()}
  prev=t.clone();const w=g.width*(1-(1-g.taper)*u)/2,across=side.clone().applyAxisAngle(t,T.MathUtils.degToRad(g.twist)*u);
  const outward=new T.Vector3().crossVectors(across,t).normalize();
  for(let j=0;j<3;j++){const k=j-1;const v=p.clone().addScaledVector(across,k*w).addScaledVector(outward,-Math.abs(k)*w*g.arch);positions.push(...v.toArray());uvs.push(j/2,1-u)}
  if(i<g.segments)for(let j=0;j<2;j++){const a=i*3+j;faces.push(a,a+1,a+4,a+3)}
 }
 const triangles=[];for(let i=0;i<faces.length;i+=4)triangles.push(faces[i],faces[i+1],faces[i+2],faces[i],faces[i+2],faces[i+3]);
 return {positions:Float32Array.from(positions),uvs:Float32Array.from(uvs),quads:Uint32Array.from(faces),triangles:Uint32Array.from(triangles)};
}
export function mirrorGuide(g,id,centre=0){return makeGuide(id,g.group,g.points.map(([x,y,z])=>[2*centre-x,y,z]),[-g.normal[0],g.normal[1],g.normal[2]],{width:g.width,taper:g.taper,twist:-g.twist,segments:g.segments,arch:g.arch,...(g.tile!==undefined?{tile:g.tile}:{})})}
export function reRoot(g,id,point,normal){
 const q=new T.Quaternion().setFromUnitVectors(vec(g.normal).normalize(),vec(normal).normalize()),root=vec(g.points[0]),dest=vec(point);
 return makeGuide(id,g.group,g.points.map(p=>arr(vec(p).sub(root).applyQuaternion(q).add(dest))),normal,{width:g.width,taper:g.taper,twist:g.twist,segments:g.segments,arch:g.arch,...(g.tile!==undefined?{tile:g.tile}:{})});
}
export function smoothGuide(g,amount=.35,weights=null){
 const points=g.points.map(p=>p.slice());for(let i=1;i<points.length-1;i++){const w=clamp(amount*(weights?weights[i]:1),0,1);points[i]=arr(vec(g.points[i]).lerp(vec(g.points[i-1]).add(vec(g.points[i+1])).multiplyScalar(.5),w))}
 return validateGuide({...g,points})
}
export function deformGuide(g,deltas){return validateGuide({...g,points:g.points.map((p,i)=>i?arr(vec(p).add(vec(deltas[i]||[0,0,0]))):p.slice())})}
export function collectCards(guides,hidden=[],{atlas=false}={}){
 const p=[],uv=[],f=[],off=[0],groups=[],names=GROUPS.filter(name=>guides.some(g=>g.group===name&&!hidden.includes(name)));let count=0;
 for(const name of names)for(const g of guides.filter(g=>g.group===name)){const r=ribbon(g),base=p.length/3;for(const a of r.positions)p.push(a);for(const a of atlas?atlasUVs(r.uvs,tileFor(g)):r.uvs)uv.push(a);for(let i=0;i<r.quads.length;i+=4){for(let j=0;j<4;j++)f.push(r.quads[i+j]+base);off.push(f.length);groups.push(names.indexOf(name));}count++}
 if(!count)throw Error('Show at least one hair card to export.');
 return {name:'HairLab Hair Cards',positions:Float32Array.from(p),uvs:Float32Array.from(uv),faceIndices:Uint32Array.from(f),uvIndices:Int32Array.from(f),faceOffsets:Uint32Array.from(off),faceGroups:Uint16Array.from(groups),groups:names,completeUV:true,partialUV:false};
}
export function validateProject(p){
 if(p?.format!=='PoseLab HairLab'||![1,2].includes(p.version)||!Array.isArray(p.guides)||p.guides.length>MAX_GUIDES||!Array.isArray(p.hidden)||!p.hidden.every(x=>GROUPS.includes(x))||new Set(p.hidden).size!==p.hidden.length||!(p.head===null||typeof p.head==='string'&&p.head.length<4*1024*1024))throw Error('Invalid HairLab project.');
 const guides=p.guides.map(validateGuide);if(new Set(guides.map(g=>g.id)).size!==guides.length)throw Error('Duplicate guide identity.');
 return {format:p.format,version:p.version,head:p.head,guides,hidden:p.hidden.slice(),...(p.version===2?{appearance:validateAppearance(p.appearance)}:{})};
}
