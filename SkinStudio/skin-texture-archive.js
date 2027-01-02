// A small, bounded ZIP (STORE) writer for already-compressed texture PNGs.
// Local headers, central directory and CRC-32 follow standard ZIP32. No other
// dependency, external service, or second compression/memory pass is needed.
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function textureArchive(entries){
 if(!Array.isArray(entries)||!entries.length||entries.length>16)throw Error('Invalid texture archive entries.');
 const enc=new TextEncoder(),names=new Set(),records=[],parts=[];let offset=0;
 for(const {name,bytes} of entries){
  if(typeof name!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$/.test(name)||names.has(name)||!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>48*1024*1024)throw Error('Invalid texture archive file.');
  names.add(name);const file=enc.encode(name),crc=crc32(bytes),header=new Uint8Array(30+file.length),v=new DataView(header.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(12,33,true); // DOS date 1980-01-01
  v.setUint32(14,crc,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,file.length,true);header.set(file,30);
  records.push({file,crc,size:bytes.length,offset});parts.push(header,bytes);offset+=header.length+bytes.length;
 }
 if(offset>192*1024*1024)throw Error('Skin texture archive exceeds 192 MiB.');
 const centralOffset=offset;
 for(const {file,crc,size,offset:localOffset} of records){
  const header=new Uint8Array(46+file.length),v=new DataView(header.buffer);
  v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(14,33,true);
  v.setUint32(16,crc,true);v.setUint32(20,size,true);v.setUint32(24,size,true);v.setUint16(28,file.length,true);v.setUint32(42,localOffset,true);header.set(file,46);
  parts.push(header);offset+=header.length;
 }
 const footer=new Uint8Array(22),v=new DataView(footer.buffer);
 v.setUint32(0,0x06054b50,true);v.setUint16(8,records.length,true);v.setUint16(10,records.length,true);v.setUint32(12,offset-centralOffset,true);v.setUint32(16,centralOffset,true);parts.push(footer);
 return new Blob(parts,{type:'application/zip'});
}
