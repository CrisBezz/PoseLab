// Modal pose browser: actual GNM thumbnail renders, page-limited; all pose
// application goes through the existing region/blend/history owner.
const el=(tag,label,cls)=>{const e=document.createElement(tag);if(label)e.textContent=label;if(cls)e.className=cls;return e};
const PAGE_SIZE=6;
export function openPoseGallery({rows,selected,choose,thumbnail,title="My pose gallery"}){
 const dialog=document.getElementById('poseGallery'),grid=dialog.querySelector('.pose-gallery-grid'),
 search=dialog.querySelector('input'),previous=dialog.querySelector('[data-prev]'),next=dialog.querySelector('[data-next]'),
 count=dialog.querySelector('[data-count]'),done=dialog.querySelector('[data-done]');
 dialog.querySelector('h2').textContent=title;
 let page=0,revision=0;const cache=new Map();
 function render(){
  const token=++revision,filtered=rows.filter(p=>p.name.toLowerCase().includes(search.value.trim().toLowerCase()));
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));page=Math.min(page,pages-1);
  previous.disabled=page===0;next.disabled=page===pages-1;count.textContent=filtered.length+' poses · '+(page+1)+' / '+pages;
  grid.replaceChildren();
  if(!filtered.length){grid.append(el('p',rows.length?'No matching poses.':'Save a pose first to see it here.'));return}
  const cards=filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).map(p=>{
   const b=el('button',null,'pose-card');b.type='button';b.setAttribute('aria-label','Choose '+p.name);
   b.setAttribute('aria-pressed',String(p.name===selected));
   const preview=el('div','Rendering…','pose-card-preview'),name=el('span',p.name);
   b.append(preview,name);grid.append(b);
   b.onclick=()=>{choose(p);dialog.close()};
   return {p,preview};
  });
  // Render one card each animation frame. Offscreen pages never consume GPU
  // memory; cached 256x320 canvas pixels live only while the gallery is open.
  let i=0;
  const draw=()=>{
   if(!dialog.open||token!==revision||i>=cards.length)return;
   const {p,preview}=cards[i++];
   try{
    if(!cache.has(p.name)){if(cache.size>=12)cache.delete(cache.keys().next().value);cache.set(p.name,thumbnail(p));}
    const image=cache.get(p.name),canvas=el('canvas');canvas.width=image.width;canvas.height=image.height;
    canvas.getContext('2d').drawImage(image,0,0);canvas.setAttribute('aria-hidden','true');preview.replaceChildren(canvas);
   }catch(e){preview.textContent='Preview unavailable'}
   requestAnimationFrame(draw);
  };requestAnimationFrame(draw);
 }
 search.value='';search.oninput=()=>{page=0;render()};
 previous.onclick=()=>{page--;render()};next.onclick=()=>{page++;render()};
 done.onclick=()=>dialog.close();
 dialog.onclose=()=>{revision++;cache.clear();grid.replaceChildren();search.oninput=previous.onclick=next.onclick=done.onclick=null};
 dialog.showModal();render();
}
