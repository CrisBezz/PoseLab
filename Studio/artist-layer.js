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
