// Compact visual four-band picker for the existing shared hair atlas.
// Assigning a band modifies the existing guide.tile property only.
import {tileFor} from './appearance.js?v=H4.0';
export function assignCardTile(guides,{scope='selected',selected=null,group,hidden=[],tile}){
 if(!['selected','layer','all'].includes(scope)||!Number.isInteger(tile)||tile< -1||tile>3)throw Error('Invalid atlas assignment.');
 const target=g=>!hidden.includes(g.group)&&(scope==='all'||scope==='layer'&&g.group===group||scope==='selected'&&g.id===selected);
 let count=0,changed=0;
 const next=guides.map(g=>{if(!target(g))return g;count++;if((g.tile??-1)===tile)return g;changed++;const h={...g};if(tile===-1)delete h.tile;else h.tile=tile;return h});
 return {guides:next,count,changed};
}
export function createCardTilePicker({assign}){
 const $=id=>document.getElementById(id),scope=$('cardTileScope'),mount=$('cardTileThumbs'),status=$('cardTileStatus'),auto=$('cardTileAuto'),buttons=[];
 let lastPixels=null;
 for(let tile=0;tile<4;tile++){
  const b=document.createElement('button'),c=document.createElement('canvas'),label=document.createElement('span');
  b.type='button';b.className='tile-thumb';b.dataset.tile=tile;b.setAttribute('aria-label','Assign atlas tile '+(tile+1));c.width=64;c.height=128;label.textContent='Tile '+(tile+1);b.append(c,label);b.onclick=()=>assign(scope.value,tile);mount.append(b);buttons.push({b,c,label});
 }
 auto.onclick=()=>assign(scope.value,-1);
 return {sync({guides,style,selected,group,hidden,pixels,source,locked=false,regions={},defaultRect=null}){
  const target=guides.filter(g=>!hidden.includes(g.group)&&(scope.value==='all'||scope.value==='layer'&&g.group===group||scope.value==='selected'&&g.id===selected)),isNew=scope.value==='selected'&&selected===null;
  const values=isNew?[defaultRect?null:style.tile??-1]:target.map(g=>regions[g.id]?null:g.tile??-1),allSame=values.length&&values.every(v=>v===values[0]),choice=allSame?values[0]:null;
  if(pixels&&pixels!==lastPixels){
   for(let tile=0;tile<4;tile++){const {c,label}=buttons[tile],ctx=c.getContext('2d');ctx.clearRect(0,0,64,128);ctx.drawImage(source,tile*256,0,256,512,0,0,64,128);
    let nonzero=false;for(let y=0;y<512&&!nonzero;y++)for(let x=tile*256;x<(tile+1)*256;x++)if(pixels[(y*1024+x)*4+3]){nonzero=true;break};label.textContent='Tile '+(tile+1)+(nonzero?'':' · empty');}
   lastPixels=pixels;
  }
  for(let i=0;i<4;i++){const b=buttons[i].b;b.disabled=locked||(!target.length&&!isNew);b.setAttribute('aria-pressed',String(choice===i));}
  auto.disabled=locked||(!target.length&&!isNew);auto.setAttribute('aria-pressed',String(choice===-1));
  const actual=target.length===1&&choice===-1?' (using tile '+(tileFor(target[0])+1)+')':'';
  status.textContent=isNew?(defaultRect?'Default for new guides · custom region':'Default for new guides'):target.length?target.length+' '+(target.length===1?'card':'cards')+' · '+(choice===null?(target.every(g=>regions[g.id])?'Custom rectangles':'Mixed bands / regions'):choice===-1?'Auto'+actual:'Tile '+(choice+1)):'No visible cards in this scope';
 }};
}
