import {bakeFabricRepeat} from './material-placement.js?v=C11.0';
import {readBoxLabMaterialSet,validateClothMapPixels} from './material-set.js?v=C8.0';
// Review private decoded files; no garment mutation until explicit Apply.
export function mountBoxLabMaterialSet({mount,getResult,getTicket,isBusy,commit,status}){
 const section=document.createElement('div');section.id='cloth-material-set';
 section.innerHTML=`<button id="boxlab-maps-open" type="button" class="wide" disabled>Import BoxLab map set · ZIP</button><input id="boxlab-maps-file" type="file" hidden><div id="boxlab-maps-review" hidden><p id="boxlab-maps-info" class="hint" role="status"></p><div id="boxlab-swatch" role="img" aria-label="Tiled colour swatch preview" hidden style="height:90px;border-radius:6px;background-repeat:repeat;margin:8px 0;"></div><label>Pattern repeat<select id="boxlab-repeat"><option value="1">Original atlas · exact bytes</option><option value="2">2 × 2 tiles</option><option value="4">4 × 4 tiles</option><option value="8">8 × 8 tiles</option><option value="16">16 × 16 tiles</option></select></label><label>Baked resolution<select id="boxlab-resolution"><option value="1024">1K</option><option value="2048">2K</option></select></label><p class="hint">Repeat works best with seamless material swatches, not painted model atlases. Changes bake into maps without changing garment UVs.</p><label><span>Roughness <output id="boxlab-rough-value"></output></span><input id="boxlab-rough" type="range" min="0" max="100" value="100"></label><label><span>Normal strength <output id="boxlab-normal-value"></output></span><input id="boxlab-normal" type="range" min="0" max="200" value="100"></label><div class="button-row"><button id="boxlab-maps-apply" type="button" class="primary">Apply maps</button><button id="boxlab-maps-cancel" type="button">Cancel</button></div></div>`;
 mount.before(section);const $=id=>section.querySelector('#'+id);
 let draft=null,serial=0,loading=false,previewUrl=null;
 function disposeSwatch(){if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;const sw=$('boxlab-swatch');sw.hidden=true;sw.style.backgroundImage='none'}
 $('boxlab-repeat').onchange=()=>{$('boxlab-swatch').style.backgroundSize=(100/+$('boxlab-repeat').value)+'% auto'};
 const label={color:'Colour',normal:'OpenGL normal',roughness:'Roughness',metalness:'Metalness',emissive:'Emissive',opacity:'Opacity',displacement:'Height'};
 const current=d=>d&&getResult()===d.result&&getTicket()===d.ticket&&!isBusy();
 function clear(){disposeSwatch();serial++;loading=false;draft=null;$('boxlab-maps-review').hidden=true;sync()}
 function factorText(){for(const k of ['rough','normal'])$('boxlab-'+k+'-value').textContent=$('boxlab-'+k).value+'%';}
 for(const k of ['rough','normal'])$('boxlab-'+k).oninput=factorText;
 function sync(){
  if(draft&&(getResult()!==draft.result||getTicket()!==draft.ticket)){serial++;disposeSwatch();draft=null;$('boxlab-maps-review').hidden=true}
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
   draft={...candidate,result,ticket};$('boxlab-repeat').value=1;if(candidate.maps.color){previewUrl=URL.createObjectURL(new Blob([candidate.maps.color],{type:'image/png'}));const sw=$('boxlab-swatch');sw.style.backgroundImage='url('+previewUrl+')';sw.style.backgroundSize='100% auto';sw.hidden=false;}$('boxlab-rough').value=Math.round(candidate.factors.roughness*100);$('boxlab-normal').value=Math.round(candidate.factors.normal*100);factorText();
   for(const k of ['rough','normal'])$('boxlab-'+k).oninput=()=>{draft.edited??={};draft.edited[k]=+$('boxlab-'+k).value/100;factorText();};
   const mapList=Object.entries(candidate.dimensions).map(([k,[w,h]])=>label[k]+' '+w+'×'+h).join(', ');
   $('boxlab-maps-info').textContent=mapList+'. Normal '+Math.round(candidate.factors.normal*100)+'%; roughness '+Math.round(candidate.factors.roughness*100)+'%. '+(candidate.ignored.length?'Not supported for cloth and will NOT be imported: '+candidate.ignored.map(k=>label[k]).join(', ')+'. ':'')+'Applies supported maps to current packed garment UVs; source object paint placement is not transferred.';
   $('boxlab-maps-apply').textContent=candidate.ignored.length?'Apply supported maps':'Apply maps';$('boxlab-maps-review').hidden=false;status('Review BoxLab map set before replacing fabric maps.');
  }catch(err){if(token===serial){draft=null;$('boxlab-maps-review').hidden=true;status(err.message)}}
  finally{if(token===serial){loading=false;sync()}}
 };
 $('boxlab-maps-apply').onclick=async()=>{if(!current(draft)){clear();status('Garment changed; import the material again.');return}const next=draft,token=++serial,repeat=+$('boxlab-repeat').value,size=+$('boxlab-resolution').value;loading=true;sync();
  try{const maps=await bakeFabricRepeat(next.maps,repeat,size);if(token!==serial||!current(next))return;const factors={roughness:next.edited?.rough??next.factors.roughness,normal:next.edited?.normal??next.factors.normal};clear();commit(maps,factors);status('BoxLab fabric maps applied to current garment UVs; '+(repeat===1?'export includes supported maps and factors.':repeat+' × '+repeat+' repeat baked at '+size+'px.'))}
  catch(e){if(token===serial)status(e.message)}finally{if(token===serial){loading=false;sync()}}};
 $('boxlab-maps-cancel').onclick=()=>{clear();status('Map import cancelled; current fabric unchanged.')};
 sync();return {sync,clear};
}
