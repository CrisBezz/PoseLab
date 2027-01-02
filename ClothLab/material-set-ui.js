import {readBoxLabMaterialSet,validateClothMapPixels} from './material-set.js?v=C8.0';
// Review private decoded files; no garment mutation until explicit Apply.
export function mountBoxLabMaterialSet({mount,getResult,getTicket,isBusy,commit,status}){
 const section=document.createElement('div');section.id='cloth-material-set';
 section.innerHTML=`<button id="boxlab-maps-open" type="button" class="wide" disabled>Import BoxLab map set · ZIP</button><input id="boxlab-maps-file" type="file" accept=".zip,application/zip" hidden><div id="boxlab-maps-review" hidden><p id="boxlab-maps-info" class="hint" role="status"></p><div class="button-row"><button id="boxlab-maps-apply" type="button" class="primary">Apply maps</button><button id="boxlab-maps-cancel" type="button">Cancel</button></div></div>`;
 mount.before(section);const $=id=>section.querySelector('#'+id);
 let draft=null,serial=0,loading=false;
 const label={color:'Colour',normal:'OpenGL normal',roughness:'Roughness',metalness:'Metalness',emissive:'Emissive',opacity:'Opacity',displacement:'Height'};
 const current=d=>d&&getResult()===d.result&&getTicket()===d.ticket&&!isBusy();
 function clear(){serial++;loading=false;draft=null;$('boxlab-maps-review').hidden=true;sync()}
 function sync(){
  if(draft&&(getResult()!==draft.result||getTicket()!==draft.ticket)){serial++;draft=null;$('boxlab-maps-review').hidden=true}
  $('boxlab-maps-open').disabled=!getResult()||isBusy()||loading;
  $('boxlab-maps-apply').disabled=!current(draft)||loading;
 }
 $('boxlab-maps-open').onclick=()=>{if(!getResult()||isBusy()||loading)return;$('boxlab-maps-file').click()};
 $('boxlab-maps-file').onchange=async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file||!getResult()||isBusy())return;
  clear();const token=++serial,result=getResult(),ticket=getTicket();loading=true;sync();status('Reading BoxLab material ZIP…');
  try{
   if(file.size>32*1048576)throw Error('BoxLab ZIP exceeds 32 MiB.');
   const candidate=readBoxLabMaterialSet(new Uint8Array(await file.arrayBuffer()));await validateClothMapPixels(candidate.maps);
   if(token!==serial||getResult()!==result||getTicket()!==ticket||isBusy())throw Error('Garment or material changed; choose the ZIP again.');
   draft={...candidate,result,ticket};
   const mapList=Object.entries(candidate.dimensions).map(([k,[w,h]])=>label[k]+' '+w+'×'+h).join(', ');
   $('boxlab-maps-info').textContent=mapList+'. Normal '+Math.round(candidate.factors.normal*100)+'%; roughness '+Math.round(candidate.factors.roughness*100)+'%. '+(candidate.ignored.length?'Not supported for cloth and will NOT be imported: '+candidate.ignored.map(k=>label[k]).join(', ')+'. ':'')+'Applies supported maps to current packed garment UVs; source object paint placement is not transferred.';
   $('boxlab-maps-apply').textContent=candidate.ignored.length?'Apply supported maps':'Apply maps';$('boxlab-maps-review').hidden=false;status('Review BoxLab map set before replacing fabric maps.');
  }catch(err){if(token===serial){draft=null;$('boxlab-maps-review').hidden=true;status(err.message)}}
  finally{if(token===serial){loading=false;sync()}}
 };
 $('boxlab-maps-apply').onclick=()=>{if(!current(draft)){clear();status('Garment changed; import the material again.');return}const next=draft;clear();commit(next.maps,next.factors);status('BoxLab fabric maps applied to current garment UVs; export includes supported maps and factors.')};
 $('boxlab-maps-cancel').onclick=()=>{clear();status('Map import cancelled; current fabric unchanged.')};
 sync();return {sync,clear};
}
