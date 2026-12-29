import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';import {extendModel} from '../Studio/model.js';import {newState} from '../Studio/pose.js';
import * as next from '../Studio/physique-fit.js';
const ROWS=Array.from({length:40},(_,i)=>.055+i*.02);
const width=ROWS.length;
const bodyHeight=v=>{let lo=Infinity,hi=-Infinity;for(let i=1;i<v.length;i+=3){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i])}return hi-lo};
function silhouette(v,triangles,ax){
 let low=Infinity,high=-Infinity,min=Infinity,max=-Infinity;
 for(let k=0;k<v.length;k+=3){low=Math.min(low,v[k+1]);high=Math.max(high,v[k+1]);min=Math.min(min,v[k+ax]);max=Math.max(max,v[k+ax])}
 const h=high-low,center=(min+max)/2,segments=Array.from({length:width},()=>[]);
 for(let j=0;j<triangles.length;j+=3){
  const a=triangles[j]*3,b=triangles[j+1]*3,c=triangles[j+2]*3,ya=(v[a+1]-low)/h,yb=(v[b+1]-low)/h,yc=(v[c+1]-low)/h;
  const first=Math.max(0,Math.ceil((Math.min(ya,yb,yc)-ROWS[0])/.02)),last=Math.min(width-1,Math.floor((Math.max(ya,yb,yc)-ROWS[0])/.02));
  if(first>last)continue;
  const xa=(v[a+ax]-center)/h,xb=(v[b+ax]-center)/h,xc=(v[c+ax]-center)/h;
  for(let i=first;i<=last;i++){
   const y=ROWS[i];let lo=Infinity,hi=-Infinity;
   if((ya<=y&&yb>y)||(yb<=y&&ya>y)){const x=xa+(xb-xa)*(y-ya)/(yb-ya);lo=Math.min(lo,x);hi=Math.max(hi,x)}
   if((yb<=y&&yc>y)||(yc<=y&&yb>y)){const x=xb+(xc-xb)*(y-yb)/(yc-yb);lo=Math.min(lo,x);hi=Math.max(hi,x)}
   if((yc<=y&&ya>y)||(ya<=y&&yc>y)){const x=xc+(xa-xc)*(y-yc)/(ya-yc);lo=Math.min(lo,x);hi=Math.max(hi,x)}
   if(lo<=hi)segments[i].push([lo,hi]);
  }
 }
 const out=[];
 for(let i=0;i<width;i++){const s=segments[i].sort((a,b)=>a[0]-b[0]);if(!s.length){out.push(0,0,0);continue}let lo=s[0][0],hi=s[0][1],sum=0;for(let j=1;j<s.length;j++){if(s[j][0]>hi){sum+=hi-lo;lo=s[j][0];hi=s[j][1]}else hi=Math.max(hi,s[j][1])}sum+=hi-lo;out.push(s[0][0],hi,sum*.65)}
 return out;
}
// Orthographic image horizontal direction rotated around world Y.
// Preserve exact front/side scanline arithmetic for the accepted two-view path.
function yawSilhouette(v,tri,degrees){
 if(degrees===0)return silhouette(v,tri,0);
 if(degrees===90)return silhouette(v,tri,2);
 const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a),projected=Float64Array.from(v);
 for(let i=0;i<v.length;i+=3)projected[i]=c*v[i]+s*v[i+2];
 return silhouette(projected,tri,0);
}
function features(v,tri,angles=[]){return [...silhouette(v,tri,0),...silhouette(v,tri,2),...angles.flatMap(a=>yawSilhouette(v,tri,a)),bodyHeight(v)*.7]}

const old={features,yawSilhouette,silhouette,bodyHeight,standingReferencePose:next.standingReferencePose};
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-'+String(i).padStart(2,'0')+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,'')),e=JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz'))),s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,e));
const st=newState(s);st.identity.set(e.presets.find(x=>x.key==='feminine').identity);old.standingReferencePose(s,st.rotations,[-.58,.13,.29,.27,.08]);const v=s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice(),h=old.bodyHeight(s.vBind)*.7;
for(const angles of [[],[42], [42,-48],[-180,179.99]])assert.deepEqual(next.features(v,s.visibleTriangles,angles),old.features(v,s.visibleTriangles,angles));
for(const a of [0,90,42,-48,180,-180,123.125])assert.deepEqual(next.yawSilhouette(v,s.visibleTriangles,a),old.yawSilhouette(v,s.visibleTriangles,a));
// Every actual GNM pose / camera combination, including region subsets,
 // must match the accepted projection's numbers, not merely similar pixels.
for(const preset of e.presets){st.identity.set(preset.identity);for(const stance of [[-.58,.13,.29,.27,.08],[.7,-.4,1.2,.7,-.3]]){
 next.standingReferencePose(s,st.rotations,stance);const body=s.evaluate(st.identity,st.expression,st.rotations,st.translation);
 for(const angles of [[],[42],[42,-48],[-180,179.99]])assert.deepEqual(next.features(body,s.visibleTriangles,angles),old.features(body,s.visibleTriangles,angles));
 for(const ax of [0,1,2])assert.deepEqual(next.silhouette(body,s.visibleTriangles,ax),old.silhouette(body,s.visibleTriangles,ax));
 for(const angle of [0,90,42,-48,180,-180,123.125])assert.deepEqual(next.yawSilhouette(body,s.visibleTriangles.subarray(0,12000),angle),old.yawSilhouette(body,s.visibleTriangles.subarray(0,12000),angle));
}}
console.log('PASS exact legacy scanline values for genuine GNM presets, poses, all camera angles and triangle subsets.');
if(process.env.POSEL_BENCH_SCAN){for(const impl of [old,next,old,next]){const t=performance.now();for(let i=0;i<200;i++)impl.features(v,s.visibleTriangles,[42,-48]);console.log(impl===old?'legacy':'shared','200 four-view projections ms',Math.round(performance.now()-t));}}
