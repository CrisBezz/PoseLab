// Optional anatomical silhouette intervals for separated limb/torso regions.
// Image evidence comes only from visible gaps, and predicted regions come
// from verified GNM skin influence ownership (not guessed vertex positions).
import {alignmentForMask} from './physique-alignment.js?v=P60.0';
const GROUPS=['torso','rightArm','leftArm','rightLeg','leftLeg'];
export function frontRegionConstraints(m,rows,guides=null){
 const out=[],{height:h,center:c,soleY}=alignmentForMask(m,guides);
 for(let i=0;i<rows.length;i++){
  const t=rows[i],y=Math.max(m.y0,Math.min(m.y1,Math.floor(soleY-t*h))),runs=[];
  let start=-1;for(let x=m.x0;x<=m.x1+1;x++){const inside=x<=m.x1&&m.mask[y*m.w+x];if(inside&&start<0)start=x;if(!inside&&start>=0){if(x-start>=h*.009)runs.push([start,x]);start=-1}}
  let groups=null;
  // In front view x<0 is the character's right side.
  if(t>.51&&t<.81&&runs.length===3&&runs[1][0]<=c&&runs[1][1]>=c&&runs[1][0]-runs[0][1]>h*.006&&runs[2][0]-runs[1][1]>h*.006)groups=['rightArm','torso','leftArm'];
  if(t>.09&&t<.48&&runs.length===2&&runs[0][1]<=c&&runs[1][0]>=c&&runs[1][0]-runs[0][1]>h*.006)groups=['rightLeg','leftLeg'];
  if(groups)for(let j=0;j<groups.length;j++)out.push({row:i,group:groups[j],lo:(runs[j][0]-c)/h,hi:(runs[j][1]-c)/h});
 }
 return out;
}
function groupFor(n){
 if(/^right_(shoulder|arm|elbow|hand)/.test(n))return 'rightArm';
 if(/^left_(shoulder|arm|elbow|hand)/.test(n))return 'leftArm';
 if(/^right_(leg|knee|foot|toe)/.test(n))return 'rightLeg';
 if(/^left_(leg|knee|foot|toe)/.test(n))return 'leftLeg';
 return 'torso';
}
const cache=new WeakMap();
export function regionTriangles(s){
 if(cache.has(s))return cache.get(s);
 const groups=Object.fromEntries(GROUPS.map(g=>[g,[]])),groupIds=s.jointNames.map(n=>GROUPS.indexOf(groupFor(n))),vertWeights=new Float32Array(s.numVertices*GROUPS.length);
 for(let i=0;i<s.numVertices;i++)for(let k=0;k<5;k++){const j=s.rigCtrlIdx[s.sparseJ[i*5+k]],g=groupIds[j];vertWeights[i*GROUPS.length+g]+=s.sparseW[i*5+k]}
 const tri=s.visibleTriangles;
 for(let i=0;i<tri.length;i+=3){const a=tri[i],b=tri[i+1],c=tri[i+2];let g=0,best=-1;for(let k=0;k<GROUPS.length;k++){let sum=vertWeights[a*GROUPS.length+k]+vertWeights[b*GROUPS.length+k]+vertWeights[c*GROUPS.length+k];if(sum>best){best=sum;g=k}}groups[GROUPS[g]].push(a,b,c)}
 for(const g of GROUPS)groups[g]=Uint16Array.from(groups[g]);cache.set(s,groups);return groups;
}
export function projectedRegionFeatures(s,v,constraints,angle,project){
 if(!constraints.length)return [];
 const tris=regionTriangles(s),needed=new Set(constraints.map(x=>x.group)),projection={};
 for(const g of needed)projection[g]=project(v,tris[g],angle);
 return constraints.flatMap(c=>projection[c.group].slice(c.row*3,c.row*3+2));
}
export function validRegionConstraints(c,rows){
 return Array.isArray(c)&&c.length<=rows.length*3&&c.every(x=>Number.isInteger(x.row)&&x.row>=0&&x.row<rows.length&&GROUPS.includes(x.group)&&Number.isFinite(x.lo)&&Number.isFinite(x.hi)&&x.lo<x.hi&&Math.abs(x.lo)<1&&Math.abs(x.hi)<1);
}
