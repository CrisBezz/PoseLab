// Nomad layers use the existing proven factor=1 convention. Each delta is
// the CHOSEN contribution, not a full unbounded target. Any layer combination
// remains inside the convex palette; both at 100% reproduces the live mix.
import {ownNOM} from './own-export.js?v=P13.1';
import {indexedCompatibility} from './indexed-artist.js?v=P24.0';
import {mixArtistPositions} from './artist-morph.js?v=P27.0';
export function artistMixNOM(mesh,palette,top){
 if(!indexedCompatibility(mesh,top))throw Error('Artist mix export requires exact original GNM indexing.');
 const a=palette.strength,b=palette.thirdStrength,base=palette.base,target=mesh.positions,third=palette.third,final=mixArtistPositions(base,target,third,a,b);
 const mid=mixArtistPositions(base,target,null,a,0),layers=[];
 if(a>0)layers.push({name:'ARTIST A '+Math.round(a*100)+'%',from:base,to:mid});
 if(b>0)layers.push({name:'ARTIST B '+Math.round(b*100)+'%',from:mid,to:final});
 return ownNOM({...mesh,name:'PoseLab Artist Mix',positions:base},final,{sculptLayers:layers});
}

// Store the committed contributions in the existing Own project, not as
// mutable preview state. This permits independent layers after later posing.
export function committedArtistMix(mesh,palette){
 const a=Math.round(palette.strength*100),b=Math.round(palette.thirdStrength*100);
 if(a+b===0)return null;
 const base=palette.base.slice(),mid=mixArtistPositions(base,mesh.positions,null,palette.strength,0);
 return {base,mid,a,b};
}
export function posedArtistMixNOM(own,posed,top,poseLayer){
 const m=own.artistMix;if(!m||!indexedCompatibility(own.mesh,top)||!own.binding)throw Error('Bind an exact indexed artist mix before exporting its separate contributions.');
 const sculpt=own.mesh.positions,layers=[];
 if(m.a)layers.push({name:'ARTIST A '+m.a+'%',from:m.base,to:m.mid});
 if(m.b)layers.push({name:'ARTIST B '+m.b+'%',from:m.mid,to:sculpt});
 if(poseLayer)layers.push({name:'BODY POSE',from:sculpt,to:posed});
 return ownNOM({...own.mesh,positions:m.base},poseLayer?posed:sculpt,{sculptLayers:layers});
}
