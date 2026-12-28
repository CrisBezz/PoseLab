// Explicit portable palette: original unbound project (source topology,
// alignment/driver) and independently validated native NOM target endpoints.
// No photos or browser storage; bounded local file codec.
import {serializeOwnProject,deserializeOwnProject} from './own-project.js?v=P36.0';
import {ownNOM} from './own-export.js?v=P33.0';
import {parseOwnNOM} from './own-mesh.js?v=P33.0';
import {indexedCompatibility} from './indexed-artist.js?v=P60.0';
import {artistTarget} from './artist-morph.js?v=P60.0';
const LIMIT=24*1024*1024;
function enc(bytes){const a=new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength),parts=[];for(let i=0;i<a.length;i+=16384)parts.push(String.fromCharCode(...a.subarray(i,i+16384)));return btoa(parts.join(''))}
function dec(s){if(typeof s!=='string'||s.length>8*1024*1024||s.length%4)throw Error('Invalid palette endpoint data.');let raw;try{raw=atob(s)}catch{throw Error('Invalid palette endpoint encoding.')}const out=new Uint8Array(raw.length);for(let i=0;i<out.length;i++)out[i]=raw.charCodeAt(i);return out}
function textLabel(value){if(typeof value!=='string'||!value.length||value.length>180)throw Error('Invalid palette endpoint name.');return value}
function weights(a,b,third){if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a+b>100||(!third&&b!==0))throw Error('Invalid palette blend weights.');return [a,b]}
export function encodeArtistPalette(own,state,palette,top){
 if(own.binding||!indexedCompatibility(own.mesh,top))throw Error('Save an unbound original GNM indexed artist palette.');
 const a=Math.round(palette.strength*100),b=Math.round(palette.thirdStrength*100);weights(a,b,palette.third);
 const mesh=own.mesh,base={name:textLabel(palette.label),nom:enc(ownNOM({...mesh,positions:palette.base},palette.base))},third=palette.third?{name:textLabel(palette.thirdLabel),nom:enc(ownNOM({...mesh,positions:palette.third},palette.third))}:null;
 const text=JSON.stringify({format:'PoseLab artist palette',version:1,source:serializeOwnProject(own,state),base,third,weights:[a,b]});
 if(text.length>LIMIT)throw Error('Palette exceeds 24 MiB.');return text;
}
export function decodeArtistPalette(text,solver,top){
 if(typeof text!=='string'||text.length>LIMIT)throw Error('Palette exceeds 24 MiB.');let p;try{p=JSON.parse(text)}catch{throw Error('Invalid palette file.')}
 if(p?.format!=='PoseLab artist palette'||p.version!==1||typeof p.source!=='string'||!p.base||!Array.isArray(p.weights)||p.weights.length!==2)throw Error('Choose a PoseLab .posemorphs file.');
 const [a,b]=weights(p.weights[0],p.weights[1],p.third),source=deserializeOwnProject(p.source,solver);
 if(source.own.binding||!indexedCompatibility(source.own.mesh,top))throw Error('Palette source must be the unbound exact original GNM topology.');
 const decodeEndpoint=v=>({name:textLabel(v.name),positions:artistTarget(source.own,parseOwnNOM(dec(v.nom),v.name+'.nom'),top)});
 const base=decodeEndpoint(p.base),third=p.third?decodeEndpoint(p.third):null;
 return {source:p.source,loaded:source,base:base.positions,label:base.name,third:third?.positions??null,thirdLabel:third?.name??'',strength:a/100,thirdStrength:b/100};
}
export async function saveArtistPalette(own,state,palette,top){
 const data=new Blob([encodeArtistPalette(own,state,palette,top)],{type:'application/octet-stream'});if(typeof CompressionStream!=='function')return data;
 return new Response(data.stream().pipeThrough(new CompressionStream('gzip'))).blob();
}
export async function openArtistPalette(file,solver,top){
 if(!file||file.size>LIMIT)throw Error('Choose a .posemorphs file under 24 MiB.');
 const header=new Uint8Array(await file.slice(0,2).arrayBuffer());let stream=file.stream();if(header[0]===31&&header[1]===139)stream=stream.pipeThrough(new DecompressionStream('gzip'));
 const reader=stream.getReader();let size=0,chunks=[];try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>LIMIT){await reader.cancel();throw Error('Inflated palette exceeds 24 MiB.')}chunks.push(r.value)}}finally{reader.releaseLock()}
 return decodeArtistPalette(await new Blob(chunks).text(),solver,top);
}
