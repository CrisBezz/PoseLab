// H47: a *temporary* set of visible guide IDs for precision grooming.
// This owner deliberately never changes project guide arrays or layer visibility.
export function createGuideLockSelection(){
 let enabled=false,isolate=false,subtract=false,ids=new Set();
 const visible=(guides,hidden)=>guides.filter(g=>!hidden.includes(g.group));
 function prune(guides,hidden=[]){
  if(!ids.size&&!isolate)return false;
  const available=new Set(visible(guides,hidden).map(g=>g.id));
  let changed=false;
  for(const id of ids)if(!available.has(id)){ids.delete(id);changed=true}
  if(!ids.size&&isolate){isolate=false;changed=true}
  return changed;
 }
 function begin(guides,hidden,primary){
  enabled=true;isolate=false;subtract=false;ids=new Set();
  if(visible(guides,hidden).some(g=>g.id===primary))ids.add(primary);
 }
 function end(){enabled=false;isolate=false;subtract=false;ids.clear()}
 function clear(){ids.clear();isolate=false}
 function addLayer(guides,hidden,group){
  if(!enabled)return;
  prune(guides,hidden);for(const g of visible(guides,hidden))if(g.group===group)ids.add(g.id);
 }
 function paint(candidates,guides,hidden=[],pairs=null){
  if(!enabled)return false;
  const available=new Set(visible(guides,hidden).map(g=>g.id));
  let changed=prune(guides,hidden);
  for(const id of candidates){
   if(!available.has(id))continue;
   for(const k of [id,pairs?.get(id)]){
    if(!available.has(k))continue;
    if(subtract){if(ids.delete(k))changed=true}
    else if(!ids.has(k)){ids.add(k);changed=true}
   }
  }
  if(!ids.size)isolate=false;
  return changed;
 }
 return {begin,end,clear,prune,paint,addLayer,
  get enabled(){return enabled},get isolated(){return isolate},get subtract(){return subtract},get size(){return ids.size},
  has:id=>ids.has(id),list:()=>[...ids],
  setSubtract:value=>{subtract=!!value},
  setIsolated:value=>{isolate=enabled&&ids.size>0&&!!value},
  snapshot:()=>({ids:[...ids],isolate}),
  restore:s=>{ids=new Set(s.ids);isolate=!!s.isolate&&ids.size>0},
  allows:id=>!enabled||ids.has(id),
  shown:id=>!isolate||ids.has(id),
 };
}
// Fill skipped distances between fast Pencil events; bound work per event.
export function selectStrokeSamples(ax,ay,bx,by,max=12,step=10){
 const n=Math.max(1,Math.min(max,Math.ceil(Math.hypot(bx-ax,by-ay)/step)));
 return Array.from({length:n},(_,i)=>[ax+(bx-ax)*(i+1)/n,ay+(by-ay)*(i+1)/n]);
}
// Symmetry can affect only guides explicitly in the set once a lock is active.
export function scopedPairs(pairs,scope){
 if(!pairs||!scope.enabled)return pairs;
 return new Map([...pairs].filter(([a,b])=>scope.has(a)&&scope.has(b)));
}
