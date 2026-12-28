import assert from 'node:assert/strict';
import {Vector3} from '../Studio/vendor/three.module.js';
import {makeGuide,defaultStyle,validateGuide,collectCards,validateProject} from '../HairLab/cards.js';
import {bakeCards,bakeLocks} from '../HairLab/groom-bake.js';
import {ownOBJ,ownNOM} from '../Studio/own-export.js';
import {buildPosedGLB} from '../Studio/posed-glb.js';
const g=makeGuide(11,'Crown',[[.015,1.71,.02],[.015,1.76,.06],[.015,1.75,.12],[.015,1.69,.17]],[0,1,0],{...defaultStyle(),width:.04,taper:.25});
const h=makeGuide(12,'Sides',g.points.map(p=>[p[0]+.06,p[1],p[2]]),[1,0,0],{...defaultStyle(),segments:10,tile:3});
const guides=[g,h];
function sample(g,width=.012,variation=.8){
 const root=g.points[0],sr=Array.from({length:16},(_,i)=>{
  const angle=2*Math.PI*i/16,points=Array.from({length:17},(_,j)=>{const u=j/16,r=width*(1-.76*u);return [root[0]+.018*u+r*Math.cos(angle),root[1]+.055*Math.sin(Math.PI*u)-.04*u+r*Math.sin(angle),root[2]+.17*u*variation]});
  return {guideId:g.id,group:g.group,points,colorFactor:i/16,flyaway:false}
 });sr.push({guideId:g.id,group:g.group,points:[root,[root[0]+.18,root[1]+.12,root[2]+.08]],flyaway:true});return sr
}
const strands=[...sample(g),...sample(h,.018,1)];
const cards=bakeCards(guides,strands);
assert.deepEqual(cards,bakeCards(guides,strands));
assert.equal(cards.length,guides.length);
assert.deepEqual(cards.map(g=>g.id),[11,12]);assert.deepEqual(cards.map(g=>g.points[0]),guides.map(g=>g.points[0]));
assert.equal(cards[1].tile,3);assert.notDeepEqual(cards[0].points,g.points);
assert(bakeCards(guides,[...sample(g,.005),...sample(h,.006)])[0].width<cards[0].width);
assert.deepEqual(cards,bakeCards(guides,strands.filter(s=>!s.flyaway)));
cards.forEach(validateGuide);const project={format:'PoseLab HairLab',version:1,head:null,guides:cards,hidden:[]};assert.deepEqual(validateProject(project),project);
const atlas=collectCards(cards,[],{atlas:true});assert(atlas.completeUV&&atlas.uvs.every(x=>x>=0&&x<=1));
// Full closed, consistently oriented topology; each vertex edge appears twice,
// once each direction. Every triangulated quad has two nonzero-area triangles.
function manifold(m){
 assert(m.positions.every(Number.isFinite)&&m.uvs.every(x=>x>=0&&x<=1));assert(m.uvIndices.every(i=>i>=0&&i<m.uvs.length/2));
 const edges=new Map(),p=i=>new Vector3().fromArray(m.positions,i*3),vols=Array(m.groups.length).fill(0);
 for(let i=0;i<m.faceOffsets.length-1;i++){
  const f=m.faceIndices.subarray(m.faceOffsets[i],m.faceOffsets[i+1]);assert.equal(f.length,4);assert.equal(new Set(f).size,4);
  for(let j=0;j<4;j++){const a=f[j],b=f[(j+1)%4],key=Math.min(a,b)+':'+Math.max(a,b),entry=edges.get(key)||[0,0];entry[0]++;entry[1]+=a<b?1:-1;edges.set(key,entry)}
  for(const [a,b,c] of [[f[0],f[1],f[2]],[f[0],f[2],f[3]]]){
   const x=p(a),y=p(b),z=p(c);assert(y.clone().sub(x).cross(z.clone().sub(x)).lengthSq()>1e-19,'degenerate quad triangle');
   const o=new Vector3(0,1.7,0);vols[m.faceGroups[i]]+=x.sub(o).dot(y.sub(o).cross(z.sub(o)))/6;
  }
 }
 for(const [edge,val] of edges)assert.deepEqual(val,[2,0],edge);
 assert(vols.every(v=>v>0),'inverted lock '+vols);
 return vols
}
const m=bakeLocks(guides,strands);assert.deepEqual(m,bakeLocks(guides,strands));
assert.equal(m.positions.length/3,2*((12+1)*8+2));assert.equal(m.faceOffsets.length-1,2*(12*8+8));assert.deepEqual(m.groups,['Sides','Crown']);const volumes=manifold(m);
for(const [i,guide] of [h,g].entries()){const rootCap=(i*((12+1)*8+2)+(12+1)*8)*3;assert(new Vector3().fromArray(m.positions,rootCap).distanceTo(new Vector3(...guide.points[0]))<1e-7)}
const narrow=bakeLocks(guides,[...sample(g,.005),...sample(h,.006)]);assert(manifold(narrow)[1]<volumes[1]);
const wide=bakeLocks(guides,strands,{sides:12,segments:20,widthScale:1.4,hidden:['Crown']});assert.deepEqual(wide.groups,['Sides']);manifold(wide);
const obj=new TextDecoder().decode(ownOBJ(m,m.positions));assert.equal((obj.match(/^f /gm)||[]).length,m.faceGroups.length);assert(obj.split('\n').filter(x=>x.startsWith('f ')).every(l=>l.split(' ').length===5));
const nom=ownNOM(m,m.positions),dv=new DataView(nom.buffer),n=JSON.parse(new TextDecoder().decode(nom.slice(72,72+Number(dv.getBigUint64(32,true))))).meshes[0];assert.equal(n.count_face,m.faceGroups.length);assert.equal(n.count_vertex,m.positions.length/3);assert.equal(n.count_uv,m.uvs.length/2);
const glb=buildPosedGLB(m,m.positions);assert.equal(glb.triangleCount,m.faceGroups.length*2);
assert.throws(()=>bakeLocks(guides,strands,{sides:7}));assert.throws(()=>bakeCards(guides,strands,{widthScale:Infinity}));assert.throws(()=>bakeCards(guides,[{guideId:99,points:[[0,0,0],[1,1,1]]}]));assert.throws(()=>bakeLocks(guides,strands,{hidden:['Crown','Sides']}));assert.deepEqual(bakeCards(guides,[]),guides);
manifold(bakeLocks(guides,[]));manifold(bakeLocks([g],[sample(g)[0]]));
console.log('PASS representative groom cards (root, identity, width/taper envelope, flyaway robustness, atlas and portable project); watertight oriented all-quad locks (volumes '+volumes.map(x=>x.toFixed(7))+'), complete seam UVs, actual NOM/OBJ/GLB exports.');
