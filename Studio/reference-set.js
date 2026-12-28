// Explicit portable reference set. No automatic cloud/local storage, no
// pose/identity parameters. Keep the exact decoded pixels and painted masks.
import {validateEditedMask,hasExteriorAlpha} from './physique-mask.js?v=P60.0';
import {validateFitFocus} from './physique-focus.js?v=P60.0';
import {validateAlignmentGuides} from './physique-alignment.js?v=P60.0';
import {validateLocalRegions} from './local-refinement-regions.js?v=P60.0';
const LIMIT=20*1024*1024,MAX_SIDE=768;
const formats=['auto','plain','light','dark','texture'];
function encode(a){const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let parts=[];for(let i=0;i<b.length;i+=16384)parts.push(String.fromCharCode(...b.subarray(i,i+16384)));return btoa(parts.join(''))}
function decode(s,n){if(typeof s!=='string'||s.length!==4*Math.ceil(n/3))throw Error('Invalid saved reference array length.');let str;try{str=atob(s)}catch{throw Error('Invalid saved reference bytes.')}if(str.length!==n)throw Error('Invalid saved reference bytes.');const out=new Uint8Array(n);for(let i=0;i<n;i++)out[i]=str.charCodeAt(i);return out}
function settings(p){if(!p||!['apose','tpose','standing'].includes(p.pose)||!['auto','left','right'].includes(p.side)||!Number.isFinite(p.height)||p.height<60||p.height>260||typeof p.refineCamera!=='boolean'||typeof p.regionRefine!=='boolean'||p.localRefine!==undefined&&typeof p.localRefine!=='boolean')throw Error('Invalid reference settings.');const focus=validateFitFocus(p.focus),localRegions=validateLocalRegions(p.localRegions);return {pose:p.pose,side:p.side,height:p.height,refineCamera:p.refineCamera,regionRefine:p.regionRefine,...(p.localRefine===true?{localRefine:true}:{}),...(focus?{focus}:{}),...(localRegions?{localRegions}:{})}}
function dimensions(w,h){return Number.isInteger(w)&&Number.isInteger(h)&&w>=1&&h>=1&&w<=MAX_SIDE&&h<=MAX_SIDE}
function checkSlots(vs){if(!Array.isArray(vs)||vs.length<2||vs.length>4||vs[0].index!==0||vs[1].index!==1||vs.some((v,i)=>!Number.isInteger(v.index)||v.index<0||v.index>3||i>0&&v.index<=vs[i-1].index))throw Error('Invalid reference slots.')}
function validateViewProperties(v){if(!formats.includes(v.mode)||!Number.isFinite(v.tolerance)||v.tolerance<12||v.tolerance>105||typeof v.manual!=='boolean'||v.index>=2&&(!Number.isFinite(v.angle)||v.angle<-180||v.angle>180))throw Error('Invalid view settings.');const guides=validateAlignmentGuides(v.guides),focusOverride=v.focusOverride==null?null:validateFitFocus(v.focusOverride)??{top:0,bottom:0};return {index:v.index,mode:v.mode,tolerance:v.tolerance,manual:v.manual,...(v.index>=2?{angle:v.angle}:{}),...(guides?{guides}:{}),...(focusOverride?{focusOverride}:{})}}
export function serializeReferenceSet(config,views){
 const s=settings(config);checkSlots(views);
 const records=views.map(v=>{
  const meta=validateViewProperties(v);
  if(!v.pixels){if(v.mask||v.manual)throw Error('Mask without a reference.');return {...meta,pixels:null,mask:null}}
  const {width:w,height:h,data}=v.pixels;if(!dimensions(w,h)||data.length!==w*h*4)throw Error('Invalid photo size.');
  const pixels={w,h,rgba:encode(data)};let mask=null;
  if(v.mask){if(v.mask.mask.length!==w*h||!['manual','plain','light','dark','alpha','texture'].includes(v.mask.method))throw Error('Invalid saved mask.');mask={method:v.mask.method,data:encode(v.mask.mask)}}
  if(v.manual&&mask?.method!=='manual')throw Error('Invalid corrected mask.');
  return {...meta,pixels,mask};
 });
 const text=JSON.stringify({format:'PoseLab physique references',version:1,settings:s,views:records});
 if(text.length>LIMIT)throw Error('Reference set exceeds 20 MiB.');return text;
}
// Validate every view and setting before mutating a dialog. Preserve the
// precise mask, including intentionally erased internal areas.
export function parseReferenceSet(text){
 if(typeof text!=='string'||text.length>LIMIT)throw Error('Reference set exceeds 20 MiB.');
 let p;try{p=JSON.parse(text)}catch{throw Error('Cannot read reference set.')}
 if(p?.format!=='PoseLab physique references'||p.version!==1)throw Error('Choose a PoseLab .poserefs file.');
 const config=settings(p.settings);checkSlots(p.views);
 const views=p.views.map(v=>{
  const meta=validateViewProperties(v);if(!v.pixels){if(v.mask||v.manual)throw Error('Mask without a reference.');return {...meta,pixels:null,mask:null}}
  const {w,h,rgba}=v.pixels;if(!dimensions(w,h))throw Error('Invalid saved photo dimensions.');
  const data=new Uint8ClampedArray(decode(rgba,w*h*4));const pixels={width:w,height:h,data};let mask=null;
  if(v.mask){
   if(!['manual','plain','light','dark','alpha','texture'].includes(v.mask.method)||v.manual!==(v.mask.method==='manual'))throw Error('Invalid mask ownership.');
   mask=validateEditedMask(decode(v.mask.data,w*h),w,h,hasExteriorAlpha(data,w,h));mask.method=v.mask.method;
   if((mask.method==='alpha'&&!mask.alpha)||(!v.manual&&mask.alpha&&mask.method!=='alpha'))throw Error('Invalid alpha mask ownership.');
  }else if(v.manual)throw Error('Missing corrected mask.');
  return {...meta,pixels,mask}
 });
 return {config,views};
}
export async function encodeReferenceSet(config,views){
 const text=serializeReferenceSet(config,views);
 // This app already needs DecompressionStream for verified GNM data. Keep a
 // plain JSON fallback when compression isn't available.
 if(typeof CompressionStream!=='function')return new Blob([text],{type:'application/octet-stream'});
 return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
}
export async function readReferenceSet(blob){
 if(!blob||blob.size>LIMIT)throw Error('Choose a .poserefs file under 20 MiB.');
 const header=new Uint8Array(await blob.slice(0,2).arrayBuffer());
 let stream=blob.stream();if(header[0]===31&&header[1]===139)stream=stream.pipeThrough(new DecompressionStream('gzip'));
 const reader=stream.getReader();let bytes=0,chunks=[];
 try{for(;;){const r=await reader.read();if(r.done)break;bytes+=r.value.byteLength;if(bytes>LIMIT){await reader.cancel();throw Error('Reference data exceeds 20 MiB after decompression.')}chunks.push(r.value)}}
 finally{reader.releaseLock()}
 const text=await new Blob(chunks).text();return parseReferenceSet(text);
}
