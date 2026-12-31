// HairLab only. Network-first canonical page, exact sealed offline fallback.
const RELEASE='H51.0',CACHE='poselab-hairlab-'+RELEASE,base=new URL('./',self.location.href);
const hex=buffer=>Array.from(new Uint8Array(buffer),x=>x.toString(16).padStart(2,'0')).join('');
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const response=await fetch(new URL('hair-offline-manifest.json?v='+RELEASE,base),{cache:'no-store'});
 if(!response.ok)throw Error('Offline manifest unavailable');const m=await response.json();
 if(m.release!==RELEASE||!Array.isArray(m.assets)||m.assets.length>200)throw Error('Invalid HairLab manifest');
 // Stage all exact bytes, then write the canonical root last as completion marker.
 const c=await caches.open(CACHE);try{
  for(const a of m.assets){
   const url=new URL(a.path,base);if(url.origin!==base.origin)throw Error('Unexpected asset origin');
   const r=await fetch(url,{cache:'reload'});if(!r.ok)throw Error('Offline asset unavailable');
   const bytes=await r.clone().arrayBuffer();if(bytes.byteLength!==a.bytes||hex(await crypto.subtle.digest('SHA-256',bytes))!==a.sha256)throw Error('Offline asset changed: '+a.path);
   await c.put(url,r);
  }
  const html=await c.match(new URL('index.html',base));if(!html)throw Error('Missing HairLab shell');await c.put(base,html);
 }catch(e){await caches.delete(CACHE);throw e}
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==base.origin)return;
 e.respondWith((async()=>{
  try{return await fetch(e.request)}catch(error){
   const c=await caches.open(CACHE);
   const nav=e.request.mode==='navigate'&&(u.pathname===base.pathname||u.pathname===base.pathname+'index.html');
   const saved=await c.match(nav?base:e.request);if(saved)return saved;throw error;
  }
 })());
});
