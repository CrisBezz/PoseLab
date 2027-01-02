export const RELEASE='P66.1';
const scope=new URL('./',import.meta.url);
const offlinePath=/offline\/(P\d+\.\d+)\/$/.exec(scope.pathname);
const root=offlinePath?new URL('../../',scope):scope;
const registry='poselab-offline-registry-v1:'+root.pathname,key=new URL('__prepared/'+RELEASE,root).href;
const $=id=>document.getElementById(id);
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
async function getPrepared({check=false}={}){
 const r=await (await caches.open(registry)).match(key);if(!r)return null;
 const p=await r.json();if(p.release!==RELEASE||!await caches.has(p.cache))return null;
 if(check){const c=await caches.open(p.cache);for(const path of p.paths)if(!await c.match(new URL(path,root).href))return null}
 return p;
}
export function setupOffline(){
 const status=$('offlineStatus'),prepare=$('prepareOffline'),launch=$('launchOffline'),online=$('onlineStudio');
 let busy=false;
 online.href=root.href;online.hidden=!offlinePath;launch.href=new URL('offline/'+RELEASE+'/',root).href;
 prepare.hidden=!!offlinePath;
 async function refresh(){
  if(offlinePath){status.textContent='Prepared '+RELEASE+' · using installed files only.';launch.hidden=true;return}
  if(!('serviceWorker'in navigator)||!('caches'in window)||!crypto.subtle){prepare.disabled=true;status.textContent='Offline installation is unavailable in this browser.';return}
  try{const p=await getPrepared({check:true});launch.hidden=!p;status.textContent=p?'Prepared '+RELEASE+' · '+(p.bytes/1048576).toFixed(1)+' MiB stored on this device.':'Download the full studio (around 70 MiB), including local photo and camera models.';prepare.textContent=p?'Verify / prepare again':'Prepare offline'}catch(e){status.textContent='Offline storage unavailable: '+e.message}
 }
 prepare.onclick=async()=>{
  if(busy)return;busy=true;prepare.disabled=true;
  let staging;
  try{
   status.textContent='Preparing offline workspace…';
   await navigator.serviceWorker.register(new URL('offline-sw.js',root),{scope:root.href});
   await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Offline worker did not activate')),15000))]);
   const resp=await fetch(new URL('offline-manifest.json',root),{cache:'no-store'});if(!resp.ok)throw Error('Manifest unavailable');
   const m=await resp.json();if(m.release!==RELEASE||!Array.isArray(m.assets)||m.assets.length<20||m.assets.length>180)throw Error('Online release changed. Reopen the latest Studio before preparing.');
   const paths=new Set();for(const x of m.assets){if(typeof x.path!=='string'||!/^([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+$/.test(x.path)||x.path.split('/').some(s=>s==='..'||s==='.')||paths.has(x.path)||!Number.isSafeInteger(x.bytes)||x.bytes<0||x.bytes>32*1048576||!/^[a-f0-9]{64}$/.test(x.sha256))throw Error('Invalid offline manifest');paths.add(x.path)}
   if(m.assets.reduce((n,x)=>n+x.bytes,0)>100*1048576)throw Error('Offline total exceeds 100 MiB');
   if(!paths.has('index.html')||!paths.has('studio.js')||!paths.has('offline-ui.js'))throw Error('Incomplete manifest');
   staging='poselab-offline:'+root.pathname+':'+RELEASE+':'+crypto.randomUUID();
   const cache=await caches.open(staging);let bytes=0,i=0;
   // Sequential fetches bound peak memory, even for the WASM/model assets.
   for(const item of m.assets){
    const url=new URL(item.path,root),r=await fetch(url,{cache:'reload'});
    if(!r.ok)throw Error(item.path+' unavailable');
    const data=await r.arrayBuffer();
    if(data.byteLength!==item.bytes||await sha(data)!==item.sha256)throw Error(item.path+' checksum mismatch');
    // Reconstruct decoded response; do not keep HTTP Content-Encoding/Length.
    await cache.put(url.href,new Response(data,{headers:{'Content-Type':r.headers.get('Content-Type')||'application/octet-stream'}}));
    bytes+=data.byteLength;status.textContent='Verified '+(++i)+' / '+m.assets.length+' files · '+(bytes/1048576).toFixed(1)+' MiB';
   }
   const c=await caches.open(registry),old=await getPrepared();
   await c.put(key,new Response(JSON.stringify({release:RELEASE,cache:staging,paths:[...paths],bytes,preparedAt:Date.now()})));
   staging=null;
   // Same version assets are identical. Old cache is safe to remove only after commit.
   if(old)await caches.delete(old.cache).catch(()=>{});
   await refresh();
  }catch(e){if(staging)await caches.delete(staging).catch(()=>{});status.textContent='Preparation incomplete: '+e.message+'. Any previous prepared release is unchanged.'}
  finally{busy=false;prepare.disabled=false}
 };
 return refresh;
}
