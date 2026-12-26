// Exact same-topology artist morph interpolation. No new skinning solver;
// preview/commit merely interpolates source coordinates, retaining all indices.
import {alignmentMatrix,transformVertices,bounds} from './own-rig.js?v=P6.1';
import {indexedCompatibility} from './indexed-artist.js?v=P24.0';
export {artistNeutralSource} from './indexed-artist.js?v=P24.0';
export function blendArtistPositions(base,target,t){
 if(!Number.isFinite(t)||t<0||t>1||base.length!==target.length||base.length!==37105*3||!base.every(Number.isFinite)||!target.every(Number.isFinite))throw Error('Blend requires two valid original GNM sculpt coordinate arrays.');
 if(t===0)return Float32Array.from(base);if(t===1)return Float32Array.from(target);
 return Float32Array.from(base,(x,i)=>x+(target[i]-x)*t);
}
export function artistTarget(own,mesh,top){
 if(!indexedCompatibility(own.mesh,top)||!indexedCompatibility(mesh,top))throw Error('Both sculpts need exact original GNM vertex, quad and UV order. Restore indexing separately first if needed.');
 // Different file units or distant origins must not create a surprising blend.
 // Keep the actual source coordinates, do not silently auto-align the target.
 const matrix=alignmentMatrix(own.alignment),a=bounds(transformVertices(own.mesh.positions,matrix)),b=bounds(transformVertices(mesh.positions,matrix)),h=a.size[1],ratio=b.size[1]/h;
 const midA=a.center,midB=b.center;
 if(!Number.isFinite(ratio)||ratio<.5||ratio>2||Math.hypot(...midA.map((x,i)=>x-midB[i]))>h*.4)throw Error('The other sculpt is at a different source scale or origin. Use the same upright GNM source coordinates.');
 return mesh.positions.slice();
}
