// Optional independent HairLab offline cache. Never touches Body/Head caches.
const RELEASE='H53.1',CACHE='poselab-hairlab-'+RELEASE;
export function installHairOffline({button,status}){
 if(!('serviceWorker' in navigator)||!('caches' in window)){button.disabled=true;status.textContent='Offline installation is unavailable in this browser. Composition works locally while this page is open.';return}
 const prepared=async()=>{const names=await caches.keys();if(!names.includes(CACHE))return false;const c=await caches.open(CACHE);return !!await c.match(new URL('./',location.href))};
 prepared().then(ok=>{if(ok)status.textContent='Prepared '+RELEASE+' · HairLab can reopen offline.'}).catch(()=>{});
 button.onclick=async()=>{
  button.disabled=true;status.textContent='Preparing local HairLab assets…';
  try{
   const reg=await navigator.serviceWorker.register('./hair-offline-sw.js?v='+RELEASE,{scope:'./',updateViaCache:'none'});
   const worker=reg.installing||reg.waiting||reg.active;if(!worker)throw Error('Worker did not start.');
   if(worker.state!=='activated')await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Offline preparation timed out. Retry online.')),90000);
    const change=()=>{if(worker.state==='activated'||worker.state==='redundant'){clearTimeout(timer);worker.removeEventListener('statechange',change);worker.state==='activated'?resolve():reject(Error('Offline preparation failed. Retry online.'))}};worker.addEventListener('statechange',change);change();
   });
   if(!await prepared())throw Error('Offline assets were not sealed.');
   status.textContent='Prepared '+RELEASE+' · HairLab can reopen offline.';
  }catch(e){status.textContent=e.message}finally{button.disabled=false}
 };
}
