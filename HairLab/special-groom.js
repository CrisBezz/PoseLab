// Original specialist guide geometry. All edits use the accepted HairLab
// guide/card/strand pipeline; no new guide type or proprietary Sisir data.
import * as T from '../Studio/vendor/three.module.js';
import {makeGuide,validateGuide,defaultStyle,MAX_GUIDES,MAX_POINTS,GROUPS,COLORS} from './cards.js?v=H19.0';
const V=p=>new T.Vector3(...p),A=v=>v.toArray(),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const finite=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const vec3=p=>Array.isArray(p)&&p.length===3&&p.every(x=>finite(x,-10,10));
function settings(value,lo,hi,label){
 if(!finite(value,lo,hi))throw Error('Invalid '+label+'.');return value
}
function checkedGuides(guides,min){
 if(!Array.isArray(guides)||guides.length<min||guides.length>MAX_GUIDES)throw Error('Choose '+min+' or more guides within the current group.');
 const result=guides.map(validateGuide);if(new Set(result.map(g=>g.id)).size!==result.length)throw Error('Duplicate guide identity.');return result
}
function sampledGuides(input,min){
 const guides=checkedGuides(input,min),curves=guides.map(g=>new T.CatmullRomCurve3(g.points.map(V),false,'centripetal'));
 const lengths=curves.map(c=>c.getLength());
 const average=lengths.reduce((s,x)=>s+x,0)/curves.length;
 if(!finite(average,.025,4))throw Error('Choose a coherent, longer group of guides first.');
 const at=(i,u)=>u<=0?V(guides[i].points[0]):u>=1?V(guides[i].points.at(-1)):curves[i].getPointAt(u);
 const mean=u=>{const p=new T.Vector3();for(let i=0;i<guides.length;i++)p.add(at(i,u));return p.divideScalar(guides.length)};
 return {guides,at,mean,average};
}
function newGuide(g,points,style={}){
 const p=[g.points[0].slice()];
 for(const v of points.slice(1)){const a=Array.isArray(v)?v:A(v);if(V(a).distanceTo(V(p.at(-1)))>.00001)p.push(a)}
 if(p.length<2||p.length>MAX_POINTS||!p.every(vec3))throw Error('The edited path is too extreme. Use less tightness or radius.');
 return validateGuide({...g,...style,points:p})
}
/**
 * Static tie profile: retain every guide's exact root and upper prefix.
 * Gather a chosen group of guides around the actual mean centreline,
 * tightening only a local broad band and softly relaxing toward the tips.
 * There is no extra accessory mesh and no collision simulation.
 */
export function tieGuides(input,{position=.42,tightness=.8}={}){
 settings(position,.20,.80,'tie position');settings(tightness,0,1,'tie tightness');
 const {guides,at,mean}=sampledGuides(input,2);
 if(!tightness)return guides;
 const count=36,lo=Math.max(.05,position-.26),tail=Math.min(.98,position+.42);
 const ts=Array.from({length:count+1},(_,i)=>i/count);
 // Exact neck sample even when the thumb-controlled fraction is not on grid.
 ts.push(position);ts.sort((a,b)=>a-b);
 const sample=ts.filter((u,i)=>!i||u-ts[i-1]>1e-8),centres=sample.map(mean);
 return guides.map((g,i)=>{
  const points=sample.map((u,j)=>{
   if(u===0)return V(g.points[0]);
   const original=at(i,u);
   let w=0;if(u>lo&&u<position)w=smooth((u-lo)/(position-lo));
   else if(u>=position)w=1-.72*smooth((u-position)/(tail-position));
   return original.lerp(centres[j],tightness*.92*w);
  });
  return newGuide(g,points)
 })
}
function tangentAt(mean,t){
 const a=mean(Math.max(0,t-.008)),b=mean(Math.min(1,t+.008)),v=b.sub(a);return v.lengthSq()>1e-12?v.normalize():null
}
function perpendicular(t,axis=new T.Vector3(1,0,0)){
 let x=axis.clone().addScaledVector(t,-axis.dot(t));if(x.lengthSq()<1e-6)x=new T.Vector3(0,0,1).addScaledVector(t,-t.z);
 if(x.lengthSq()<1e-6)x=new T.Vector3(0,1,0).addScaledVector(t,-t.y);
 return x.normalize()
}
/**
 * Plait the suffix of a coherent long guide group. Three bundles follow an
 * actual periodic crossing pattern, x=sin(q), depth=.72*sin(2q), with 120°
 * phase offsets. At pair crossing (equal x), opposite depth gives physical
 * alternating over/under; a triple helix alone would be a twist, not a braid.
 * Each guide retains its exact original root, group and id. The upper paths
 * stay unchanged until the smooth gathering transition. This is a static
 * visual construction, not a length-conserving braid simulator.
 */
