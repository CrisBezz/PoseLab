// The two originals are sourced from Muslin's actual template constructor.
// Skirt uses its ensemble skirt panels only, with explicit optional waist tethers.
import {blankPattern,isCustomName,ROLES,simpleOutline} from './pattern-author.js?v=C9.0';
export const GARMENTS={'tshirt-fitted':'Fitted T-shirt',tshirt:'Legacy T-shirt',skirt:'Pleated skirt',vest:'Sleeveless top','long-sleeve':'Elbow-sleeve top',tunic:'Sleeveless tunic','flared-skirt':'Flared skirt',custom:'Custom pattern'};
export const clone=x=>JSON.parse(JSON.stringify(x));
export const FITTED_NAME='ClothLab fitted T-shirt';
export const isShirt=kind=>['tshirt','tshirt-fitted','long-sleeve'].includes(kind);
export const isSkirt=kind=>['skirt','flared-skirt'].includes(kind);
export const isFitted=kind=>['tshirt-fitted','long-sleeve','tunic'].includes(kind);
// Calibrated actual torso cap half arc in the original neutral pattern: 240.7348mm.
// A 65mm rounded crown plus a 120mm underarm and tapered 320mm cuff
// replaces the legacy flat 518.4mm rectangle only for the new starter.
function fittedCap(p){
 const rise=65,cuff=160,side=120,arc=w=>{const a=[w,0],b=[w*.82,rise*.4],c=[w*.48,rise],d=[0,rise];let sum=0,last=a;for(let i=1;i<=200;i++){const t=i/200,q=[0,1].map(k=>(1-t)**3*a[k]+3*(1-t)**2*t*b[k]+3*(1-t)*t*t*c[k]+t**3*d[k]);sum+=Math.hypot(q[0]-last[0],q[1]-last[1]);last=q;}return sum;};let lo=50,hi=260;for(let i=0;i<25;i++){const w=(lo+hi)/2;if(arc(w)>240.735)hi=w;else lo=w;}const w=(lo+hi)/2;
 for(const part of p.pieces.filter(x=>x.id.startsWith('sleeve_'))){const cx=800,y=part.outline.start[1],top=y+side;part.outline.start=[cx-cuff,y];const [bottom,right,back,front,left]=part.outline.segments;bottom.to=[cx+cuff,y];right.to=[cx+w,top];Object.assign(back,{kind:'cubic',c1:[cx+w*.82,top+rise*.4],c2:[cx+w*.48,top+rise],to:[cx,top+rise]});Object.assign(front,{kind:'cubic',c1:[cx-w*.48,top+rise],c2:[cx-w*.82,top+rise*.4],to:[cx-w,top]});left.to=[cx-cuff,y];}
 p.name=FITTED_NAME;return p;
}
export function sleeveCuffMm(pattern){const cuffs=pattern.pieces.filter(x=>x.id.startsWith('sleeve_')).map(x=>{const a=x.outline.start,b=x.outline.segments[0].to;return Math.hypot(b[0]-a[0],b[1]-a[1]);});return cuffs.length?cuffs.reduce((a,b)=>a+b,0)/cuffs.length:null;}
export function garmentPattern(engine,kind){
 if(!GARMENTS[kind])throw Error('Unknown garment starter.');
 if(kind==='custom')return blankPattern();
 let p=engine.newPattern({template:isSkirt(kind)?'ensemble':'tshirt'});
 if(isSkirt(kind)){
  p.name='Pleated skirt';p.pieces=p.pieces.filter(x=>x.id.startsWith('skirt_'));
  p.sewing=p.sewing.filter(x=>x.id.startsWith('skirt-'));
  p.pins=[];p.tacks=[];p.pleats=p.pleats.filter(x=>x.piece.startsWith('skirt_'));p.trims=[];p.buttonholes=[];
 }
 // GNM neutral calibration: 8% wider real shirt panels and Fine spacing
 // eliminate the measured upper-arm centroid intrusions of the default.
 if(!isSkirt(kind))p=patternWithSettings(p,{width:1.08,length:1,waistPins:false});
 if(kind==='tshirt-fitted'||kind==='long-sleeve')p=fittedCap(p);
 if(kind==='vest'||kind==='tunic'){p.name=GARMENTS[kind];p.pieces=p.pieces.filter(x=>!x.id.startsWith('sleeve_'));p.sewing=p.sewing.filter(x=>!x.a.piece.startsWith('sleeve_')&&!x.b.piece.startsWith('sleeve_'));}
 if(kind==='long-sleeve'){
  p.name=GARMENTS[kind];
  for(const part of p.pieces.filter(x=>x.id.startsWith('sleeve_'))){
   const o=part.outline,y=o.start[1]-100;o.start=[650,y];o.segments[0].to=[950,y];o.segments.at(-1).to=o.start.slice();
  }
 }
 if(kind==='tunic'){
  for(const part of p.pieces){const o=part.outline,cx=(o.start[0]+o.segments[0].to[0])/2;
   o.start=[cx-300,-180];o.segments[0].to=[cx+300,-180];o.segments.at(-1).to=o.start.slice();
  }
 }
 if(kind==='flared-skirt'){
  p.name=GARMENTS[kind];
  for(const part of p.pieces){const o=part.outline,cx=(o.start[0]+o.segments[0].to[0])/2;
   o.start=[cx-330,-390];o.segments[0].to=[cx+330,-390];o.segments.at(-1).to=o.start.slice();
  }
 }
 // Give the widened pieces separate drawing space. Shape and seam
 // lengths are unchanged; translate internal marks and pleats together.
 if(kind==='tunic'||kind==='flared-skirt'){
  for(const part of p.pieces){
   const dx=(part.id.endsWith('front')?-1:1)*(kind==='tunic'?82:77),fn=([x,y])=>[x+dx,y];
   mapPath(part.outline,fn);for(const line of part.internal_lines){if(line.path)mapPath(line.path,fn);if(line.dart)for(const k of ['apex','leg_a','leg_b'])if(line.dart[k])line.dart[k]=fn(line.dart[k]);}
   for(const pleat of p.pleats.filter(x=>x.piece===part.id)){pleat.start=fn(pleat.start);pleat.end=fn(pleat.end);}
  }
 }
 return p;
}
function mapPath(path,fn){path.start=fn(path.start);for(const s of path.segments){s.to=fn(s.to);if(s.c1)s.c1=fn(s.c1);if(s.c2)s.c2=fn(s.c2);if(s.via)s.via=fn(s.via);}}
export function patternWithSettings(base,{width=1,length=1,cuff=1,waistPins=true}={}){
 if(!Number.isFinite(width)||width<.7||width>1.35||!Number.isFinite(length)||length<.65||length>1.4||!Number.isFinite(cuff)||cuff<.85||cuff>1.35)throw Error('Pattern fit outside supported range.');
 const p=clone(base), transforms=new Map();
 for(const part of p.pieces){
  const pts=[part.outline.start,...part.outline.segments.flatMap(s=>[s.to,...(s.c1?[s.c1]:[]),...(s.c2?[s.c2]:[])])];
  const lo=[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1]))],hi=[Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))],cx=(lo[0]+hi[0])/2,cy=hi[1];
  const fn=width===1&&length===1?([x,y])=>[x,y]:([x,y])=>[cx+(x-cx)*width,cy+(y-cy)*length];transforms.set(part.id,fn);
  mapPath(part.outline,fn);for(const line of part.internal_lines||[]){if(line.path)mapPath(line.path,fn);if(line.dart)for(const key of ['apex','leg_a','leg_b'])if(line.dart[key])line.dart[key]=fn(line.dart[key]);}
 }
 if(cuff!==1){
  for(const part of p.pieces.filter(x=>x.id.startsWith('sleeve_'))){const o=part.outline,b=o.segments[0],last=o.segments.at(-1);if(b.id!=='bottom'||last.id!=='left'||b.kind!=='line'||last.kind!=='line')throw Error('Cuff adjustment needs the original sleeve bottom/side structure.');const cx=(o.start[0]+b.to[0])/2;o.start[0]=cx+(o.start[0]-cx)*cuff;b.to[0]=cx+(b.to[0]-cx)*cuff;last.to=o.start.slice();}
 }
 for(const pin of p.pins||[]){const fn=transforms.get(pin.piece);if(pin.target.at)pin.target.at=fn(pin.target.at);}
 for(const pleat of p.pleats||[]){const fn=transforms.get(pleat.piece);pleat.start=fn(pleat.start);pleat.end=fn(pleat.end);pleat.width_mm*=width;pleat.depth_mm*=width;if(pleat.spacing_mm)pleat.spacing_mm*=width;}
 p.pins=p.pins.filter(x=>!x.id.startsWith('clothlab-waist-'));
 if(p.pieces.some(x=>x.id==='skirt_front')&&waistPins){
  for(const part of p.pieces.filter(x=>x.id.startsWith('skirt_'))){const k=part.outline.segments.findIndex(x=>x.id==='waist');if(k<0)continue;const a=k?part.outline.segments[k-1].to:part.outline.start,b=part.outline.segments[k].to;p.pins.push({id:'clothlab-waist-'+part.id,piece:part.id,target:{kind:'point',at:a.map((x,i)=>(x+b[i])/2)}});}
 }
 return p;
}
export function seamOptions(p){return p.pieces.flatMap(part=>(part.seam_lines||[]).map(line=>({value:part.id+'|'+line.id,label:part.name+' · '+line.name})));}
export function pairSeams(p,a,b,reverse=true){
 const [pieceA,seamA]=a.split('|'),[pieceB,seamB]=b.split('|');
 if(a===b||!seamOptions(p).some(x=>x.value===a)||!seamOptions(p).some(x=>x.value===b))throw Error('Choose two distinct pattern seams.');
 if(p.sewing.some(s=>[s.a,s.b].some(x=>x.piece+'|'+x.seam===a||x.piece+'|'+x.seam===b)))throw Error('Remove the existing seam relation before reusing an edge.');
 const q=clone(p);let i=1;while(q.sewing.some(s=>s.id==='clothlab-seam-'+i))i++;
 q.sewing.push({id:'clothlab-seam-'+i,name:'Custom seam '+i,a:{piece:pieceA,seam:seamA},b:{piece:pieceB,seam:seamB},reverse_b:!!reverse,stage:0});
 return q;
}
// Shared endpoints stay shared; move adjacent Bezier handles with the vertex.
// Interior dart/pleat edits are not inferred. Core validation runs before drape.
export function movePoint(p,piece,index,next){
 const q=clone(p),part=q.pieces.find(x=>x.id===piece);if(!part||!Array.isArray(next)||next.length!==2||next.some(x=>!Number.isFinite(x)||Math.abs(x)>10000))throw Error('Invalid pattern point.');
 const o=part.outline,s=o.segments,n=s.length;if(!Number.isInteger(index)||index<0||index>=n)throw Error('Invalid outline point.');
 const old=index===0?o.start:s[index-1].to,delta=[next[0]-old[0],next[1]-old[1]];
 const move=(seg,key)=>{if(seg[key])seg[key]=seg[key].map((x,i)=>x+delta[i]);};
 if(index===0){o.start=next.slice();s[n-1].to=next.slice();move(s[n-1],'c2');move(s[0],'c1');}
 else{s[index-1].to=next.slice();move(s[index-1],'c2');move(s[index],'c1');}
 return q;
}
export function pathD(o){
 let d='M '+o.start.join(' ');
 for(const s of o.segments){
  if(s.kind==='cubic'&&s.c1&&s.c2)d+=' C '+s.c1.join(' ')+' '+s.c2.join(' ')+' '+s.to.join(' ');
  else if(s.kind==='quadratic'&&s.c1)d+=' Q '+s.c1.join(' ')+' '+s.to.join(' ');
  else d+=' L '+s.to.join(' ');
 }
 return d+(o.closed?' Z':'');
}

