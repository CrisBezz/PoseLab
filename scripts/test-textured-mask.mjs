// Controlled nonprivate references derived only from the checked-in genuine
// GNM raster. Recolour it to exercise grey fabric, boot highlights, directional
// backdrop gradient and a soft contact shadow; truth is known pixel-for-pixel.
import fs from 'node:fs';import {inflateSync} from 'node:zlib';import assert from 'node:assert/strict';
import {extractMask} from '../Studio/physique-mask.js';import {encodeReferenceSet,readReferenceSet} from '../Studio/reference-set.js';
const sample=JSON.parse(fs.readFileSync('Studio/assets/physique-reference-sample.json'));
function decodePNG(b64){const p=Buffer.from(b64,'base64'),parts=[];const w=p.readUInt32BE(16),h=p.readUInt32BE(20);for(let q=8;q<p.length;){let n=p.readUInt32BE(q);if(p.toString('ascii',q+4,q+8)==='IDAT')parts.push(p.subarray(q+8,q+8+n));q+=12+n}const d=inflateSync(Buffer.concat(parts)),px=new Uint8Array(w*h*4);for(let y=0;y<h;y++){assert.equal(d[y*(w*4+1)],0);px.set(d.subarray(y*(w*4+1)+1,(y+1)*(w*4+1)),y*w*4)}return {w,h,px}}
function recolour(t,mask=t.mask){const {w,h}=t,a=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,bg=140+20*y/h+4*x/w,t0=(y-t.y0)/t.height;let c;if(mask[i]){if(t0<.15)c=[bg-48,bg-22,bg-18,255];else if(t0>.89)c=[bg+42,bg+42,bg+42,255];else{const u=(Math.floor(x/3)+Math.floor(y/3))%2?19:-19;c=[bg+u,bg+u,bg+u,255]}}else{const q=bg-22*Math.exp(-((x-w*.48)**2/(w*.18)**2+(y-(t.y1-3))**2/19**2));c=[q,q,q,255]}a.set(c,i*4)}return a}
const iou=(a,b)=>{let n=0,k=0;for(let i=0;i<a.length;i++){n+=a[i]|b[i];k+=a[i]&b[i]}return k/n};const views=[];
for(const [index,name] of ['front','side'].entries()){
 const {w,h,px}=decodePNG(sample[name]),truth=extractMask(px,w,h,38,'plain'),a=recolour(truth),m=extractMask(a,w,h,38,'texture');let old=0,refused=false;try{old=iou(extractMask(a,w,h).mask,truth.mask)}catch{refused=true}
 const overlap=iou(m.mask,truth.mask);assert(overlap>.95);assert(refused||overlap-old>.06);assert.equal(m.method,'texture');assert(Math.abs(m.y0-truth.y0)<=4&&Math.abs(m.y1-truth.y1)<=5);console.log(name,'legacy',refused?'refused':old.toFixed(4),'texture',overlap.toFixed(4));
 views.push({index,pixels:{width:w,height:h,data:new Uint8ClampedArray(a)},mask:m,manual:false,mode:'texture',tolerance:38});
 const alpha=px.slice();for(let i=0;i<truth.mask.length;i++)alpha[i*4+3]=truth.mask[i]?255:0;assert.deepEqual(extractMask(alpha,w,h,38,'texture').mask,truth.mask);
 if(index===0){
  // Deliberate enclosed negative space in genuine GNM raster. This checks
  // that two touching feet or an arm/torso gap will not be filled wholesale.
  const gap=truth.mask.slice(),cx=(truth.x0+truth.x1)>>1,cy=Math.round(truth.y0+truth.height*.34);for(let y=cy-28;y<=cy+28;y++)for(let x=cx-11;x<=cx+11;x++){assert(gap[y*w+x]);gap[y*w+x]=0}
  const g=extractMask(recolour(truth,gap),w,h,38,'texture');assert(!g.mask[cy*w+cx]);assert(iou(g.mask,gap)>.94);
 }else{
  const twin=truth.mask.slice().fill(0),clip=twin.slice(),shift=Math.round(w*.23),off=truth.x0+7;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;twin[i]=+(!!((x>=shift&&truth.mask[y*w+x-shift])||(x+shift<w&&truth.mask[y*w+x+shift])));clip[i]=+(x+off<w&&truth.mask[y*w+x+off]);}
  assert.throws(()=>extractMask(recolour(truth,twin),w,h,38,'texture'),/More than one|boundary|crop|standing/i);assert.throws(()=>extractMask(recolour(truth,clip),w,h,38,'texture'),/boundary|crop|standing/i);
  const noise=px.slice();for(let y=0;y<h;y++)for(let x=0;x<w;x++){const q=(x+y)%2?170:110;noise.set([q,q,q,255],(y*w+x)*4)}assert.throws(()=>extractMask(noise,w,h,38,'texture'),/smooth backdrop/);
 }
}
const config={pose:'tpose',side:'right',height:170,refineCamera:false,regionRefine:false},saved=await readReferenceSet(await encodeReferenceSet(config,views));for(let i=0;i<2;i++){assert.equal(saved.views[i].mode,'texture');assert.equal(saved.views[i].mask.method,'texture');assert.deepEqual(saved.views[i].mask.mask,views[i].mask.mask);assert.deepEqual(saved.views[i].pixels.data,views[i].pixels.data)}
console.log('Textured method: known real GNM foreground, contrast, smooth-shadow, enclosed gap preserved, multiple/clipped/busy refusal and exact saved-reference roundtrip PASS.');