export function braidGuides(input,{position=.35,turns=3,radius=.018}={}){
 settings(position,.20,.70,'braid position');settings(turns,1,5,'braid turns');settings(radius,.004,.04,'braid radius');
 if(!Number.isInteger(turns))throw Error('Braid turns must be a whole number.');
 const {guides,at,mean}=sampledGuides(input,3),start=mean(position),end=mean(1);
 const tangent=tangentAt(mean,position);
 if(!tangent||start.distanceTo(end)<.040)throw Error('Choose a longer group flowing in one direction for the braid.');
 const left=perpendicular(tangent);
 // Deterministic physical sorting keeps neighbouring hairs in the same bundle.
 const sorted=guides.map((g,i)=>({i,key:at(i,position).sub(start).dot(left)})).sort((a,b)=>a.key-b.key||guides[a.i].id-guides[b.i].id);
 const groups=[[],[],[]];sorted.forEach((v,k)=>groups[Math.min(2,Math.floor(k*3/sorted.length))].push(v.i));
 const assignment=new Map();groups.forEach((members,b)=>members.forEach((i,k)=>assignment.set(i,{b,k,n:members.length})));
 const prefixCount=Math.max(5,Math.round(18*position)),suffixCount=Math.min(MAX_POINTS-1-prefixCount,Math.max(24,turns*12));
 const braidFrames=[];let previous=tangent,side=left,pathLength=0,last=start;
 for(let k=0;k<=suffixCount;k++){
  const u=k/suffixCount,t=position+(1-position)*u,center=mean(t),tg=tangentAt(mean,t)||previous.clone();
  if(k){pathLength+=center.distanceTo(last);side.applyQuaternion(new T.Quaternion().setFromUnitVectors(previous,tg));side=perpendicular(tg,side)}
  braidFrames.push({center,side:side.clone(),depth:new T.Vector3().crossVectors(tg,side).normalize(),tangent:tg,u});
  previous=tg;last=center;
 }
 if(pathLength<.045)throw Error('The selected guide group is too short to plait.');
 // Bound radius by the available axial path so tight repeated crossings are
 // still sampled stably. No guarantee against neighbouring mesh collision.
 const r=Math.min(radius,pathLength/(turns*2.4));
 const pointAt=(frame,ass)=>{
  const u=frame.u,q=Math.PI*2*(turns*u+ass.b/3),taper=1-.55*smooth((u-.72)/.28);
  // lobe separation prevents three coincident curves; internal deterministic
  // sub-strand offsets preserve distinct hairs inside each of the 3 bundles.
  const sub=ass.n>1?(ass.k/(ass.n-1)-.5):0,deep=ass.n>1?((ass.k%2)-.5):0;
  return frame.center.clone().addScaledVector(frame.side,r*taper*(Math.sin(q)+.52*sub)).addScaledVector(frame.depth,r*taper*(.72*Math.sin(2*q)+.24*deep));
 };
 return guides.map((g,i)=>{
  const ass=assignment.get(i),gathered=pointAt(braidFrames[0],ass),offset=gathered.clone().sub(at(i,position)),points=[];
  for(let k=0;k<prefixCount;k++){
   const u=position*k/prefixCount,w=smooth((u-position*.48)/(position*.52));points.push(at(i,u).addScaledVector(offset,w));
  }
  for(const f of braidFrames)points.push(pointAt(f,ass));
  // Narrow editable strips inside the bundles, retaining the same guide root.
  const width=clamp(Math.min(g.width,r*(ass.n===1?.96:1.14)),.004,.12),taper=clamp(g.taper,.50,.72);
  return newGuide(g,points,{width,taper,segments:Math.min(40,Math.max(g.segments,turns*8)),arch:Math.min(g.arch,.24)})
 })
}

