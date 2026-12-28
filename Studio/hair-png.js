// Encode exact straight RGBA bytes; avoid browser canvas premultiplication changes.
import {ATLAS_WIDTH,ATLAS_HEIGHT} from './hair-appearance.js?v=H4.0';
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc32(b){let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function chunk(tag,data){const b=new Uint8Array(data.length+12),v=new DataView(b.buffer);v.setUint32(0,data.length);for(let i=0;i<4;i++)b[4+i]=tag.charCodeAt(i);b.set(data,8);v.setUint32(8+data.length,crc32(b.subarray(4,8+data.length)));return b}
export async function encodeHairPNG(pixels){
 const w=ATLAS_WIDTH,h=ATLAS_HEIGHT,stride=w*4;if(pixels.length!==stride*h)throw Error('Invalid RGBA hair pixels.');
 const rows=new Uint8Array((stride+1)*h);
 // PNG Sub filter improves compression while preserving all four channels exactly.
 for(let y=0;y<h;y++){const src=y*stride,o=y*(stride+1);rows[o]=1;for(let x=0;x<stride;x++)rows[o+1+x]=(pixels[src+x]-(x>=4?pixels[src+x-4]:0))&255}
 const compressed=new Uint8Array(await new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
 const ihdr=new Uint8Array(13),v=new DataView(ihdr.buffer);v.setUint32(0,w);v.setUint32(4,h);ihdr[8]=8;ihdr[9]=6;
 const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',ihdr),chunk('IDAT',compressed),chunk('IEND',new Uint8Array())];
 const bytes=new Uint8Array(parts.reduce((a,b)=>a+b.length,0));let at=0;for(const p of parts){bytes.set(p,at);at+=p.length}return bytes;
}
