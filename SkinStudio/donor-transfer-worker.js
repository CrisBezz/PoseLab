import {registerDonor,bakeDonor} from './donor-transfer-core.js';
self.onmessage=e=>{try{const {donor,target,pairs,images,n}=e.data;const fitted=registerDonor(donor,pairs);const result=bakeDonor(fitted,target,images,n,p=>self.postMessage({progress:p}));self.postMessage({result},[result.color.buffer,result.roughness.buffer,result.normal.buffer])}catch(e){self.postMessage({error:e.message})}};
