import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {extendModel} from '../Studio/model.js';
import {buildBodyZones,bodyTargets,bodyZoneValue,bodyZoneDisplay,bodyZoneApply} from '../Studio/body-zones.js';
import {hitFaceTarget} from '../Studio/face-targets.js';
import {newState} from '../Studio/pose.js';
import {validatePhysique,measureValue} from '../Studio/physique.js';
globalThis.window=globalThis;await import('../Studio/vendor/gnm-body.js');
const raw=JSON.parse(gunzipSync(Buffer.concat(Array.from({length:9},(_,i)=>fs.readFileSync('Studio/assets/model-0'+i+'.bin')))).toString().split('window.GNM_BODY_DATA = ')[1].trim().replace(/;$/,''));
const s=new GNMBodyDemo.GNMBodySolver(extendModel(raw,JSON.parse(gunzipSync(fs.readFileSync('Studio/assets/physique-v1.json.gz')))));
const st=newState(s),model=buildBodyZones(s),base=s.evaluate(st.identity,st.expression,st.rotations,st.translation).slice();
assert.deepEqual(model.groups.map(g=>g.zones.length),[11,16,5]);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(base,3));geo.setIndex(new T.BufferAttribute(s.visibleTriangles,1));geo.computeBoundingBox();const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.updateMatrixWorld();
const box=geo.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),camera=new T.PerspectiveCamera(33,884/771,.01,30),ray=new T.Raycaster(),bary=new T.Vector3(),pt=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
const dist=Math.max(size.y,size.x/camera.aspect,.4)*.62/Math.tan(camera.fov*Math.PI/360);
const fixture={bodyCenter:center.toArray(),bodySize:size.toArray(),headCenter:Array.from(s.worldT.slice(s.jointMap.head*3,s.jointMap.head*3+3)).map((n,i)=>n+[0,.06,.02][i]),groups:{}};
for(const group of model.groups){
 const t=bodyTargets(model,group.zones,s.numVertices),counts=group.zones.map((z,i)=>t.owner.filter(k=>k===i+1).length);assert(counts.every(x=>x>=6),[group.key,counts]);
 const points={};for(let k=0;k<group.zones.length;k++){
  const z=group.zones[k],zero=st.identity.slice(),start=bodyZoneValue(z,zero),target=start<.8?start+.10:start-.10,next=bodyZoneApply(z,zero,target);
  assert(next.every(Number.isFinite));assert(next.some((v,i)=>v!==zero[i]),z.label);
  assert(Math.abs(bodyZoneValue(z,next)-target)<.02,[z.label,start,target,bodyZoneValue(z,next)]);
  const old=st.identity.slice();st.identity.set(next);assert(validatePhysique(s,st),z.label);st.identity.set(old);
  let candidates=[];for(let i=0;i<s.visibleTriangles.length;i+=3){let ids=Array.from(s.visibleTriangles.subarray(i,i+3));if(ids.every(id=>t.owner[id]===k+1))candidates.push({ids,w:ids.reduce((w,id)=>w+t.weight[id],0)/3})}candidates.sort((a,b)=>b.w-a.w);
  for(const view of group.key==='face'?['head']:['front','side','rear']){
   const origin=view==='head'?new T.Vector3(...fixture.headCenter):center;
   camera.position.copy(origin).add(view==='side'?new T.Vector3(dist,0,0):view==='rear'?new T.Vector3(0,0,-dist):new T.Vector3(0,0,view==='head'?.58:dist));camera.lookAt(origin);camera.updateMatrixWorld();
   for(const {ids} of candidates.slice(0,100)){
    pt.set(0,0,0);ids.forEach(i=>pt.add(new T.Vector3().fromArray(base,i*3)));pt.multiplyScalar(1/3);
    const q=pt.clone().project(camera);if(Math.abs(q.x)>1||Math.abs(q.y)>1)continue;
    ray.setFromCamera(new T.Vector2(q.x,q.y),camera);const h=ray.intersectObject(mesh,false)[0];if(!h?.face)continue;
    a.fromArray(base,h.face.a*3);b.fromArray(base,h.face.b*3);c.fromArray(base,h.face.c*3);T.Triangle.getBarycoord(h.point,a,b,c,bary);
    if(hitFaceTarget(t,[h.face.a,h.face.b,h.face.c],bary.toArray())===z){points[z.key]={view,point:h.point.toArray(),label:z.label,value:bodyZoneDisplay(z,zero)};break}
   }if(points[z.key])break;
  }
  console.log(group.key,z.label,counts[k],bodyZoneDisplay(z,zero),'→',bodyZoneDisplay(z,next),points[z.key]?.view||'not visible from sampled views');
  assert(points[z.key],z.label);
 }
 fixture.groups[group.key]=points;
}
if(process.env.POSEL_BODY_ZONE_FIXTURE)fs.writeFileSync(process.env.POSEL_BODY_ZONE_FIXTURE,JSON.stringify(fixture));
console.log('P39 all 32 anatomical controls map to genuine bounded existing identity sliders and reachable surface targets.');
