// H12: bake actual sampled 3D fibres to the UV space of their source ribbons.
// Original four-band raster and H45 non-overlapping custom rectangles share the
// exact projected-segment kernel. Identical assignments share a representative
// texture; no attempt to create unique UVs or textures per card.
import {MAX_GUIDES,ribbon,validateGuide} from './cards.js?v=H19.0';
import {ATLAS_WIDTH,ATLAS_HEIGHT,TILE_COUNT,TILE_WIDTH,atlasUVs,tileFor,
 validateAppearance,validateImportedPixels,encodeAtlas} from './appearance.js?v=H4.0';
import {validateCardUVRegions,cardAtlasUVs} from './card-materials.js?v=H43.0';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a);return n>1e-12?a.map(x=>x/n):[0,0,1]};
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
 const normal=unit(cross(across,sub(b.center,a.center)));
 return [sideU,long,dot(q,normal),Math.sqrt(dd)];
}
function prepare(guides,strands,seed,rawRegions){
 if(!Array.isArray(guides)||guides.length>MAX_GUIDES||!Array.isArray(strands)||strands.length>BUDGET)throw Error('Invalid groom atlas source or strand budget.');
 const map=new Map(),layoutMap=new Map();
 const regions=validateCardUVRegions(rawRegions,guides),custom=Object.keys(regions).length>0;
 function band(tile){return {key:'band:'+tile,tile,rect:[tile*TILE_WIDTH,0,(tile+1)*TILE_WIDTH,ATLAS_HEIGHT],mapped:atlasUVs([0,1,1,0],tile),entries:[]}}
 if(!custom)for(let tile=0;tile<TILE_COUNT;tile++){const l=band(tile);layoutMap.set(l.key,l)}
 for(const raw of guides){
  const g=validateGuide(raw);if(map.has(g.id))throw Error('Duplicate guide identity.');
  const r=regions[g.id],tile=tileFor(g),key=r?'rect:'+r.join(','):'band:'+tile;
  let layout=layoutMap.get(key);
  if(!layout){layout=r?{key,tile:null,rect:r,mapped:cardAtlasUVs([0,1,1,0],g,regions),entries:[]}:band(tile);layoutMap.set(key,layout);}
  map.set(g.id,{g,rows:null,layout});
 }
 const layouts=[...layoutMap.values()];
 if(custom){
  if(layouts.length>64)throw Error('Groom atlas supports up to 64 distinct UV regions. Share identical rectangles or use atlas bands.');
  // Treat each occupied legacy band as reserved including its transparent
  // gutter; different UV mappers in one overlapping area would be ambiguous.
  for(let i=0;i<layouts.length;i++)for(let j=0;j<i;j++){
   const a=layouts[i].rect,b=layouts[j].rect;
   if(a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3])throw Error('Overlapping different UV regions. Move/resize the custom rectangle away from occupied bands or use the exact same custom rectangle.');
  }
  layouts.sort((a,b)=>a.rect[0]-b.rect[0]||a.rect[1]-b.rect[1]||a.rect[2]-b.rect[2]||a.rect[3]-b.rect[3]);
 }
 if(!map.size||!strands.length)throw Error('Generate at least one hair strand before baking textures.');
 for(const s of strands){
  if(!s||!map.has(s.guideId)||!Array.isArray(s.points)||s.points.length<2||s.points.length>64||!s.points.every(p=>Array.isArray(p)&&p.length===3&&p.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=10))||!Number.isFinite(s.colorFactor)||s.colorFactor<0||s.colorFactor>1||s.lengthFactor!==undefined&&(!Number.isFinite(s.lengthFactor)||s.lengthFactor<=0||s.lengthFactor>2))throw Error('Invalid generated fibre for atlas bake.');
  const card=map.get(s.guideId);card.layout.entries.push({s,card,key:hashStrand(s,seed)});
 }
 for(const l of layouts)l.entries.sort((a,b)=>a.key-b.key||a.s.guideId-b.s.guideId||(a.s.index??0)-(b.s.index??0));
 return {layouts,custom};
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
export function bakeGroomAtlas(guides,strands,appearance,{width=1.6,maxPathsPerTile=128,detailMaps=false,regions={}}={}){
 if(typeof width!=='number'||!Number.isFinite(width)||width<.5||width>4||!Number.isInteger(maxPathsPerTile)||maxPathsPerTile<1||maxPathsPerTile>256)throw Error('Invalid groom bake settings.');
 const a=validateAppearance(appearance),base=rgb(a.base),highlight=rgb(a.highlight),{layouts,custom}=prepare(guides,strands,a.seed,regions);
 const pixels=new Uint8ClampedArray(ATLAS_WIDTH*ATLAS_HEIGHT*4),results=[];
 // Same straight RGBA and RGB under transparency as original texture path,
 // important to avoid black fringes during linear texture filtering.
 for(let i=0;i<pixels.length;i+=4)pixels.set(base,i);
 const scratchSize=Math.max(...layouts.map(l=>(l.rect[2]-l.rect[0])*(l.rect[3]-l.rect[1]))),scratch=new Float32Array(scratchSize),touched=[];
 const pathLimit=custom?Math.min(maxPathsPerTile,Math.floor(1024/layouts.length)):maxPathsPerTile;
 let totalPaths=0,totalOutside=0;
 // Optional detail maps share the exact same deterministic paths / alpha coverage.
 const heights=detailMaps?new Float32Array(ATLAS_WIDTH*ATLAS_HEIGHT).fill(-Infinity):null,
       overlap=detailMaps?new Float32Array(ATLAS_WIDTH*ATLAS_HEIGHT):null,
       fibreHeight=detailMaps?new Float32Array(scratchSize).fill(-Infinity):null;

 for(const layout of layouts){
  const {tile,rect,mapped,entries}=layout,chosen=entries.slice(0,pathLimit),[xOffset,yOffset,xEnd,yEnd]=rect,regionW=xEnd-xOffset,regionH=yEnd-yOffset;
  // Same authoritative band/rectangle UV mappers used by actual card exports.
  const left=mapped[0]*ATLAS_WIDTH-xOffset,top=(1-mapped[1])*ATLAS_HEIGHT-yOffset,
    right=mapped[2]*ATLAS_WIDTH-xOffset,bottom=(1-mapped[3])*ATLAS_HEIGHT-yOffset;
  let paths=0,outside=0;
  for(const {s,card} of chosen){
   if(!card.rows)card.rows=rowsFor(card.g);
   const row=card.rows,count=s.points.length-1,known=Number.isFinite(s.lengthFactor);
   const projected=s.points.map((p,i)=>{
    const uv=pointUV(row,p,known?i/count*s.lengthFactor:nearestU(row,p));
    if(uv[0]<0||uv[0]>1||uv[1]<0||uv[1]>1)outside++;
    return [lerp(left,right,uv[0]),lerp(top,bottom,uv[1]),uv[2],uv[3]];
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
     const ix=y*regionW+x;if(!scratch[ix])touched.push(ix);
     scratch[ix]=Math.max(scratch[ix],alpha);coverage=true;
     if(detailMaps){
      // Signed height measured from ribbon centre, with the cylindrical upper
      // envelope of the same rasterized fibre radius in world metres.
      const radiusMetres=r*lerp(p[3],q[3],local)/(right-left),
            crown=Math.sqrt(Math.max(0,1-(d/Math.max(r,.01))**2))*radiusMetres;
      fibreHeight[ix]=Math.max(fibreHeight[ix],lerp(p[2],q[2],local)+crown);
     }
    }
   }
   if(coverage)paths++;
   // A fibre's segments overlap near joints; composite coverage once per
   // fibre, so segment subdivision cannot darken the raster artificially.
   const tint=clamp((.07+.86*s.colorFactor)*a.highlightStrength*(.73+.47*a.variation)),shade=lerp(.84,1.14,s.colorFactor);
   for(const i of touched){
    const y=Math.floor(i/regionW),x=i-y*regionW,alpha=scratch[i],dest=((y+yOffset)*ATLAS_WIDTH+xOffset+x)*4,
      old=pixels[dest+3]/255,combined=alpha+old*(1-alpha),ratio=alpha/combined,
      t=clamp((y+.5-top)/(bottom-top)),light=lerp(.68,1,clamp(t*4))*(1+.12*t)*shade;
    for(let c=0;c<3;c++)pixels[dest+c]=lerp(pixels[dest+c],clamp(lerp(base[c],highlight[c],tint)*light,0,255),ratio);
    pixels[dest+3]=Math.round(combined*255);scratch[i]=0;
    if(detailMaps){heights[dest/4]=Math.max(heights[dest/4],fibreHeight[i]);overlap[dest/4]+=alpha;fibreHeight[i]=-Infinity;}

   }
   touched.length=0;
  }
  let opaque=0,cutout=0;
  for(let y=0;y<regionH;y++)for(let x=0;x<regionW;x++){const alpha=pixels[((y+yOffset)*ATLAS_WIDTH+xOffset+x)*4+3];if(alpha>191)opaque++;if(alpha/255>=a.cutoff)cutout++}
  if(custom&&(!paths||!cutout))throw Error('An assigned UV region has no projected cutout coverage. Increase strand density / bake width or share a larger region.');
  results.push({tile,...(custom?{rect:rect.slice()}:{}),sourcePaths:entries.length,selectedPaths:chosen.length,paths,opaquePixels:opaque,cutoutPixels:cutout,clippedPoints:outside});
  totalPaths+=paths;totalOutside+=outside;
 }
 try{validateImportedPixels(pixels)}catch{throw Error('Groom texture is too sparse or opaque. Increase strand density / bake width, or use a more varied groom.')}
 const imported=encodeAtlas(pixels),bakedAppearance=validateAppearance({...a,preview:true,imported});
 const maps=detailMaps?deriveDetailMaps(pixels,heights,overlap,custom?layouts:null):undefined;
 return {pixels,appearance:bakedAppearance,...(maps?{maps}:{}),stats:{tiles:results,sourcePaths:strands.length,projectedPaths:totalPaths,clippedPoints:totalOutside,
  opaquePixels:results.reduce((s,r)=>s+r.opaquePixels,0),cutoutPixels:results.reduce((s,r)=>s+r.cutoutPixels,0),width,maxPathsPerTile,...(custom?{custom:true,pathLimit}:{} )}};
}