// Reopen only the supported starter-family documents; no arbitrary template
// identity/placement inference, unknown attachments or unbounded pattern data.
export function portablePattern(value){
 if(!value||value.schema_version!==1||value.units!=='mm'||!Array.isArray(value.pieces)||!Array.isArray(value.sewing)||!Array.isArray(value.pins)||!Array.isArray(value.tacks)||!Array.isArray(value.pleats)||!Array.isArray(value.trims)||!Array.isArray(value.buttonholes))throw Error('Expected a ClothLab .muslin pattern.');
 const ids=value.pieces.map(p=>p.id).sort().join('|');
 const custom=isCustomName(value.name)&&value.pieces.length<=4&&new Set(value.pieces.map(p=>p.id)).size===value.pieces.length&&value.pieces.every(p=>Object.hasOwn(ROLES,p.id))&&!value.pieces.some(p=>p.id.startsWith('skirt')!==value.pieces[0]?.id.startsWith('skirt'));
 const kind=custom?'custom':ids==='back|front|sleeve_left|sleeve_right'?(value.name===FITTED_NAME?'tshirt-fitted':value.name===GARMENTS['long-sleeve']?'long-sleeve':'tshirt'):ids==='skirt_back|skirt_front'?(value.name===GARMENTS['flared-skirt']?'flared-skirt':'skirt'):ids==='back|front'?(value.name===GARMENTS.tunic?'tunic':'vest'):null;
 if(!kind||value.sewing.length>40||value.pins.length>8||value.pleats.length>20||value.tacks.length||value.trims.length||value.buttonholes.length)throw Error('Expected a saved starter or custom ClothLab pattern with supported placement roles.');
 const point=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000);
 for(const part of value.pieces){
  const o=part.outline;
  if(typeof part.name!=='string'||part.name.length>80||!o||o.closed!==true||!point(o.start)||!Array.isArray(o.segments)||o.segments.length<3||o.segments.length>48||o.segments.some(seg=>!['line','cubic','quadratic'].includes(seg.kind)||typeof seg.id!=='string'||!point(seg.to)||seg.c1&&!point(seg.c1)||seg.c2&&!point(seg.c2))||!Array.isArray(part.seam_lines)||part.seam_lines.length>48||!Array.isArray(part.internal_lines)||part.internal_lines.length>32)throw Error('Unsupported outline or panel geometry.');
  if(custom&&(o.segments.some(s=>!['line','cubic'].includes(s.kind)||s.kind==='cubic'&&(!point(s.c1)||!point(s.c2)))||o.segments.at(-1).to.some((x,k)=>Math.abs(x-o.start[k])>1e-6)||!simpleOutline(part)||new Set(o.segments.map(s=>s.id)).size!==o.segments.length||new Set(part.seam_lines.map(l=>l.id)).size!==part.seam_lines.length||part.seam_lines.some(l=>typeof l.id!=='string'||typeof l.name!=='string'||!Array.isArray(l.segment_ids)||!l.segment_ids.length||l.segment_ids.some(id=>!o.segments.some(s=>s.id===id)))))throw Error('Invalid custom panel outline/seam geometry.');
 }
 if(custom){const choices=new Set(seamOptions(value).map(s=>s.value)),used=new Set();for(const s of value.sewing){const a=s.a?.piece+'|'+s.a?.seam,b=s.b?.piece+'|'+s.b?.seam;if(a===b||!choices.has(a)||!choices.has(b)||used.has(a)||used.has(b))throw Error('Invalid or repeated custom sewing edge.');used.add(a);used.add(b);}}
 const waistPins=value.pins.some(x=>x.id?.startsWith('clothlab-waist-'));
 if(value.pins.some(x=>!x.id?.startsWith('clothlab-waist-')))throw Error('Unsupported pin type in saved pattern.');
 const base=clone(value);base.pins=[];
 return {kind,base,waistPins};
}
