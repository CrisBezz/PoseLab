// H40: viewport-only, nested deterministic fibre draw budget. The authored
// guide and export engines are not involved. Three levels share one mesh;
// density changes never allocate/rebuild fibre or shadow geometry.
export const FIBRE_LOD_FRACTIONS=Object.freeze([.25,.5,1]);

// Fairly distribute each prefix across the guide families, including layers
// with different strand densities. Keep complete ribbons (never partial hair).
export function fibreLODOrder(strands){
 const counts=new Map();
 for(const s of strands)counts.set(s.guideId,(counts.get(s.guideId)??0)+1);
 const ordered=strands.slice().sort((a,b)=>a.index/counts.get(a.guideId)-b.index/counts.get(b.guideId)||a.guideId-b.guideId);
 const levels=FIBRE_LOD_FRACTIONS.map(fraction=>{
  const count=Math.min(ordered.length,Math.max(counts.size,Math.ceil(ordered.length*fraction)));
  let triangles=0,anchored=0;
  for(let i=0;i<count;i++){triangles+=(ordered[i].points.length-1)*2;if(ordered[i].rootAnchored)anchored++}
  return {count,triangles,anchored};
 });
 return {ordered,levels};
}

export function createFibreLOD(){
 let distance=2,performance=2,last=null,slow=0,fast=0,cool=0;
 return {
  get level(){return Math.min(distance,performance)},
  get distance(){return distance},
  get performance(){return performance},
  reset(){distance=performance=2;last=null;slow=fast=cool=0},
  idle(){last=null;slow=fast=0},
  // CSS-pixel projected head size, rather than camera eye distance (the
  // viewport is orthographic). Schmitt bands prevent zoom-boundary flicker.
  project(px){
   if(!Number.isFinite(px)||px<=0)return;
   if(distance===2&&px<340)distance=1;
   if(distance===1&&px<160)distance=0;
   if(distance===0&&px>210)distance=1;
   if(distance===1&&px>420)distance=2;
  },
  // Consecutive completed rendered frames only. Idle gaps, hidden tabs,
  // loading and explicit fixed-budget measurement do not enter the sample.
  frame(time){
   if(!Number.isFinite(time)){this.idle();return}
   if(last===null){last=time;return}
   const dt=time-last;last=time;
   if(dt<=0||dt>1000){slow=fast=0;return}
   if(cool>0){cool--;slow=fast=0;return}
   slow=dt>32?slow+1:0;
   fast=dt<19?fast+1:0;
   if(slow>=12&&performance>0){performance--;slow=fast=0;cool=24}
   else if(fast>=45&&performance<2&&performance<distance){performance++;slow=fast=0;cool=60}
  }
 };
}
export function applyFibreLOD(mesh,level){
 const lod=mesh?.userData?.fibreLOD;
 if(!lod)return false;
 const next=Math.max(0,Math.min(2,Math.round(level)));
 if(next===lod.level)return false;
 lod.level=next;mesh.geometry.setDrawRange(0,lod.levels[next].triangles*3);
 return true;
}
