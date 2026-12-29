// H12: bake actual sampled 3D fibres to the UV space of their source ribbons.
// Existing export/preview uses four shared, vertically oriented 256x512 tiles;
// this is a representative multi-guide projection, not a unique texture per card.
import {MAX_GUIDES,ribbon,validateGuide} from './cards.js?v=H19.0';
import {ATLAS_WIDTH,ATLAS_HEIGHT,TILE_COUNT,TILE_WIDTH,atlasUVs,tileFor,
 validateAppearance,validateImportedPixels,encodeAtlas} from './appearance.js?v=H4.0';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
const BUDGET=4096;
function hash(x){x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0}
function hashStrand(s,seed){
 let h=hash(seed^Math.imul(s.guideId,0x9e3779b1));
 if(Number.isInteger(s.index)&&s.index>=0)return hash(h^Math.imul(s.index+1,0x85ebca77));
 for(const p of s.points)for(const v of p)h=hash(h^Math.round(v*1e6));return h;
}
function rowsFor(g){
 const p=ribbon(g).positions,rows=[];
 for(let i=0;i<=g.segments;i++){
  const row=i*9,left=Array.from(p.subarray(row,row+3)),center=Array.from(p.subarray(row+3,row+6)),right=Array.from(p.subarray(row+6,row+9));
  rows.push({center,across:sub(right,left)});
 }
 return rows;
}
function nearestU(rows,p){
 let u=0,d2=Infinity;
 for(let j=0;j<rows.length-1;j++){
  const a=rows[j].center,b=rows[j+1].center,d=sub(b,a),q=sub(p,a),dd=dot(d,d);if(dd<1e-16)continue;
  const t=clamp(dot(q,d)/dd),r=sub(p,mix(a,b,t)),e=dot(r,r);
  if(e<d2){d2=e;u=(j+t)/(rows.length-1)}
 }
 return u;
}
function pointUV(rows,p,long){
 // Generated H6 paths carry the genuine longitudinal parameter, preventing
 // self-crossing or curly centreline ambiguity. Wider-than-card and longer
 // fibres are clipped by the rasterizer rather than artificially squeezed.
 const u=clamp(long),x=u*(rows.length-1),j=Math.min(rows.length-2,Math.floor(x)),t=x-j;
 const a=rows[j],b=rows[j+1],center=mix(a.center,b.center,t),across=mix(a.across,b.across,t),dd=dot(across,across);
 const q=sub(p,center),sideU=dd>1e-14?.5+dot(q,across)/dd:.5;
 return [sideU,long];
}
function prepare(guides,strands,seed){
 if(!Array.isArray(guides)||guides.length>MAX_GUIDES||!Array.isArray(strands)||strands.length>BUDGET)throw Error('Invalid groom atlas source or strand budget.');
 const map=new Map(),tiles=Array.from({length:TILE_COUNT},()=>[]);
 for(const raw of guides){const g=validateGuide(raw);if(map.has(g.id))throw Error('Duplicate guide identity.');map.set(g.id,{g,rows:null})}
 if(!map.size||!strands.length)throw Error('Generate at least one hair strand before baking textures.');
 for(const s of strands){
  if(!s||!map.has(s.guideId)||!Array.isArray(s.points)||s.points.length<2||s.points.length>64||!s.points.every(p=>Array.isArray(p)&&p.length===3&&p.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=10))||!Number.isFinite(s.colorFactor)||s.colorFactor<0||s.colorFactor>1||s.lengthFactor!==undefined&&(!Number.isFinite(s.lengthFactor)||s.lengthFactor<=0||s.lengthFactor>2))throw Error('Invalid generated fibre for atlas bake.');
  const card=map.get(s.guideId),tile=tileFor(card.g);
  tiles[tile].push({s,card,key:hashStrand(s,seed)});
 }
 for(const list of tiles)list.sort((a,b)=>a.key-b.key||a.s.guideId-b.s.guideId||(a.s.index??0)-(b.s.index??0));
 return tiles;
}
function clipLine(a,b,xlo,xhi,ylo,yhi){
 // Liang-Barsky clipping keeps extreme off-card curls/flyaways bounded.
 const dx=b[0]-a[0],dy=b[1]-a[1];let t0=0,t1=1;
 for(const [p,q] of [[-dx,a[0]-xlo],[dx,xhi-a[0]],[-dy,a[1]-ylo],[dy,yhi-a[1]]]){
  if(Math.abs(p)<1e-12){if(q<0)return null;continue}
  const t=q/p;if(p<0)t0=Math.max(t0,t);else t1=Math.min(t1,t);if(t0>t1)return null;
 }
 return [t0,t1];
}
/** Bake representative texture paths into the exact four-tile RGBA format.
 *  Does not mutate geometry, strand paths, options or existing appearance.
 *  Width is a texel radius at roots; individual strand tips taper naturally.
 */
