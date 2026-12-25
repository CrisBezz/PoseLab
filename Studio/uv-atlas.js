// Repack existing GNM UV charts without changing a geometric corner or
// parameterizing the surface again. Connectivity uses matching geometry AND
// UV endpoints along an edge, not just equal coordinates (stacked charts).
const EPS=1e-10;
export const ATLAS_GUTTER=4/2048; // padding per chart at an example 2K map
function splitFree(f,u){
 if(u.x>=f.x+f.w-EPS||u.x+u.w<=f.x+EPS||u.y>=f.y+f.h-EPS||u.y+u.h<=f.y+EPS)return [f];
 const out=[];
 if(u.x>f.x+EPS)out.push({x:f.x,y:f.y,w:u.x-f.x,h:f.h});
 if(u.x+u.w<f.x+f.w-EPS)out.push({x:u.x+u.w,y:f.y,w:f.x+f.w-u.x-u.w,h:f.h});
 if(u.y>f.y+EPS)out.push({x:f.x,y:f.y,w:f.w,h:u.y-f.y});
 if(u.y+u.h<f.y+f.h-EPS)out.push({x:f.x,y:u.y+u.h,w:f.w,h:f.y+f.h-u.y-u.h});
 return out;
}
function contains(a,b){return a.x<=b.x+EPS&&a.y<=b.y+EPS&&a.x+a.w>=b.x+b.w-EPS&&a.y+a.h>=b.y+b.h-EPS}
function pack(charts,scale,pad,sort){
 let free=[{x:0,y:0,w:1,h:1}],placements=new Array(charts.length);
 for(const c of [...charts].sort(sort)){
  const w=c.width*scale+2*pad,h=c.height*scale+2*pad;
  let best=null;
  for(const f of free){
   if(w>f.w+EPS||h>f.h+EPS)continue;
   const a=Math.min(f.w-w,f.h-h),b=Math.max(f.w-w,f.h-h);
   if(!best||a<best.a-EPS||Math.abs(a-best.a)<=EPS&&(b<best.b-EPS||Math.abs(b-best.b)<=EPS&&(f.y<best.y-EPS||Math.abs(f.y-best.y)<=EPS&&f.x<best.x)))best={x:f.x,y:f.y,w,h,a,b};
  }
  if(!best)return null;
  placements[c.id]={x:best.x+pad,y:best.y+pad};
  const next=free.flatMap(f=>splitFree(f,best));
  free=next.filter((f,i)=>!next.some((g,j)=>i!==j&&contains(g,f)&&(!contains(f,g)||j<i)));
 }
 return placements;
}
export function sourceUVCharts({quads,uvs,uvFaces}){
 if(!quads||!uvs||!uvFaces||quads.length%4||quads.length!==uvFaces.length||uvs.length%2||!uvs.every(Number.isFinite))throw Error('Invalid canonical UV arrays.');
 const count=quads.length/4,parents=new Int32Array(count),edges=new Map();
 for(let i=0;i<count;i++)parents[i]=i;
 function find(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}return i}
 for(let i=0;i<count;i++){
  const j=i*4;
  for(let e=0;e<4;e++){
   const a=j+e,b=j+(e+1)%4,ua=uvFaces[a],ub=uvFaces[b];
   if(ua>=uvs.length/2||ub>=uvs.length/2||ua<0||ub<0)throw Error('UV face index out of range.');
   const ka=quads[a]+':'+ua,kb=quads[b]+':'+ub,key=ka<kb?ka+'|'+kb:kb+'|'+ka;
   if(edges.has(key)){const r=find(i),s=find(edges.get(key));if(r!==s)parents[Math.max(r,s)]=Math.min(r,s)}
   else edges.set(key,i);
  }
 }
 const ids=new Uint16Array(count),lookup=new Map(),charts=[];
 for(let i=0;i<count;i++){
  const root=find(i);
  if(!lookup.has(root)){let id=charts.length;if(id>=65535)throw Error('Too many UV charts.');lookup.set(root,id);charts.push({id,minU:Infinity,minV:Infinity,maxU:-Infinity,maxV:-Infinity,faceCount:0})}
  const id=lookup.get(root),c=charts[id];ids[i]=id;c.faceCount++;
  for(let k=i*4;k<i*4+4;k++){const n=uvFaces[k]*2,u=uvs[n],v=uvs[n+1];c.minU=Math.min(c.minU,u);c.minV=Math.min(c.minV,v);c.maxU=Math.max(c.maxU,u);c.maxV=Math.max(c.maxV,v)}
 }
 for(const c of charts){c.width=c.maxU-c.minU;c.height=c.maxV-c.minV;if(c.width<=0||c.height<=0)throw Error('Degenerate UV chart.')}
 return {ids,charts};
}
// Only the canonical GNM body is repacked in this build. Imported user mesh
// UVs, including intentional overlapping or tiled UVs, stay untouched.
export function buildGNMAtlas(top,referenceVertices,pad=ATLAS_GUTTER){
 const {ids,charts}=sourceUVCharts(top);
 // GNM normalizes charts independently (an eyeball can occupy an entire
 // square). Normalize the average neutral-surface texel density before
 // packing. Every chart receives only a uniform scale and translation.
 if(!referenceVertices||referenceVertices.length%3||!referenceVertices.every(Number.isFinite)||top.quads.some(v=>v*3+2>=referenceVertices.length))throw Error('Canonical neutral geometry required for UV atlas.');
 const surface=(ia,ib,ic)=>{
  const v=referenceVertices,a=ia*3,b=ib*3,c=ic*3;
  const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],u=v[c]-v[a],w=v[c+1]-v[a+1],t=v[c+2]-v[a+2];
  return Math.hypot(y*t-z*w,z*u-x*t,x*w-y*u)/2;
 };
 for(const c of charts){c.area3=0;c.areaUV=0}
 for(let face=0;face<ids.length;face++){
  const c=charts[ids[face]],i=face*4,g=top.quads;
  c.area3+=surface(g[i],g[i+1],g[i+2])+surface(g[i],g[i+2],g[i+3]);
  let a=0;
  for(let k=0;k<4;k++){const u=top.uvFaces[i+k]*2,v=top.uvFaces[i+(k+1)%4]*2;a+=top.uvs[u]*top.uvs[v+1]-top.uvs[u+1]*top.uvs[v]}
  c.areaUV+=Math.abs(a)/2;
 }
 for(const c of charts){
  if(c.area3<=0||c.areaUV<=0)throw Error('Degenerate neutral chart area.');
  c.densityScale=Math.sqrt(c.area3/c.areaUV);
  c.width*=c.densityScale;c.height*=c.densityScale;
 }
 const sorts=[
  (a,b)=>Math.max(b.width,b.height)-Math.max(a.width,a.height)||b.width*b.height-a.width*a.height||a.id-b.id,
  (a,b)=>b.width*b.height-a.width*a.height||a.id-b.id,
  (a,b)=>b.height-a.height||b.width-a.width||a.id-b.id,
  (a,b)=>b.width-a.width||b.height-a.height||a.id-b.id,
 ];
 let best=null;
 for(const sort of sorts){
  let lo=0,hi=1/Math.max(...charts.flatMap(c=>[c.width,c.height])),good=pack(charts,0,pad,sort);
  if(!good)continue;
  for(let i=0;i<23;i++){const mid=(lo+hi)/2,result=pack(charts,mid,pad,sort);if(result){lo=mid;good=result}else hi=mid}
  if(!best||lo>best.scale)best={scale:lo,placements:good};
 }
 if(!best||best.scale<.001)throw Error('Canonical UV packing failed.');
 // Reuse original indexed UV corners inside every island. A coincident UV
 // index belonging to distinct charts gets its own independent atlas index.
 const uv=[],uvFaces=new Uint32Array(top.uvFaces.length),maps=charts.map(()=>new Map());
 for(let face=0;face<ids.length;face++){
  const id=ids[face],c=charts[id],m=maps[id],p=best.placements[id];
  for(let k=face*4;k<face*4+4;k++){
   const source=top.uvFaces[k];
   if(!m.has(source)){const i=source*2;m.set(source,uv.length/2);uv.push(p.x+(top.uvs[i]-c.minU)*c.densityScale*best.scale,p.y+(top.uvs[i+1]-c.minV)*c.densityScale*best.scale)}
   uvFaces[k]=m.get(source);
  }
 }
 const uvs=Float32Array.from(uv);
 if(uvs.some(v=>!Number.isFinite(v)||v<0||v>1))throw Error('Packed UV coordinates outside the atlas.');
 const rects=charts.map(c=>({id:c.id,x:best.placements[c.id].x,y:best.placements[c.id].y,w:c.width*best.scale,h:c.height*best.scale}));
 for(let i=0;i<rects.length;i++)for(let j=0;j<i;j++){const a=rects[i],b=rects[j];if(a.x<b.x+b.w-EPS&&b.x<a.x+a.w-EPS&&a.y<b.y+b.h-EPS&&b.y<a.y+a.h-EPS)throw Error('UV chart boxes overlap.')}
 return {quads:top.quads,uvs,uvFaces,ids,charts,rects,scale:best.scale,pad};
}
export function uvBounds(uvs){
 if(!uvs.length)return null;
 let minU=Infinity,minV=Infinity,maxU=-Infinity,maxV=-Infinity;
 for(let i=0;i<uvs.length;i+=2){minU=Math.min(minU,uvs[i]);minV=Math.min(minV,uvs[i+1]);maxU=Math.max(maxU,uvs[i]);maxV=Math.max(maxV,uvs[i+1])}
 return {minU,minV,maxU,maxV,tiled:minU<0||minV<0||maxU>1||maxV>1};
}
// A wire guide of the actual selected export UVs, not an auto unwrap.
export function drawUVLayout(canvas,top,ids,{transparent=false}={}){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,colors=['#8fc9e9','#eab16e','#94d3a2','#cc9de6','#f28c94','#7cd8d4','#e4d37f'];
 ctx.clearRect(0,0,w,h);if(!transparent){ctx.fillStyle='#171e28';ctx.fillRect(0,0,w,h)}
 const n=top.uvFaces.length/4,byChart=new Map();
 for(let f=0;f<n;f++){const id=ids[f];if(!byChart.has(id))byChart.set(id,[]);byChart.get(id).push(f)}
 ctx.lineWidth=transparent?Math.max(.8,w/2048):.46;
 for(const [id,faces] of byChart){
  ctx.strokeStyle=transparent?'#111111':colors[id%colors.length];ctx.beginPath();
  for(const f of faces){for(let k=0;k<4;k++){const i=top.uvFaces[f*4+k]*2,x=top.uvs[i]*w,y=(1-top.uvs[i+1])*h;if(k===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.closePath()}
  ctx.stroke();
 }
}
