import {fitHead} from './head-fit.js?v=P12.0';
self.onmessage=e=>{try{const result=fitHead(e.data.model,e.data.views,{progress:message=>self.postMessage({progress:message})});self.postMessage({result})}catch(error){self.postMessage({error:error.message})}};
