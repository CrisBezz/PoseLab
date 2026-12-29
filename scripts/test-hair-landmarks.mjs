import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {parseOwnOBJ} from '../Studio/own-mesh.js';
import {alignOwnHead} from '../HairLab/own-head.js';
import {HEAD_LANDMARKS,validateLandmark,fitHeadLandmarks} from '../HairLab/head-landmarks.js';
import {transplantReference,transplantGuides} from '../HairLab/head-transplant.js';
import {buildStarterStyle} from '../HairLab/starter-styles.js';
import {defaultAppearance} from '../HairLab/appearance.js';

const b=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),v=new Float32Array(b.buffer,b.byteOffset,17821*3),q=new Uint16Array(b.buffer,b.byteOffset+17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
const source=transplantReference(v,tri),n=v.length/3,lines=['o Anatomical scalp target'];
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(v,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeVertexNormals();
const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),c=new T.Vector3(...source.scalp);
// Nonlinear lower-head exaggeration changes overall bounds without the same
// distortion at the hairline. Source identities are scrambled; test-only
// barycentric reference points establish the true target correspondences.
function sculpt(p){
 const [x,y,z]=p,h=(y-source.lo[1])/source.size[1],lo=Math.max(0,1-h/.60);
 return [1.08*x+.015*(y-source.scalp[1]),(y-1.6)*1.05-.030*lo*lo,1.04*z+.12*(y-source.scalp[1])+.020*lo*lo];
}
for(let i=n-1;i>=0;i--)lines.push('v '+sculpt(Array.from(v.slice(i*3,i*3+3))).map(x=>x*100).join(' '));
for(let i=0;i<q.length;i+=4){const f=Array.from(q.slice(i,i+4),x=>n-x);if(i%8===0)lines.push('f '+[f[0],f[1],f[2]].join(' '),'f '+[f[0],f[2],f[3]].join(' '));else lines.push('f '+f.join(' '))}
const obj=lines.join('\n')+'\n';if(process.env.POSEL_LANDMARK_FIXTURE)fs.writeFileSync(process.env.POSEL_LANDMARK_FIXTURE,obj);
const data=alignOwnHead(parseOwnOBJ(obj,'anatomical-scalp.obj'),{height:.39}),target=transplantReference(data.positions,data.triangles);
const sourceMarks={},targetMarks={};
for(const m of HEAD_LANDMARKS){
 const dir=new T.Vector3(...m.direction).normalize(),p=c.clone();
 if(m.id==='forehead')p.y+=.025;if(m.id==='nape')p.y-=.030;if(m.id==='left'||m.id==='right')p.y+=.005;
 const hit=new T.Raycaster(p.clone().addScaledVector(dir,1),dir.clone().negate()).intersectObject(mesh)[0];
 const indices=[hit.face.a,hit.face.b,hit.face.c];
 const a=indices.map(i=>new T.Vector3().fromArray(v,i*3)),h=new T.Triangle(...a).getBarycoord(hit.point,new T.Vector3());
 const t=indices.map(i=>new T.Vector3().fromArray(data.positions,(n-1-i)*3)),dst=t[0].clone().multiplyScalar(h.x).addScaledVector(t[1],h.y).addScaledVector(t[2],h.z);
 sourceMarks[m.id]=validateLandmark(hit.point.toArray(),m.id,source);targetMarks[m.id]=validateLandmark(dst.toArray(),m.id,target);
}
const fit=fitHeadLandmarks(source,target,sourceMarks,targetMarks);
assert(fit.report.baselineLandmarkError>.008);assert(fit.report.rmsLandmarkError<.002);
assert.throws(()=>fitHeadLandmarks(source,target,{...sourceMarks,crown:undefined},targetMarks),/all five/);
assert.throws(()=>fitHeadLandmarks(source,target,sourceMarks,{...targetMarks,left:targetMarks.right}),/anatomical region/);
assert.throws(()=>fitHeadLandmarks(source,target,{...sourceMarks,crown:[100,100,100]},targetMarks),/actual scalp/);
function scalpRay(d,offset){const normal=new T.Vector3(...d).normalize(),ray=new T.Raycaster(c.clone().addScaledVector(normal,1),normal.clone().negate()),hit=ray.intersectObject(mesh)[0];if(!hit)return null;const out=hit.face.normal.clone().normalize();if(out.dot(hit.point.clone().sub(c))<0)out.negate();return {point:hit.point.clone().addScaledVector(out,offset).toArray(),normal:out.toArray()}}
const guides=buildStarterStyle('curlycrop',{scalpRay,scale:source.size[1]/.345}),old=JSON.stringify(guides),legacy=transplantGuides(guides,source,target),fitted=transplantGuides(guides,source,target,{landmarks:{source:sourceMarks,target:targetMarks}});
assert.equal(JSON.stringify(guides),old);assert.equal(fitted.guides.length,guides.length);assert.notDeepEqual(fitted.guides,legacy.guides);
let legacyError=0,fitError=0;
for(let i=0;i<guides.length;i++){
 const g=guides[i],s=source.surface.closest(g.points[0]),tgt=target.surface.closest(fit.map(s.point));
 assert(tgt.distance<.035);const cur=fitted.guides[i];assert.equal(g.id,cur.id);
 assert.deepEqual({...cur,points:g.points,normal:g.normal},g);
 const arc=x=>x.points.slice(1).reduce((sum,p,j)=>sum+Math.hypot(...p.map((v,k)=>v-x.points[j][k])),0);
 assert(Math.abs(arc(g)-arc(cur))<1e-10);
 // Known held-out target surface map for the scalp (actual mesh scale and
 // centering solved from two known linear-axis vertices, not landmark fit).
 const nearest=source.surface.closest(g.points[0]).point;
 const raw=sculpt(nearest),raw0=sculpt(Array.from(v.slice(0,3))),raw1=sculpt(Array.from(v.slice(3,6)));
 const p0=Array.from(data.positions.slice((n-1)*3,n*3)),p1=Array.from(data.positions.slice((n-2)*3,(n-1)*3));
 const k=raw0.map((x,j)=>Math.abs(x-raw1[j])).indexOf(Math.max(...raw0.map((x,j)=>Math.abs(x-raw1[j]))));
 const sc=(p0[k]-p1[k])/(raw0[k]-raw1[k]),truth=target.surface.closest(raw.map((x,j)=>p0[j]+(x-raw0[j])*sc)).point;
 const rootError=next=>Math.hypot(...target.surface.closest(next.points[0]).point.map((x,j)=>x-truth[j]));
 legacyError+=rootError(legacy.guides[i])**2;fitError+=rootError(cur)**2;
}
legacyError=Math.sqrt(legacyError/guides.length);fitError=Math.sqrt(fitError/guides.length);
assert(fitError<legacyError*.6,[legacyError,fitError]);
console.log('PASS H48 five actual anatomical pairs RMS mm',fit.report.baselineLandmarkError*1000,'→',fit.report.rmsLandmarkError*1000,', held-out',guides.length,'scalp roots RMS mm',legacyError*1000,'→',fitError*1000,', exact guide metadata and lengths');
if(process.env.POSEL_LANDMARK_PROJECT)fs.writeFileSync(process.env.POSEL_LANDMARK_PROJECT,JSON.stringify({format:'PoseLab HairLab',version:2,head:null,guides:guides.filter((_,i)=>i%7===0),hidden:[],appearance:defaultAppearance(),groomView:'cards'}));
if(process.env.POSEL_LANDMARK_POINTS)fs.writeFileSync(process.env.POSEL_LANDMARK_POINTS,JSON.stringify({source:sourceMarks,target:targetMarks,refs:{source:{center:source.center,size:source.size},target:{center:target.center,size:target.size}}}));
