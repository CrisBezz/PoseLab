// Exact same-topology artist morph interpolation. No new skinning solver;
// preview/commit merely interpolates source coordinates, retaining all indices.
import {alignmentMatrix,transformVertices,bounds} from './own-rig.js?v=P6.1';
import {indexedCompatibility} from './indexed-artist.js?v=P60.0';
export {artistNeutralSource} from './indexed-artist.js?v=P60.0';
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

// Convex three-sculpt mix. Weights are actual contributions of the two
// endpoints; the base gets the remainder. No negative weights/extrapolation.
export function mixArtistPositions(base,a,b,wa,wb){
 if(!Number.isFinite(wa)||!Number.isFinite(wb)||wa<0||wb<0||wa+wb>1+1e-9)throw Error('Artist weights must be nonnegative and total no more than 100%.');
 if(wb===0)return blendArtistPositions(base,a,wa);
 if(!b||b.length!==base.length||a.length!==base.length||base.length!==37105*3||![base,a,b].every(v=>v.every(Number.isFinite)))throw Error('Invalid original GNM sculpt coordinates.');
 if(wa===0&&wb===1)return Float32Array.from(b);
 return Float32Array.from(base,(x,i)=>x+wa*(a[i]-x)+wb*(b[i]-x));
}
// Explicit demo target only: distinct, smooth hip/leg width change to the
// actual neutral source; not a reconstructed photograph or a new GNM basis.
export function artistAdditionalSample(own,neutral){
 const matrix=alignmentMatrix(own.alignment),v=transformVertices(neutral,matrix),box=bounds(v),h=box.size[1];
 for(let i=0;i<v.length;i+=3){const y=(v[i+1]-box.lo[1])/h,hip=Math.exp(-(((y-.50)/.12)**2)),leg=Math.exp(-(((y-.24)/.10)**2));v[i]=box.center[0]+(v[i]-box.center[0])*(1+.26*hip+.22*leg);v[i+2]=box.center[2]+(v[i+2]-box.center[2])*(1+.10*hip+.08*leg)}
 return transformVertices(v,matrix.invert());
}