export function bakeGroomAtlas(guides,strands,appearance,{width=1.6,maxPathsPerTile=128}={}){
 if(typeof width!=='number'||!Number.isFinite(width)||width<.5||width>4||!Number.isInteger(maxPathsPerTile)||maxPathsPerTile<1||maxPathsPerTile>256)throw Error('Invalid groom bake settings.');
 const a=validateAppearance(appearance),base=rgb(a.base),highlight=rgb(a.highlight),tiles=prepare(guides,strands,a.seed);
 const pixels=new Uint8ClampedArray(ATLAS_WIDTH*ATLAS_HEIGHT*4),results=[];
 // Same straight RGBA and RGB under transparency as original texture path,
 // important to avoid black fringes during linear texture filtering.
 for(let i=0;i<pixels.length;i+=4)pixels.set(base,i);
 const scratch=new Float32Array(TILE_WIDTH*ATLAS_HEIGHT),touched=[];
 let totalPaths=0,totalOutside=0;
 for(let tile=0;tile<TILE_COUNT;tile++){
  const entries=tiles[tile],chosen=entries.slice(0,maxPathsPerTile),tileOffset=tile*TILE_WIDTH;
  // Use the authoritative atlas mapper, not an independently guessed UV inset.
  const mapped=atlasUVs([0,1,1,0],tile),left=mapped[0]*ATLAS_WIDTH-tileOffset,top=(1-mapped[1])*ATLAS_HEIGHT,
    right=mapped[2]*ATLAS_WIDTH-tileOffset,bottom=(1-mapped[3])*ATLAS_HEIGHT;
  let paths=0,outside=0;
  for(const {s,card} of chosen){
   if(!card.rows)card.rows=rowsFor(card.g);
   const row=card.rows,count=s.points.length-1,known=Number.isFinite(s.lengthFactor);
   const projected=s.points.map((p,i)=>{
    const uv=pointUV(row,p,known?i/count*s.lengthFactor:nearestU(row,p));
    if(uv[0]<0||uv[0]>1||uv[1]<0||uv[1]>1)outside++;
    return [lerp(left,right,uv[0]),lerp(top,bottom,uv[1])];
   });
   let coverage=false;
   for(let j=0;j<count;j++){
    const p=projected[j],q=projected[j+1],clip=clipLine(p,q,left-width-1,right+width+1,top-width-1,bottom+width+1);
    if(!clip)continue;
    const dx=q[0]-p[0],dy=q[1]-p[1],d2=dx*dx+dy*dy,span=width+.8,
      x0=Math.max(Math.floor(left),Math.floor(Math.min(p[0]+dx*clip[0],p[0]+dx*clip[1])-span)),
      x1=Math.min(Math.ceil(right)-1,Math.ceil(Math.max(p[0]+dx*clip[0],p[0]+dx*clip[1])+span)),
      y0=Math.max(Math.floor(top),Math.floor(Math.min(p[1]+dy*clip[0],p[1]+dy*clip[1])-span)),
      y1=Math.min(Math.ceil(bottom)-1,Math.ceil(Math.max(p[1]+dy*clip[0],p[1]+dy*clip[1])+span));
    // Pixel-centred distance to actual projected segment with tapered tip.
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const px=x+.5,py=y+.5,local=d2>1e-12?clamp(((px-p[0])*dx+(py-p[1])*dy)/d2,clip[0],clip[1]):clip[0],
       prog=(j+local)/count,r=width*(s.flyaway?.62:1)*(1-.68*prog**4),
       d=Math.hypot(px-p[0]-dx*local,py-p[1]-dy*local),fade=clamp((1-prog)*38),
       alpha=clamp(r+.5-d)*fade*(s.flyaway?.8:1);
     if(alpha<=0)continue;
     const ix=y*TILE_WIDTH+x;if(!scratch[ix])touched.push(ix);
     scratch[ix]=Math.max(scratch[ix],alpha);coverage=true;
    }
   }
   if(coverage)paths++;
   // A fibre's segments overlap near joints; composite coverage once per
   // fibre, so segment subdivision cannot darken the raster artificially.
   const tint=clamp((.07+.86*s.colorFactor)*a.highlightStrength*(.73+.47*a.variation)),shade=lerp(.84,1.14,s.colorFactor);
   for(const i of touched){
    const y=Math.floor(i/TILE_WIDTH),x=i-y*TILE_WIDTH,alpha=scratch[i],dest=(y*ATLAS_WIDTH+tileOffset+x)*4,
      old=pixels[dest+3]/255,combined=alpha+old*(1-alpha),ratio=alpha/combined,
      t=clamp((y+.5-top)/(bottom-top)),light=lerp(.68,1,clamp(t*4))*(1+.12*t)*shade;
    for(let c=0;c<3;c++)pixels[dest+c]=lerp(pixels[dest+c],clamp(lerp(base[c],highlight[c],tint)*light,0,255),ratio);
    pixels[dest+3]=Math.round(combined*255);scratch[i]=0;
   }
   touched.length=0;
  }
  let opaque=0,cutout=0;
  for(let y=0;y<ATLAS_HEIGHT;y++)for(let x=0;x<TILE_WIDTH;x++){const alpha=pixels[(y*ATLAS_WIDTH+tileOffset+x)*4+3];if(alpha>191)opaque++;if(alpha/255>=a.cutoff)cutout++}
  results.push({tile,sourcePaths:entries.length,selectedPaths:chosen.length,paths,opaquePixels:opaque,cutoutPixels:cutout,clippedPoints:outside});
  totalPaths+=paths;totalOutside+=outside;
 }
 try{validateImportedPixels(pixels)}catch{throw Error('Groom texture is too sparse or opaque. Increase strand density / bake width, or use a more varied groom.')}
 const imported=encodeAtlas(pixels),bakedAppearance=validateAppearance({...a,preview:true,imported});
 return {pixels,appearance:bakedAppearance,stats:{tiles:results,sourcePaths:strands.length,projectedPaths:totalPaths,clippedPoints:totalOutside,
  opaquePixels:results.reduce((s,r)=>s+r.opaquePixels,0),cutoutPixels:results.reduce((s,r)=>s+r.cutoutPixels,0),width,maxPathsPerTile}};
}
