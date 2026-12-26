import {restoreIndexedOrder} from './indexed-order.js?v=P23.0';
self.onmessage=e=>{try{const result=restoreIndexedOrder(e.data.mesh,e.data.top,{progress:message=>self.postMessage({progress:message})});self.postMessage({result})}catch(err){self.postMessage({error:err.message})}};
