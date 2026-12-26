// A zero-strength, non-geometric native sculpt layer carrying an exact index
// signature per original GNM vertex. No geometry, nearest-position or UV
// heuristic can substitute for this tag AND full oriented connectivity proof.
export const ARTIST_INDEX_TAG='PoseLab GNM INDEX v1 - DO NOT EDIT';
export const ARTIST_INDEX_COUNT=37105;
const step=2**-27;
function signature(i){const n=i+1;return [n*step,((Math.imul(n,40503)&65535)+1)*step,-((Math.imul(n,35153)&65535)+1)*step]}
export function artistIndexOffsets(){
 const offsets=new Float32Array(ARTIST_INDEX_COUNT*3);
 for(let i=0;i<ARTIST_INDEX_COUNT;i++)offsets.set(signature(i),i*3);
 return offsets;
}
export function decodeArtistIndexOffsets(offsets){
 if(offsets?.length!==ARTIST_INDEX_COUNT*3)throw Error('GNM index tag has the wrong vertex count.');
 const map=new Uint32Array(ARTIST_INDEX_COUNT),seen=new Uint8Array(ARTIST_INDEX_COUNT);
 for(let i=0;i<map.length;i++){
  const at=i*3,k=offsets[at]/step-1;
  if(!Number.isInteger(k)||k<0||k>=map.length||seen[k])throw Error('GNM index tag is altered, duplicated or incomplete.');
  const s=signature(k);if(offsets[at+1]!==s[1]||offsets[at+2]!==s[2])throw Error('GNM index tag checksum changed.');
  seen[k]=1;map[i]=k;
 }
 return map;
}
