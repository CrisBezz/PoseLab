// PoseLab offline workspace. Virtual versioned directory ensures a prepared
// release never mixes online and cached assets, including nested workers.
const root=new URL('./',self.registration.scope),registry='poselab-offline-registry-v1:'+root.pathname;
const registryKey=release=>new URL('__prepared/'+release,root).href;
const validRelease=v=>/^P\d+\.\d+$/.test(v);
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
async function prepared(release){
 const c=await caches.open(registry),r=await c.match(registryKey(release));
 if(!r)return null;
 const p=await r.json();
 if(p.release!==release||typeof p.cache!=='string'||!p.cache.startsWith('poselab-offline:'+root.pathname+':'+release+':')||!await caches.has(p.cache))return null;
 return p;
}
async function newest(){
 const c=await caches.open(registry),keys=await c.keys(),items=[];
 for(const k of keys){const release=new URL(k.url).pathname.split('/').pop();if(validRelease(release)){const p=await prepared(release);if(p)items.push(p)}}
 return items.sort((a,b)=>b.preparedAt-a.preparedAt)[0];
}
function unavailable(){return new Response('Prepared PoseLab files are missing. Reconnect and prepare the workspace again.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;
 const path=u.pathname.slice(root.pathname.length),match=/^offline\/(P\d+\.\d+)\/(.*)$/.exec(path);
 if(match){
  event.respondWith((async()=>{
   try{
    const p=await prepared(match[1]);if(!p)return unavailable();
    const asset=match[2]||'index.html';if(!p.paths.includes(asset))return unavailable();
    const url=new URL(asset,root).href,cache=await caches.open(p.cache);let r=await cache.match(url);
    // Another tab may have atomically replaced this same prepared release.
    if(!r){const current=await prepared(match[1]);if(current&&current.cache!==p.cache)r=await (await caches.open(current.cache)).match(url)}
    return r||unavailable();  // Never silently fetch a different build.
   }catch{return unavailable()}
  })());return;
 }
 if(req.mode==='navigate'&&(path===''||path==='index.html')){
  event.respondWith((async()=>{
   let p=null;try{p=await newest()}catch{}
   const fallback=()=>p?Response.redirect(new URL('offline/'+p.release+'/',root).href,302):unavailable();
   // A cached HTTP navigation shell can succeed while offline and then fail
   // its module graph. Only a genuine online fetch may return the online shell.
   if(p&&self.navigator.onLine===false)return fallback();
   const controller=new AbortController(),timer=p?setTimeout(()=>controller.abort(),6000):null;
   try{return await fetch(req,{cache:'no-store',signal:controller.signal})}catch{return fallback()}
   finally{if(timer!==null)clearTimeout(timer)}
  })());
 }
});