// Documented public Sisir DCC guide PLY contract (not native .sir):
// https://github.com/Rick-Barber/Sisir-Plugins/blob/main/plugins/common/sisir_ply.py
// Original implementation of the public data format, no reused Python code.
const UNIT={mm:.001,cm:.01,m:1};
const numToken=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const intToken=/^[+-]?\d+$/;
function textNumber(s){if(!numToken.test(s)||!Number.isFinite(Number(s)))throw Error('Invalid numeric PLY property.');return Number(s)}
function textInt(s){if(!intToken.test(s)||!Number.isSafeInteger(Number(s)))throw Error('Invalid integer PLY property.');return Number(s)}
const coord=x=>{const v=Math.fround(x);return (Math.abs(v)<5e-7?0:v).toFixed(6)};
function plyColor(hex){return [1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255).toFixed(6))}
export function exportGuidesPLY(input,{hidden=[],unit='m'}={}){
 const guides=checkedGuides(input,1);if(!Object.hasOwn(UNIT,unit))throw Error('Guide PLY units must be mm, cm or m.');
 if(!Array.isArray(hidden)||hidden.some(g=>!GROUPS.includes(g)))throw Error('Invalid visible guide groups.');
 const ordered=GROUPS.flatMap(group=>guides.filter(g=>g.group===group)),used=GROUPS.filter(group=>guides.some(g=>g.group===group));
 const rows=['ply','format ascii 1.0','comment sisir_unit '+unit];
 for(const group of used){const i=GROUPS.indexOf(group);rows.push('comment layer '+i+' "'+group+'" '+plyColor(COLORS[i]).join(' ')+' '+(hidden.includes(group)?0:1))}
 rows.push('element vertex '+ordered.reduce((s,g)=>s+g.points.length,0),'property float x','property float y','property float z','property uchar anchor','property int layer_id','property int curve_id','end_header');
 ordered.forEach((g,i)=>g.points.forEach((p,k)=>rows.push(p.map(x=>coord(x/UNIT[unit])).join(' ')+' '+(k===0?1:0)+' '+GROUPS.indexOf(g.group)+' '+i)));
 return rows.join('\n')+'\n'
}
/** Parse only the published Sisir guide PLY: explicit units and Y-up.
 * projectRoot(rootXYZ) must supply the current verified head projection
 * {point,normal}; roots >20mm off head fail, not silently relocated.
 * Unknown DCC layer names map to the chosen app group. Colour, visibility,
 * width, twist and UV are not encoded by this curve interchange contract;
 * the caller supplies current style defaults. All original paths are kept;
 * only a small rigid translation is applied when root needs snapping.
 */