// Shared atlas tangent-space relief: depth is signed metres from ribbon centre
// (midgrey = zero, white = +20mm, black = -20mm). Normal is a relative
// height-field derivative in +U/+V with a fixed 0.2mm nominal texel. This
// estimates surface shading, not a unique highpoly-to-lowpoly normal transfer.
// Occlusion is a local projected fibre-overlap estimate, not ray-traced AO.
function deriveDetailMaps(rgba,heights,overlap,layouts=null){
 const depth=new Uint8ClampedArray(rgba.length),normal=new Uint8ClampedArray(rgba.length),occlusion=new Uint8ClampedArray(rgba.length);
 const owner=layouts?new Int16Array(ATLAS_WIDTH*ATLAS_HEIGHT).fill(-1):null;
 if(owner)for(let i=0;i<layouts.length;i++){const [x,y,X,Y]=layouts[i].rect;for(let j=y;j<Y;j++)owner.fill(i,j*ATLAS_WIDTH+x,j*ATLAS_WIDTH+X)}
 const sample=(x,y)=>{const i=y*ATLAS_WIDTH+x;return Number.isFinite(heights[i])&&rgba[i*4+3]?heights[i]:0};
 for(let y=0;y<ATLAS_HEIGHT;y++)for(let x=0;x<ATLAS_WIDTH;x++){
  const i=y*ATLAS_WIDTH+x,j=i*4,alpha=rgba[j+3],h=sample(x,y),region=owner?owner[i]:-1;
  if(owner&&region<0){depth.set([128,128,128,0],j);normal.set([128,128,255,0],j);occlusion.set([255,255,255,0],j);continue;}
  const rect=owner?layouts[region].rect:null,left=rect?rect[0]:Math.floor(x/TILE_WIDTH)*TILE_WIDTH,right=rect?rect[2]-1:left+TILE_WIDTH-1,top=rect?rect[1]:0,bottom=rect?rect[3]-1:ATLAS_HEIGHT-1;
  const xl=Math.max(left,x-1),xr=Math.min(right,x+1),yt=Math.max(top,y-1),yb=Math.min(bottom,y+1);
  // Limit relief slope to avoid singular grazing normals at cutout boundaries.
  const du=clamp((sample(xr,y)-sample(xl,y))/.0004,-8,8),
        dv=clamp((sample(x,yt)-sample(x,yb))/.0004,-8,8),
        n=alpha?unit([-du,-dv,1]):[0,0,1];
  const v=Math.round(clamp(.5+h/.04)*255);
  let around=0;
  for(let yy=-2;yy<=2;yy++)for(let xx=-2;xx<=2;xx++)if(xx||yy){
   const qx=Math.min(right,Math.max(left,x+xx)),qy=Math.min(bottom,Math.max(top,y+yy));
   const k=qy*ATLAS_WIDTH+qx;
   // More distinct near-overlapping fibre coverage means less open sky.
   around+=Math.min(3,Math.max(0,overlap[k]-.5*overlap[i]))/24;
  }
  const ao=alpha?Math.round(255*Math.exp(-.24*Math.max(0,overlap[i]-alpha/255)-.18*around)):255;
  depth.set([v,v,v,alpha],j);
  normal.set([...n.map(a=>Math.round((a*.5+.5)*255)),alpha],j);
  occlusion.set([ao,ao,ao,alpha],j);
 }
 return {depth,normal,occlusion};
}
