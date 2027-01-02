// C9: 2D pattern geometry authoring and optional linked sewing constraints.
// All positions are real Muslin pattern millimetres. Nothing modifies solver
// mesh/UV topology directly.
const clone=x=>JSON.parse(JSON.stringify(x)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),key=(p,i)=>p+'|'+i;
export const CUSTOM_NAME='ClothLab custom pattern';
export const CUSTOM_LEGACY_NAME=CUSTOM_NAME+' · original wrap';
export const isCustomName=name=>name===CUSTOM_NAME||name===CUSTOM_LEGACY_NAME;
export const ROLES={front:'Front body',back:'Back body',sleeve_right:'Right sleeve',sleeve_left:'Left sleeve',skirt_front:'Front skirt',skirt_back:'Back skirt'};
export const ROLE_BOX={front:[-520,0,0,650],back:[0,0,520,650],sleeve_right:[550,0,1050,260],sleeve_left:[550,290,1050,550],skirt_front:[-550,-390,0,230],skirt_back:[0,-390,550,230]};
const bounds=pts=>[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))];
export const vertices=part=>[part.outline.start,...part.outline.segments.slice(0,-1).map(s=>s.to)];
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000);
const part=(p,id)=>{const q=p.pieces.find(x=>x.id===id);if(!q)throw Error('Pattern panel missing.');return q;};
const edge=(p,ref)=>{const [id,seam]=ref.split('|'),q=part(p,id),line=q.seam_lines.find(x=>x.id===seam);if(!line)throw Error('Pattern seam missing.');return [q,line]};
function at(a,s,t){const u=1-t;if(s.kind==='cubic')return [0,1].map(k=>u*u*u*a[k]+3*u*u*t*s.c1[k]+3*u*t*t*s.c2[k]+t*t*t*s.to[k]);if(s.kind==='quadratic')return [0,1].map(k=>u*u*a[k]+2*u*t*s.c1[k]+t*t*s.to[k]);return [0,1].map(k=>a[k]*u+s.to[k]*t);}
// The chord/control-polygon lengths bound Bezier arc length. Subdivide
// adaptively to a combined <0.01 mm bound (bounded recursion at cusps).
function arc(a,s){if(s.kind==='line')return dist(a,s.to);const pts=s.kind==='quadratic'?[a,s.c1,s.to]:[a,s.c1,s.c2,s.to];
 function measure(p,tol,depth){const chord=dist(p[0],p.at(-1)),poly=p.slice(1).reduce((sum,x,i)=>sum+dist(x,p[i]),0);if(poly-chord<tol||depth>=14)return (chord+poly)/2;let row=p,left=[p[0]],right=[p.at(-1)];while(row.length>1){row=row.slice(1).map((x,i)=>[(x[0]+row[i][0])/2,(x[1]+row[i][1])/2]);left.push(row[0]);right.unshift(row.at(-1));}return measure(left,tol/2,depth+1)+measure(right,tol/2,depth+1);}
 return measure(pts,.01,0);
}
export function seamLength(p,ref){const [q,line]=edge(p,ref),o=q.outline;let a=o.start,sum=0;for(const s of o.segments){if(line.segment_ids.includes(s.id))sum+=arc(a,s);a=s.to;}return sum;}
export function segmentLength(q,i){return arc(vertices(q)[i],q.outline.segments[i]);}
export function seamVertices(p,ref){const [q,line]=edge(p,ref),n=q.outline.segments.length,ids=new Set();q.outline.segments.forEach((s,i)=>{if(line.segment_ids.includes(s.id)){ids.add(key(q.id,i));ids.add(key(q.id,(i+1)%n));}});return [...ids];}
export function relation(p,ref){const s=p.sewing.find(s=>[s.a,s.b].some(x=>x.piece+'|'+x.seam===ref));if(!s)return null;const a=s.a.piece+'|'+s.a.seam,b=s.b.piece+'|'+s.b.seam;return {id:s.id,a,b,other:a===ref?b:a,ease:s.ease||0};}
const area=pts=>pts.reduce((sum,p,i)=>{const q=pts[(i+1)%pts.length];return sum+p[0]*q[1]-p[1]*q[0]},0)/2;
function crossing(a,b,c,d){const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b),on=(p,q,r)=>Math.abs(cross(p,q,r))<1e-6&&r[0]>=Math.min(p[0],q[0])-1e-6&&r[0]<=Math.max(p[0],q[0])+1e-6&&r[1]>=Math.min(p[1],q[1])-1e-6&&r[1]<=Math.max(p[1],q[1])+1e-6;return ab1*ab2<-1e-8&&cd1*cd2<-1e-8||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);}
export function simpleOutline(q){
 const pts=[];let a=q.outline.start;
 for(const s of q.outline.segments){const count=s.kind==='line'?1:16;for(let i=0;i<count;i++)pts.push(at(a,s,i/count));a=s.to;}
 if(pts.length<3||Math.abs(area(pts))<100)return false;
 for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];if(dist(a,b)<.01)return false;for(let j=i+2;j<pts.length;j++){if(i===0&&j===pts.length-1)continue;if(crossing(a,b,pts[j],pts[(j+1)%pts.length]))return false;}}
 return true;
}
export function blankPattern(){return {schema_version:1,name:CUSTOM_NAME,units:'mm',pieces:[],sewing:[],pins:[],tacks:[],pleats:[],trims:[],buttonholes:[]};}
export function customCopy(p){const q=clone(p);q.name=isCustomName(p.name)?p.name:p.name==='T-shirt on avatar'||p.name==='Sleeveless top'?CUSTOM_LEGACY_NAME:CUSTOM_NAME;return q;}
export function roleAllowed(p,role){return Object.hasOwn(ROLES,role)&&!p.pieces.some(x=>x.id===role)&&!p.pieces.some(x=>x.id.startsWith('skirt')!==role.startsWith('skirt'));}
export function rectanglePoints(role,width,height){
 if(!ROLES[role]||!Number.isFinite(width)||!Number.isFinite(height)||width<50||width>1200||height<50||height>1200)throw Error('Panel dimensions: 50–1200 mm.');
 const b=ROLE_BOX[role],cx=(b[0]+b[2])/2,top=b[3];return [[cx-width/2,top-height],[cx+width/2,top-height],[cx+width/2,top],[cx-width/2,top]];
}
export function mirrorHalf(role,points){
 const b=ROLE_BOX[role];if(!b||role.startsWith('sleeve')||points.length<3||points.length>17||points.some(p=>!validPoint(p)))throw Error('Draw 3–17 half-outline points for a torso or skirt panel.');
 const cx=(b[0]+b[2])/2,first=points[0],last=points.at(-1);
 if(Math.abs(first[0]-cx)>25||Math.abs(last[0]-cx)>25)throw Error('Start and end the half outline on its centreline.');
 const inside=points.slice(1,-1),side=Math.sign(inside[0][0]-cx);if(!side||inside.some(p=>(p[0]-cx)*side<2))throw Error('Keep intermediate points on one side of the centreline.');
 return [[cx,first[1]],...inside,[cx,last[1]],...inside.slice().reverse().map(([x,y])=>[2*cx-x,y])];
}
export function addPanel(p,role,pts){
 if(!roleAllowed(p,role))throw Error('Choose a free body placement in the same garment family.');
 if(!Array.isArray(pts)||pts.length<3||pts.length>32||pts.some(x=>!validPoint(x)))throw Error('Use 3–32 valid outline points.');
 const q=customCopy(p),points=clone(pts);if(area(points)<0)points.reverse();const b=bounds(points);if(b[2]-b[0]<30||b[3]-b[1]<30||b[2]-b[0]>1600||b[3]-b[1]>1600)throw Error('Panel must be 30–1600 mm wide and high.');
 const outline={start:points[0].slice(),closed:true,segments:points.map((_,i)=>({id:'edge-'+(i+1),kind:'line',to:points[(i+1)%points.length].slice()}))};
 const top=points.map((a,i)=>(a[1]+points[(i+1)%points.length][1])/2).reduce((best,y,i,arr)=>y>arr[best]?i:best,0);
 const seam_lines=outline.segments.map((s,i)=>({id:role.startsWith('skirt')&&i===top?'waist':s.id,name:role.startsWith('skirt')&&i===top?'Waist edge':'Edge '+(i+1),segment_ids:[s.id]}));
 // Waist pin creation in the shared pattern settings recognises this actual edge.
 if(role.startsWith('skirt')){const id=outline.segments[top].id;outline.segments[top].id='waist';seam_lines[top].segment_ids=['waist'];}
 const panel={id:role,name:ROLES[role],layer:0,outline,seam_lines,internal_lines:[]};
 if(!simpleOutline(panel))throw Error('Outline crosses itself or is too small. Redraw a simple closed panel.');
 q.pieces.push(panel);return q;
}
export function removePanel(p,role){const q=customCopy(p);if(!q.pieces.some(x=>x.id===role))throw Error('No panel selected.');q.pieces=q.pieces.filter(x=>x.id!==role);q.sewing=q.sewing.filter(s=>s.a.piece!==role&&s.b.piece!==role);for(const k of ['pins','tacks','pleats','trims','buttonholes'])q[k]=q[k].filter(x=>x.piece!==role);return q;}
export function duplicatePanel(p,from,to,mirror=false){
 if(!roleAllowed(p,to))throw Error('Choose an unused placement in the same family.');
 const q=customCopy(p),src=clone(part(p,from)),a=bounds(vertices(src)),b=ROLE_BOX[to],cx=(a[0]+a[2])/2,tx=(b[0]+b[2])/2,dy=b[3]-a[3];
 const fn=([x,y])=>[tx+(x-cx)*(mirror?-1:1),y+dy],mapPath=o=>{o.start=fn(o.start);for(const s of o.segments)for(const k of ['to','c1','c2','via'])if(s[k])s[k]=fn(s[k]);};
 mapPath(src.outline);for(const l of src.internal_lines||[]){if(l.path)mapPath(l.path);if(l.dart)for(const k of ['apex','leg_a','leg_b'])if(l.dart[k])l.dart[k]=fn(l.dart[k]);}
 // Mirroring reverses traversal; preserve all edge/seam IDs and handles.
 if(mirror){let prev=src.outline.start;const segments=src.outline.segments.map(s=>{const r={...s,to:prev};if(s.kind==='cubic'){r.c1=s.c2;r.c2=s.c1;}prev=s.to;return r;}).reverse();src.outline.segments=segments;src.outline.start=prev;}
 src.id=to;src.name=ROLES[to];q.pieces.push(src);return q;
}
function moveInPlace(q,i,next){
 const o=q.outline,s=o.segments,n=s.length,old=vertices(q)[i],delta=next.map((v,k)=>v-old[k]),move=(seg,k)=>{if(seg[k])seg[k]=seg[k].map((x,j)=>x+delta[j]);};
 if(i===0){o.start=next.slice();s[n-1].to=next.slice();}else s[i-1].to=next.slice();
 move(s[(i+n-1)%n],'c2');move(s[i],'c1');
 // A quadratic has one control point; endpoint motion shares it halfway.
 const before=s[(i+n-1)%n];if(before.kind==='quadratic')before.c1=before.c1.map((x,k)=>x+delta[k]/2);
 if(s[i].kind==='quadratic')s[i].c1=s[i].c1.map((x,k)=>x-delta[k]/2);
}
function point(p,k){const [id,i]=k.split('|');return vertices(part(p,id))[+i];}
function moveVar(p,g,dx,dy){for(const m of g.members){const [id,i]=m.k.split('|'),q=part(p,id),a=vertices(q)[+i];moveInPlace(q,+i,[a[0]+dx*m.sx,a[1]+dy]);}}
function variables(p,symmetry){
 const by=new Map(),groups=[];
 for(const q of p.pieces){const pts=vertices(q),b=bounds(pts),cx=(b[0]+b[2])/2;
  for(let i=0;i<pts.length;i++){
   const k=key(q.id,i);if(by.has(k))continue;let members=[{k,sx:1}],free=true,center=false;
   if(symmetry){
    const sleeve=q.id==='sleeve_left'||q.id==='sleeve_right',other=sleeve?p.pieces.find(x=>x.id===(q.id==='sleeve_left'?'sleeve_right':'sleeve_left')):null;
    if(other&&vertices(other).length===pts.length){const o=vertices(other),ob=bounds(o),cx0=(b[0]+b[2])/2,cx1=(ob[0]+ob[2])/2,find=(pt,sign)=>o.findIndex(t=>dist([t[0]-cx1,t[1]-ob[1]],[(pt[0]-cx0)*sign,pt[1]-b[1]])<1.5),same=pts.filter(pt=>find(pt,1)>=0).length,mirrored=pts.filter(pt=>find(pt,-1)>=0).length,sign=mirrored>same?-1:1,j=find(pts[i],sign);if(j>=0)members.push({k:key(other.id,j),sx:sign});else free=false;}
    else if(sleeve)free=false;
    else{const reflected=[2*cx-pts[i][0],pts[i][1]],j=pts.findIndex(v=>dist(v,reflected)<1.5);if(j===i){members[0].sx=0;center=true;}else if(j>=0)members.push({k:key(q.id,j),sx:-1});else free=false;}
   }
   const g={members,free,center};if(members.some(m=>by.has(m.k))){g.members=[{k,sx:1}];g.free=false;}
   groups.push(g);for(const m of g.members)by.set(m.k,g);
  }
 }
 return {by,groups};
}
function rows(p){return p.sewing.map(s=>{const a=s.a.piece+'|'+s.a.seam,b=s.b.piece+'|'+s.b.seam;return {id:s.id,a,b,d:seamLength(p,a)-seamLength(p,b),keys:[...seamVertices(p,a),...seamVertices(p,b)]}});}
function solve(p,ref,v,locked,targets){
 const diff=r=>seamLength(p,r.a)-(r.b?seamLength(p,r.b):0)-r.d;
 // Local projection on the two sewn curves, preserving existing ease
 // (difference in millimetres), with a fixed dragged point and mirror groups.
 let max=Infinity;
 for(let pass=0;pass<36;pass++){
  max=0;for(const r of targets){const error=diff(r);max=Math.max(max,Math.abs(error));if(Math.abs(error)<.035)continue;const gs=[...new Set(r.keys.map(k=>v.by.get(k)))].filter(g=>g?.free&&!locked.has(g)),grad=[];let den=0;
   for(const g of gs){const values=[];for(const [dx,dy] of [[.1,0],[0,.1]]){if(dx&&g.center){values.push(0);continue;}moveVar(p,g,dx,dy);const residual=diff(r);moveVar(p,g,-dx,-dy);values.push((residual-error)/.1);}grad.push([g,values]);den+=values[0]**2+values[1]**2;}
   if(den<1e-9)continue;const scalar=-error/den*.85;for(const [g,[x,y]] of grad)moveVar(p,g,Math.max(-15,Math.min(15,x*scalar)),Math.max(-15,Math.min(15,y*scalar)));
  }
  if(max<.08)break;
 }
 const residual=Math.max(0,...targets.map(r=>Math.abs(diff(r))));
 if(residual>.2)throw Error('Linked seams conflict at this point. Reduce the drag, or switch Link lengths off.');
 for(const q of p.pieces){if(!simpleOutline(q))throw Error('Linked edit would cross or collapse a panel.');const old=part(ref,q.id);if(vertices(q).some((a,i)=>dist(a,vertices(old)[i])>220))throw Error('Linked adjustment exceeds 220 mm. Use smaller edits.');}
 return residual;
}
export function editPoint(p,id,i,next,{symmetry=false,linked=false}={}){
 if(!validPoint(next))throw Error('Invalid outline point.');
 const q=clone(p),v=variables(p,symmetry),g=v.by.get(key(id,i));if(!g||!g.free)throw Error('No matching mirror point; turn symmetry off for asymmetric edits.');
 const m=g.members.find(x=>x.k===key(id,i)),a=point(p,m.k),dx=m.sx?(next[0]-a[0])/m.sx:0,dy=next[1]-a[1];moveVar(q,g,dx,dy);
 const residual=linked?solve(q,p,v,new Set([g]),rows(p)):0;
 if(!simpleOutline(part(q,id)))throw Error('Outline would cross or collapse.');
 return {pattern:q,residual,mirrored:g.members.length>1,center:g.center};
}
export function matchSeam(p,ref,{symmetry=false}={}){
 const rel=relation(p,ref);if(!rel)throw Error('Select a sewn seam first.');
 const q=clone(p),v=variables(p,symmetry),locked=new Set(seamVertices(p,ref).map(k=>v.by.get(k))),targets=rows(p);targets.find(r=>r.id===rel.id).d=0;
 const residual=solve(q,p,v,locked,targets);return {pattern:q,residual};
}
// Exact meaningful mm entry. Preserve all sewn deltas when linking is on,
// otherwise only the requested seam is constrained. Symmetry remains separate.
export function setSeamLength(p,ref,target,{symmetry=false,linked=false}={}){
 if(!Number.isFinite(target)||target<10||target>1800)throw Error('Seam length must be 10–1800 mm.');
 const q=clone(p),v=variables(p,symmetry),targets=linked?rows(p):[];
 targets.push({id:'requested-length',a:ref,b:null,d:target,keys:seamVertices(p,ref)});
 const residual=solve(q,p,v,new Set(),targets);return {pattern:q,residual};
}
function mirrorEdge(p,v,id,i){
 const n=vertices(part(p,id)).length,ks=[key(id,i),key(id,(i+1)%n)],groups=ks.map(k=>v.by.get(k));
 if(groups.some(g=>!g?.free))throw Error('Curve has no matching mirror edge. Turn symmetry off to edit it independently.');
 const partners=groups.map((g,j)=>g.members.find(m=>m.k!==ks[j])||g.center&&g.members[0]);
 if(partners.some(m=>!m))throw Error('Curve has no matching mirror edge. Turn symmetry off to edit it independently.');
 const [d0,a]=partners[0].k.split('|'),[d1,b]=partners[1].k.split('|');if(d0!==d1)throw Error('Mirror edge endpoints belong to different panels.');
 const m=vertices(part(p,d0)).length,forward=(+a+1)%m===+b,reverse=(+b+1)%m===+a;if(!forward&&!reverse)throw Error('No matching mirror edge connects these endpoints.');
 const j=groups.findIndex(g=>!g.center),source=j<0?null:groups[j].members.find(x=>x.k===ks[j]),sign=source?partners[j].sx/source.sx:-1,start=point(p,ks[0]),dest=point(p,partners[0].k),fn=([x,y])=>[dest[0]+(x-start[0])*sign,dest[1]+y-start[1]];
 return {id:d0,i:forward?+a:+b,reverse,fn};
}
export function editCurve(p,id,i,{control=null,next=null,straight=false,linked=false,symmetry=false}={}){
 const q=clone(p),a=part(q,id),s=a.outline.segments[i],start=vertices(a)[i];if(!s)throw Error('Select a valid edge.');
 const v=variables(p,symmetry),mirror=symmetry?mirrorEdge(p,v,id,i):null;
 if(straight){delete s.c1;delete s.c2;s.kind='line';}
 else if(control){if(!validPoint(next)||!s[control])throw Error('Invalid curve handle.');s[control]=next.slice();}
 else if(s.kind==='line'){const d=s.to.map((v,k)=>v-start[k]),l=Math.hypot(...d);if(l<1)throw Error('Edge too short.');const mid=[(start[0]+s.to[0])/2+d[1]/l*Math.min(25,l*.15),(start[1]+s.to[1])/2-d[0]/l*Math.min(25,l*.15)];s.kind='cubic';s.c1=start.map((x,k)=>x+(mid[k]-x)*2/3);s.c2=s.to.map((x,k)=>x+(mid[k]-x)*2/3);}
 if(mirror){const dest=part(q,mirror.id).outline.segments[mirror.i];if(straight){dest.kind='line';delete dest.c1;delete dest.c2;}else{const k=control&&mirror.reverse?(control==='c1'?'c2':'c1'):control;if(control&&dest===s){dest[k]=mirror.fn(s[control]);}
 else{const first=s.c1?.slice(),second=s.c2?.slice();dest.kind=s.kind;if(first)dest.c1=mirror.fn(mirror.reverse&&second?second:first);if(second)dest.c2=mirror.fn(mirror.reverse?first:second);}}}
 for(const panel of q.pieces)if(!simpleOutline(panel))throw Error('Curve would cross or collapse the panel.');
 const locked=new Set([v.by.get(key(id,i)),v.by.get(key(id,(i+1)%vertices(a).length))]);const residual=linked?solve(q,p,v,locked,rows(p)):0;return {pattern:q,residual};
}
