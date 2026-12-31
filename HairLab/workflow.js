// Sisir-inspired workspace navigator. The existing controls (and their owners)
// are moved, never duplicated; all tools remain accessible in the legacy inspector.
export function createWorkflow({onChange=()=>{}}={}){
 const $=id=>document.getElementById(id),panel=$('panel'),main=document.querySelector('main');
 const groupBox=$('groups'),stats=$('stats'),groupHome=groupBox.parentElement,statsHome=stats.parentElement;
 const groupAnchor=document.createComment('groups home'),statsAnchor=document.createComment('stats home');
 groupHome.insertBefore(groupAnchor,groupBox);statsHome.insertBefore(statsAnchor,stats);
 const rail=document.createElement('aside');rail.id='layerRail';rail.setAttribute('aria-label','Hair layers');
 rail.innerHTML='<h2>Hair layers</h2><p class="subtle layer-description">Choose the layer to groom. Tap the eye to show or hide.</p><div id="layerGroupMount"></div><div id="layerStatsMount"></div>';
 main.insertBefore(rail,$('viewport'));
 const nav=document.createElement('nav');nav.id='workflowNav';nav.setAttribute('aria-label','HairLab workflow');
 nav.innerHTML='<div class="workflow-steps"><button data-workspace="guides">1 Guides</button><button data-workspace="hair">2 Hair</button><button data-workspace="cards">3 Cards</button><button data-workspace="render">4 Render</button></div><button data-workspace="all" title="Original full inspector">All tools</button>';
 main.before(nav);
 const header=document.createElement('div');header.id='workflowInspector';header.innerHTML='<div id="workflowTitle"></div><div id="workflowPages" role="navigation" aria-label="Inspector tools"></div><p id="workflowAdvice" class="subtle"></p>';
 panel.insertBefore(header,$('previewActions'));
 const stages={
 guides:{label:'01 · Create and shape guides',pages:[
 ['start','Start',['regionSection','guideEditSection'],'Choose a scalp region. Plant or draw a few guides with Pencil.'],
 ['groom','Groom',['brushSection'],'Comb, smooth and trim the active layer. The root stays attached.'],
 ['settle','Gravity',['settleSection','groomShapeSection'],'Let guides settle under gravity, or use the existing static shaping controls.'],
 ['compose','Make',['makeStyleSection'],'Choose each hair zone and preview the whole hairstyle. Apply to groom the editable result.'],
 ['library','Library',['headSection','personalLibrarySection','styleSection'],'Choose a head, save or reopen your own hairstyle, or use an editable starter.'],
 ['extras','Extras',['guideExtrasSection','specialSection'],'Bridge nearby guides, create ties, braids or facial hair.']]},
 hair:{label:'02 · Populate and refine hair',pages:[
 ['fill','Fill',['regionSection'],'Select a scalp region or paint a custom mask, then fill from your authored guides.'],
 ['coverage','Gaps',['regionSection','coverageSection'],'Inspect local root spacing and repair short-hair gaps without replacing existing guides.'],
 ['paint','Paint',['scalpSection'],'Paint density and length on the actual head.'],
 ['strand','Strands',['strandSection'],'Adjust hair generation and preview the result.'],
 ['style','Style',['localSection','brushSection'],'Style the active layer with clump, frizz, parting and brushes.'],
 ['stack','Stack',['modifierSection'],'Layer-specific ordered modifiers; source remains editable.']]},
 cards:{label:'03 · Prepare editable cards',pages:[
 ['shape','Cards',['cardControlSection'],'Select a guide to edit its ribbon width, twist and segments.'],
 ['detail','Shape',['cardShapeSection'],'Shape the ribbon locally or bridge nearby guides.'],
 ['bake','Bake',['bakeSection','transferSection'],'Bake your groom into editable cards or solid locks for Nomad.'],
 ['atlas','Texture',['appearanceSection','detailMapSection'],'Preview or create the texture atlas and its material.'],
 ['sisir','Sisir',['sirBakeCardsSection'],'Import original static pre-baked cards and export the exact source polygons separately.']]},
 render:{label:'04 · Render and finish',pages:[
 ['look','Lighting',['studioSection'],'Show the whole style with studio lighting and HDR environments.'],
 ['fibre','Fibres',['fibreSection'],'Set the actual fibre quality, diameter and shading.'],
 ['colour','Colour',['fibreMaterialSection','appearanceSection','transferSection'],'Style each fibre layer or change the shared card atlas.'],
 ['finish','Finish',['finishSection','transferSection'],'Review your visible hairstyle, save a reusable copy and export or pose it.']]}
 };
 new ResizeObserver(()=>panel.style.setProperty('--inspector-height',header.offsetHeight+5+'px')).observe(header);
 const firstPages=Object.fromEntries(Object.entries(stages).map(([k,v])=>[k,v.pages[0][0]]));
 let current='all',lastPages={...firstPages};
 const allSections=()=>[...panel.querySelectorAll(':scope > section')];
 function set(stage,page=null){
  if(stage!=='all'&&!stages[stage])return;
  if(stage!=='all'&&page&&!stages[stage].pages.some(p=>p[0]===page))return;
  const previous=current;current=stage;if(page)lastPages[stage]=page;
  document.body.dataset.workspace=stage;document.body.dataset.workflowPage=lastPages[stage]??'';
  for(const b of nav.querySelectorAll('[data-workspace]'))b.setAttribute('aria-pressed',String(b.dataset.workspace===stage));
  const legacy=stage==='all';rail.hidden=legacy;header.hidden=legacy;
  if(legacy){document.querySelector('header').insertBefore(nav,document.querySelector('header .top'));nav.querySelector('[data-workspace=guides]').textContent='Workflow';}else{main.before(nav);nav.querySelector('[data-workspace=guides]').textContent='1 Guides';}
  if(legacy){
   groupAnchor.after(groupBox);statsAnchor.after(stats);allSections().forEach(s=>s.hidden=false);
  }else{
   $('layerGroupMount').append(groupBox);$('layerStatsMount').append(stats);
   const st=stages[stage],entry=st.pages.find(p=>p[0]===lastPages[stage])??st.pages[0];
   $('workflowTitle').textContent=st.label;$('workflowAdvice').textContent=entry[3];
   const pages=$('workflowPages');pages.replaceChildren();
   for(const p of st.pages){const b=document.createElement('button');b.type='button';b.dataset.page=p[0];b.textContent=p[1];b.setAttribute('aria-pressed',String(p[0]===entry[0]));b.onclick=()=>set(stage,p[0]);pages.append(b)}
   const allowed=new Set(entry[2]);for(const s of allSections()){s.hidden=!allowed.has(s.id);if(!s.hidden)for(const d of s.querySelectorAll(':scope>details[data-auto-open]'))d.open=true;}
  }
  panel.scrollTop=0;onChange(stage,lastPages[stage],previous);
 }
 function reveal(id){
  if(current==='all')return;
  const section=$(id)?.closest('#panel > section');if(!section)return;
  const existing=stages[current]?.pages.find(p=>p[2].includes(section.id));if(existing){set(current,existing[0]);return}
  for(const [key,def] of Object.entries(stages)){const p=def.pages.find(p=>p[2].includes(section.id));if(p){set(key,p[0]);return}}
 }
 for(const b of nav.querySelectorAll('[data-workspace]'))b.onclick=()=>set(b.dataset.workspace);
 set(new URLSearchParams(location.search).get('tools')==='all'?'all':'guides');
 return {set,reveal,get stage(){return current},get page(){return lastPages[current]},setLocked(v){rail.inert=!!v;rail.classList.toggle('locked',!!v)}};
}