export function parseGuidesPLY(text,{projectRoot,group='Crown',firstId=1,style=defaultStyle()}={}){
 if(typeof text!=='string'||text.length>8*1024*1024)throw Error('Guide PLY is missing or too large (8 MiB limit).');
 if(typeof projectRoot!=='function'||!GROUPS.includes(group)||!Number.isInteger(firstId)||firstId<1||firstId>Number.MAX_SAFE_INTEGER-MAX_GUIDES)throw Error('Choose a valid current scalp, group and guide id.');
 const lines=text.replace(/^\ufeff/,'').split(/\r?\n/).map(x=>x.trim());
 if(lines[0]!=='ply'||lines[1]!=='format ascii 1.0')throw Error('Only Sisir ASCII guide PLY is supported.');
 const layers=new Map(),props=[],expected=new Map([['x',['float','float32']],['y',['float','float32']],['z',['float','float32']],['anchor',['uchar','uint8']],['layer_id',['int','int32']],['curve_id',['int','int32']]]);
 let unit=null,count=null,headerEnd=-1;
 for(let i=2;i<Math.min(lines.length,2000);i++){
  const row=lines[i],part=row.split(/\s+/);
  if(row==='end_header'){headerEnd=i;break}
  if(part[0]==='comment'){
   if(part[1]==='sisir_unit'){if(part.length!==3||unit||!Object.hasOwn(UNIT,part[2]))throw Error('Guide PLY requires one valid mm/cm/m unit.');unit=part[2]}
   if(part[1]==='layer'){
    const m=row.match(/^comment layer\s+(\d+)\s+"([^"]*)"\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)\s+([01])$/);
    if(!m||layers.has(Number(m[1]))||!m.slice(3,6).every(x=>finite(textNumber(x),0,1)))throw Error('Invalid guide layer comment.');
    layers.set(textInt(m[1]),m[2]);
   }
   continue
  }
  if(part[0]==='element'){
   if(part.length!==3||part[1]!=='vertex'||count!==null)throw Error('Guide PLY must contain vertices only, not polygon mesh elements.');
   count=textInt(part[2]);if(count<2||count>MAX_GUIDES*MAX_POINTS)throw Error('Guide PLY vertex count exceeds editing limits.');
   continue
  }
  if(part[0]==='property'){
   if(count===null||part.length!==3||!expected.get(part[2])?.includes(part[1])||props.includes(part[2]))throw Error('Unsupported guide PLY property.');
   props.push(part[2]);continue
  }
  if(row)throw Error('Unsupported guide PLY header.');
 }
 if(headerEnd<0||!unit||count===null||props.length!==6)throw Error('Incomplete Sisir guide PLY header.');
 const rows=lines.slice(headerEnd+1).filter(Boolean);if(rows.length!==count)throw Error('Guide PLY vertex count does not match the file.');
 const curves=new Map(),index=k=>props.indexOf(k);
 let last=null;
 for(const row of rows){
  const p=row.split(/\s+/);if(p.length!==props.length)throw Error('Invalid guide PLY row.');
  const coord=['x','y','z'].map(k=>textNumber(p[index(k)])*UNIT[unit]),anchor=textInt(p[index('anchor')]),lid=textInt(p[index('layer_id')]),cid=textInt(p[index('curve_id')]);
  if(!vec3(coord)||![0,1].includes(anchor)||lid<0||cid<0||lid>0x7fffffff||cid>0x7fffffff)throw Error('Invalid guide vertex.');
  const key=lid+':'+cid;
  if(key!==last){
   if(curves.has(key)||anchor!==1)throw Error('Curves must be contiguous and begin with exactly one anchor.');
   if(curves.size>=MAX_GUIDES)throw Error('Guide count exceeds the '+MAX_GUIDES+' guide limit.');
   curves.set(key,{lid,points:[coord]});last=key
  }else{
   const c=curves.get(key);if(anchor!==0||c.points.length>=MAX_POINTS)throw Error('Curve exceeds 64 points or has duplicate anchors. Simplify the guide first.');
   c.points.push(coord)
  }
 }
 const result=[];
 for(const c of curves.values()){
  if(c.points.length<2)throw Error('Each curve needs at least two vertices.');
  const root=c.points[0],hit=projectRoot(root.slice());
  if(!hit||!vec3(hit.point)||!vec3(hit.normal)||V(hit.normal).length()<.5||V(hit.normal).length()>1.5)throw Error('Guide root could not be anchored to this head.');
  const delta=V(hit.point).sub(V(root)),distance=delta.length();
  if(distance>.02)throw Error('A guide root is too far from the current scalp. Align the source head first.');
  const points=distance<=.004?c.points:c.points.map(p=>A(V(p).add(delta)));
  const named=layers.get(c.lid),dest=GROUPS.includes(named)?named:group;
  result.push(makeGuide(firstId+result.length,dest,points,hit.normal,style));
 }
 return result
}
