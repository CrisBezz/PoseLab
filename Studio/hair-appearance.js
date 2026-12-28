// Original deterministic, CPU-generated RGBA hair atlas. Four vertical tile variants.
// UVs in HairLab are bottom-left; PNG rows start at the root (top).
export const ATLAS_WIDTH=1024,ATLAS_HEIGHT=512,TILE_COUNT=4,TILE_WIDTH=ATLAS_WIDTH/TILE_COUNT;
export const TILE_NAMES=['Dense','Flowing','Wispy','Feathered'];
const BYTES=ATLAS_WIDTH*ATLAS_HEIGHT*4;
const B64_LENGTH=4*Math.ceil(BYTES/3);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const range=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
export const HAIR_COLOURS={
 'Chestnut':['#51321e','#b47f48'],'Black':['#211d1b','#66564a'],'Blonde':['#a27a40','#f2d39a'],'Copper':['#74321d','#df9050'],'Silver':['#66686e','#dfe3e6'],'Fantasy':['#2b5369','#4de7d7']
};
export const defaultAppearance=()=>({base:HAIR_COLOURS.Chestnut[0],highlight:HAIR_COLOURS.Chestnut[1],density:.92,variation:.48,highlightStrength:.54,cutoff:.35,roughness:.73,preview:true,seed:29,imported:null});
const color=s=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s);
export function validateAppearance(a){
 if(!a||!color(a.base)||!color(a.highlight)||!range(a.density,.25,1)||!range(a.variation,0,1)||!range(a.highlightStrength,0,1)||!range(a.cutoff,.05,.95)||!range(a.roughness,.15,1)||typeof a.preview!=='boolean'||!Number.isInteger(a.seed)||a.seed<1||a.seed>2147483647||!(a.imported===null||typeof a.imported==='string'&&a.imported.length===B64_LENGTH&&/^[A-Za-z0-9+/]+={0,2}$/.test(a.imported)))throw Error('Invalid hair appearance / atlas.');
 return {base:a.base.toLowerCase(),highlight:a.highlight.toLowerCase(),density:a.density,variation:a.variation,highlightStrength:a.highlightStrength,cutoff:a.cutoff,roughness:a.roughness,preview:a.preview,seed:a.seed,imported:a.imported};
}
export function encodeAtlas(rgba){
 if(!(rgba instanceof Uint8ClampedArray||rgba instanceof Uint8Array)||rgba.length!==BYTES)throw Error('Invalid atlas pixel count.');
 const chunks=[];for(let i=0;i<rgba.length;i+=16384)chunks.push(String.fromCharCode(...rgba.subarray(i,i+16384)));return btoa(chunks.join(''));
}
export function decodeAtlas(raw){
 if(typeof raw!=='string'||raw.length!==B64_LENGTH)throw Error('Invalid atlas byte length.');
 const b=atob(raw);if(b.length!==BYTES)throw Error('Invalid atlas bytes.');
 const out=new Uint8ClampedArray(BYTES);for(let i=0;i<b.length;i++)out[i]=b.charCodeAt(i);return out;
}
// Imported maps are resampled once; keep exact RGBA pixels in portable projects.
export function validateImportedPixels(rgba){if(rgba.length!==BYTES)throw Error('Invalid atlas size.');let transparent=0,opaque=0;for(let i=3;i<rgba.length;i+=4){if(rgba[i]<64)transparent++;if(rgba[i]>191)opaque++}if(transparent<BYTES/4*.005||opaque<BYTES/4*.005)throw Error('Choose a PNG containing both transparent background and visible hair.');return rgba}
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
function rng(seed){let x=seed>>>0;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}
// Pixel coverage with subpixel strands, density falloff, individually tapered tips,
// staggered lengths and directional colour variation. RGB is filled under empty alpha
// to avoid black edge fringes when downsampled. No external textures or randomness.
export function renderAtlas(input){
 const a=validateAppearance(input);if(a.imported!==null)return validateImportedPixels(decodeAtlas(a.imported));
 const base=rgb(a.base),highlight=rgb(a.highlight),pixels=new Uint8ClampedArray(BYTES),w=ATLAS_WIDTH,h=ATLAS_HEIGHT,tw=TILE_WIDTH;
 for(let i=0;i<pixels.length;i+=4){pixels[i]=base[0];pixels[i+1]=base[1];pixels[i+2]=base[2]}
 const variants=[
  {count:178,span:.92,tip:.78,wave:.055,thin:1.1,full:.84},
  {count:161,span:.92,tip:.62,wave:.15,thin:1.05,full:.82},
  {count:96,span:.75,tip:.29,wave:.135,thin:.84,full:.66},
  {count:145,span:.89,tip:.51,wave:.09,thin:.95,full:.71}
 ];
 for(let tile=0;tile<TILE_COUNT;tile++){
  const v=variants[tile],random=rng((a.seed^(0x9e3779b9*(tile+1)))>>>0||1),count=Math.round(v.count*a.density);
  // Each strand extends along the V axis. Even roots, seeded variation and a
  // tapered width in image space supply cutout coverage, not an opaque rectangle.
  for(let k=0;k<count;k++){
   const root=(((k+.15+random()*.7)/count)-.5)*v.span,fly=random()<.085;
   const end=clamp(v.full+(1-v.full)*random()+(fly?.05:0),.32,.995);
   const start=fly?random()*.15:random()*.035,phase=random()*Math.PI*2,drift=(random()-.5)*v.wave*a.variation;
   const rad=(.75+random()*1.4)*v.thin*(fly?.55:1);
   const tint=clamp((random()*.83+.07)*a.highlightStrength*(.73+a.variation*.47)),shade=.76+random()*.4;
   const sr=lerp(base[0],highlight[0],tint)*shade,sg=lerp(base[1],highlight[1],tint)*shade,sb=lerp(base[2],highlight[2],tint)*shade;
   const y0=Math.floor(start*(h-1)),y1=Math.min(h-3,Math.ceil(end*(h-1)));
   for(let y=y0;y<=y1;y++){
    const t=y/(h-1),s=clamp((t-start)/(end-start));
    const contraction=lerp(1,v.tip,s*s),wave=Math.sin(s*4.4+phase)*drift*s+(tile===1?.10*Math.sin(s*2.1)*s:0)+(fly?.12*Math.sin(s*2.4+phase)*s:0);
    const x=(.5+root*contraction+wave)*(tw-1),s2=s*s,width=rad*(.95+.22*Math.sin(s*Math.PI))*(1-.66*s2*s2*s2);
    const fade=clamp((1-s)*24)*clamp((t-start)*100+.45),rootShade=lerp(.62,1,clamp(t*5)),tipShade=1+.12*s;
    // The longitudinal spec-like bands are painted tonal variation, not a claim
    // of true strand scattering. Export carries a standard rough dielectric.
    const shine=(.08+.12*Math.sin(s*6+phase))*a.highlightStrength;
    const light=rootShade*tipShade,cr=clamp(sr*light+highlight[0]*shine,0,255),cg=clamp(sg*light+highlight[1]*shine,0,255),cb=clamp(sb*light+highlight[2]*shine,0,255);
    for(let ix=Math.max(3,Math.floor(x-width-1));ix<=Math.min(tw-4,Math.ceil(x+width+1));ix++){
     const alpha=clamp(width+.65-Math.abs(ix-x))*fade*(fly?.67:1);if(alpha<=0)continue;
     const i=(y*w+tile*tw+ix)*4,old=pixels[i+3]/255,combined=alpha+old*(1-alpha),mix=alpha/combined;
     pixels[i]=lerp(pixels[i],cr,mix);pixels[i+1]=lerp(pixels[i+1],cg,mix);pixels[i+2]=lerp(pixels[i+2],cb,mix);
     pixels[i+3]=Math.round(combined*255);
    }
   }
  }
 }
 return pixels;
}
export const tileFor=g=>Number.isInteger(g.tile)?g.tile:[0,1,0,3,2][(g.id-1)%5];
export function atlasUVs(uvs,tile){
 if(!Number.isInteger(tile)||tile<0||tile>=TILE_COUNT)throw Error('Invalid hair atlas tile.');
 const out=Float32Array.from(uvs);
 // Four-pixel gutter plus half-texel inset prevents neighbouring tile bleeding.
 const inset=4.5,span=TILE_WIDTH-2*inset;
 for(let i=0;i<out.length;i+=2){out[i]=(tile*TILE_WIDTH+inset+out[i]*span)/ATLAS_WIDTH;out[i+1]=(2.5+out[i+1]*(ATLAS_HEIGHT-5))/ATLAS_HEIGHT;}
 return out
}
export function alphaAt(pixels,u,v){const x=Math.max(0,Math.min(ATLAS_WIDTH-1,Math.floor(u*ATLAS_WIDTH))),y=Math.max(0,Math.min(ATLAS_HEIGHT-1,Math.floor((1-v)*ATLAS_HEIGHT)));return pixels[(y*ATLAS_WIDTH+x)*4+3]/255}
