import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../Studio/vendor/three.module.js';
import {parseOwnOBJ,parseOwnNOM} from '../Studio/own-mesh.js';
import {ownNOM} from '../Studio/own-export.js';
import {alignOwnHead,serializeOwnHead,readOwnHead} from '../HairLab/own-head.js';
import {collectStyledCards,validateCardMaterials} from '../HairLab/card-materials.js';
import {transplantReference,transplantGuides,assessTransferContacts} from '../HairLab/head-transplant.js';
import {buildStarterStyle} from '../HairLab/starter-styles.js';
import {evaluateModifierStacks,readModifierProject} from '../HairLab/modifier-stack.js';
import {validateProject} from '../HairLab/cards.js';
import {defaultAppearance} from '../HairLab/appearance.js';
const b=gunzipSync(fs.readFileSync('HairLab/gnm-head.bin.gz')),v=new Float32Array(b.buffer,b.byteOffset,17821*3),q=new Uint16Array(b.buffer,b.byteOffset+17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
const source=transplantReference(v,tri),n=v.length/3,lines=['o Sculpted transfer target'];
// Actual nonlinear stylisation of GNM with scrambled identity and mixed
// triangle/quad topology. No correspondence data shared with transfer kernel.
for(let i=n-1;i>=0;i--){
 const x=v[i*3],y=v[i*3+1],z=v[i*3+2],h=(y-source.lo[1])/source.size[1],t=Math.max(0,(h-.55)/.45);
 lines.push('v '+[100*(x*(1.06+.10*t)+.004*t*t),100*(y-1.6+.003*Math.sin(x*20)*t),100*(z*(.98+.07*t)-.003*t*t)].join(' '));
}
for(let i=0;i<q.length;i+=4){const f=Array.from(q.slice(i,i+4),x=>n-x);if(i%8===0)lines.push('f '+[f[0],f[1],f[2]].join(' '),'f '+[f[0],f[2],f[3]].join(' '));else lines.push('f '+f.join(' '))}
const obj=lines.join('\n')+'\n';if(process.env.POSEL_TRANSPLANT_FIXTURE)fs.writeFileSync(process.env.POSEL_TRANSPLANT_FIXTURE,obj);
const data=alignOwnHead(parseOwnOBJ(obj,'sculpted-transfer.obj'),{height:.36}),target=transplantReference(data.positions,data.triangles);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(v,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeVertexNormals();
const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),c=new T.Vector3(...source.scalp);
function scalpRay(d,offset){
 const normal=new T.Vector3(...d).normalize();ray.set(c.clone().addScaledVector(normal,1),normal.clone().negate());const hit=ray.intersectObject(mesh,false)[0];if(!hit)return null;
 const out=hit.face.normal.clone().normalize();if(out.dot(hit.point.clone().sub(c))<0)out.negate();
 return {point:hit.point.clone().addScaledVector(out,offset).toArray(),normal:out.toArray()};
}
const guides=buildStarterStyle('curlycrop',{scalpRay,scale:source.size[1]/.345}),before=JSON.stringify(guides),result=transplantGuides(guides,source,target);
assert.equal(JSON.stringify(guides),before);assert.equal(result.guides.length,guides.length);
assert(result.report.maxRootOffset<.005);assert(result.report.maxProjection<.035);
const arc=g=>g.points.reduce((a,p,i)=>a+(i?Math.hypot(...p.map((x,k)=>x-g.points[i-1][k])):0),0);
for(let i=0;i<guides.length;i++){
 const a=guides[i],b=result.guides[i];assert.deepEqual({...b,points:a.points,normal:a.normal},a);
 assert(Math.abs(arc(a)-arc(b))<1e-10);assert(target.surface.closest(b.points[0]).distance<.005);
}
assert.deepEqual(transplantGuides(guides,source,target),result);
const corrected=transplantGuides(guides,source,target,{offset:[0,.002,-.001]});assert.notDeepEqual(corrected.guides,result.guides);
const reverse=transplantGuides(result.guides,target,source);assert.equal(reverse.guides.length,guides.length);assert(reverse.report.maxRootOffset<.005);
assert.throws(()=>transplantGuides(guides,source,{...target,size:[target.size[0]*.2,target.size[1],target.size[2]]}),/proportions/);
assert.throws(()=>transplantGuides(guides,source,target,{offset:[.2,0,0]}),/settings/);
assert.throws(()=>transplantGuides([{...guides[0],points:guides[0].points.map(p=>[p[0]+.2,p[1],p[2]])}],source,target),/scalp root/);
const stacks={Crown:[{kind:'length',value:125,enabled:true,seed:7}]},styled={Crown:{tint:'#665544',roughness:.7,cutoff:.4}};
const evaluated=evaluateModifierStacks(result.guides,stacks);assessTransferContacts(evaluateModifierStacks(guides,stacks),evaluated,source,target);
const serialized=serializeOwnHead(data),reopened=readOwnHead(serialized);
const portable={format:'PoseLab HairLab',version:3,head:null,ownHead:serialized,guides:evaluated,hidden:['Back'],appearance:defaultAppearance(),modifierStacks:stacks,modifierSourceGuides:result.guides,cardMaterials:styled};
const validated=validateProject({...portable,version:2});assert.deepEqual(readModifierProject(portable,validated).source,result.guides);
assert.deepEqual(validateCardMaterials(portable.cardMaterials),styled);assert.deepEqual(serializeOwnHead(reopened),serialized);
const cards=collectStyledCards(evaluated,portable.hidden,{atlas:true});assert(cards.positions.every(Number.isFinite));
const native=parseOwnNOM(ownNOM(cards,cards.positions),'transferred-hair.nom');assert.deepEqual(native.positions,cards.positions);
console.log('PASS H42 actual GNM scalp → stylised mixed topology target → GNM,',guides.length,'guide roots, exact lengths and metadata; max root offset mm',result.report.maxRootOffset*1000,'projection mm',result.report.maxProjection*1000,'new contact mm',result.report.maxExtraPenetration*1000,'; modifier, native, corrections, and unsafe refusal.');
if(process.env.POSEL_TRANSPLANT_PROJECT){
 const {createScalpMasks,serializeScalpMasks}=await import('../HairLab/scalp-masks.js');
 const subset=guides.filter((g,i)=>i%7===0),mask=createScalpMasks(n);mask.density[100]=1;
 const project={format:'PoseLab HairLab',version:2,head:null,guides:evaluateModifierStacks(subset,stacks),hidden:['Back'],appearance:defaultAppearance(),modifierStacks:stacks,modifierSourceGuides:subset,cardMaterials:styled,cardUVRegions:{[subset[0].id]:[300,50,425,400]},groomView:'cards',fitWholeStyle:true,scalpMasks:serializeScalpMasks(mask)};
 fs.writeFileSync(process.env.POSEL_TRANSPLANT_PROJECT,JSON.stringify(project));
}
