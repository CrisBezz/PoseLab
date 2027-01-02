import * as T from '../Studio/vendor/three.module.js';
import {bounds,skinTriangles,orientDonor,registerDonor} from './donor-transfer-core.js';
import {atlasSize,checkPNG,readSkinMaterial} from './skin-material.js?v=S6.0';
import {loadGeometry} from './skin-core.js';
import {headBridge,bodyRegistrationTarget} from './donor-head-bridge.js';
const $=id=>document.getElementById(id),N=2048;
const bodyLabels=['Front collar','Back collar','Chest centre','Upper back','Waist front','Waist back','Left shoulder','Right shoulder','Left elbow','Right elbow','Left wrist','Right wrist','Left hip','Right hip','Left knee','Right knee','Left ankle','Right ankle','Left toes','Right toes'];
const labels=['Nose tip','Left eye inner corner','Right eye inner corner','Left mouth corner','Right mouth corner','Chin tip','Left ear top','Right ear top','Crown','Back of skull','Upper lip centre','Lower lip centre','Left nostril wing','Right nostril wing','Left earlobe','Right earlobe','Left brow','Right brow','Back of neck','Front of neck'];
async function importFile(file){
 if(!file||file.size>40*1048576)throw Error('Choose an extracted static FBX or OBJ up to 40 MiB (not the ZIP).');
 let scene;
 if(/\.fbx$/i.test(file.name)){const {FBXLoader}=await import('./vendor/FBXLoader.js');scene=new FBXLoader().parse(await file.arrayBuffer(),'')}
 else if(/\.obj$/i.test(file.name)){const {OBJLoader}=await import('./vendor/OBJLoader.js');scene=new OBJLoader().parse(await file.text())}
 else throw Error('Choose the extracted head.fbx or a UV-preserving OBJ. Unzip the Conform Topology pack in Files first.');
 scene.updateMatrixWorld(true);const choices=[],v=new T.Vector3();let total=0;
 scene.traverse(o=>{
  if(!o.isMesh)return;const g=o.geometry,pos=g.attributes.position,uv=g.attributes.uv,ind=g.index;
  if(!pos||!uv||uv.count!==pos.count)return;
  const ranges=g.groups.length?g.groups:[{start:0,count:ind?ind.count:pos.count,materialIndex:0}];
  const groups=new Map();for(const r of ranges){if(r.start%3||r.count%3||r.start+r.count>(ind?ind.count:pos.count))throw Error('Malformed triangle groups.');const arr=groups.get(r.materialIndex)||[];arr.push(r);groups.set(r.materialIndex,arr)}
  for(const [mi,rs] of groups){
   const count=rs.reduce((n,r)=>n+r.count,0);if(!count)continue;total+=count/3;if(total>180000)throw Error('Donor exceeds 180,000 triangles. Export only the neutral LOD0 skin.');
   const p=new Float32Array(count*3),u=new Float32Array(count*2);let k=0;
   for(const r of rs)for(let j=r.start;j<r.start+r.count;j++){const a=ind?ind.getX(j):j;v.fromBufferAttribute(pos,a).applyMatrix4(o.matrixWorld);p.set([v.x,v.y,v.z],k*3);u.set([uv.getX(a),uv.getY(a)],k*2);k++}
   if(!p.every(Number.isFinite)||!u.every(Number.isFinite))throw Error('Invalid donor geometry or UV.');
   choices.push({p,uv:u,name:(o.name||'Mesh')+' · '+((Array.isArray(o.material)?o.material[mi]:o.material)?.name||'Material '+mi)+' · '+(count/3).toLocaleString()+' triangles'});
  }
 });
 scene.traverse(o=>{o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m?.dispose()});
 if(!choices.length)throw Error('No triangles with original UVs were found.');return choices;
}
function tileMesh(m,tile){
 const u=(tile-1001)%10,v=Math.floor((tile-1001)/10),p=[],uv=[];
 for(let i=0,j=0;i<m.p.length;i+=9,j+=6){
  let inside=true;for(let k=0;k<6;k+=2){const x=m.uv[j+k]-u,y=m.uv[j+k+1]-v;if(x<-1e-5||x>1.00001||y<-1e-5||y>1.00001){inside=false;break}}
  if(!inside)continue;p.push(...m.p.subarray(i,i+9));for(let k=0;k<6;k+=2)uv.push(Math.max(0,Math.min(1,m.uv[j+k]-u)),Math.max(0,Math.min(1,m.uv[j+k+1]-v)))
 }
 if(p.length<90)throw Error('No skin triangles in selected UV tile. Choose the correct material/tile.');
 return {p:Float32Array.from(p),uv:Float32Array.from(uv)}
}
async function readPixels(file,kind,bytes=null,resize=null){
 if(!bytes){if(!file||file.size>32*1048576)throw Error('Choose '+kind+' PNG under 32 MiB.');bytes=new Uint8Array(await file.arrayBuffer())}
 const n=atlasSize(bytes);if(![2048,4096].includes(n))throw Error('Source maps must be square 2K or 4K PNG.');checkPNG(bytes,n,kind);
 const blob=new Blob([bytes],{type:'image/png'}),c=document.createElement('canvas');c.width=c.height=resize||n;let a,img,url;
 try{
  if(typeof createImageBitmap==='function')try{img=await createImageBitmap(blob,{colorSpaceConversion:kind==='roughness'||kind==='normal'?'none':'default'})}catch{}
  if(!img){url=URL.createObjectURL(blob);img=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Cannot decode '+kind+' source PNG.'));im.src=url})}
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,c.width,c.height);a=ctx.getImageData(0,0,c.width,c.height).data;
 }finally{img?.close?.();if(url)URL.revokeObjectURL(url);c.width=c.height=1}
 for(let i=0;i<a.length;i+=4){if(a[i+3]!==255)throw Error(kind+' texture must be opaque.');if(kind==='roughness'&&(a[i]!==a[i+1]||a[i]!==a[i+2]))throw Error('Roughness must be grayscale; extract the roughness channel from packed maps first.')}
 return {a,n:resize||n};
}
async function png(a){const c=document.createElement('canvas');c.width=c.height=N;c.getContext('2d').putImageData(new ImageData(a,N,N),0,0);try{const b=await new Promise(r=>c.toBlob(r,'image/png'));if(!b)throw Error('PNG encoding failed.');return new Uint8Array(await b.arrayBuffer())}finally{c.width=c.height=1}}
function project(mesh,view,frame=null){
 const b=frame||bounds(mesh.p),s=460/Math.max(b.span[0],b.span[1],b.span[2]),angle=view*Math.PI/180,c=Math.cos(angle),si=Math.sin(angle),p=mesh.p,xy=new Float32Array(p.length);
 for(let i=0;i<p.length;i+=3){const x=p[i]-b.center[0],y=p[i+1]-b.center[1],z=p[i+2]-b.center[2];xy[i]=256+s*(x*c-z*si);xy[i+1]=256-s*y;xy[i+2]=s*(x*si+z*c)}
 return {xy,scale:s,center:b.center,c,si};
}
function marker(point,pr){const x=point[0]-pr.center[0],y=point[1]-pr.center[1],z=point[2]-pr.center[2];return [256+pr.scale*(x*pr.c-z*pr.si),256-pr.scale*y]}
function paint(canvas,mesh,pr,pairs,type,pending){
 const ctx=canvas.getContext('2d'),w=512;canvas.width=canvas.height=w;const im=ctx.createImageData(w,w),a=im.data,depth=new Float32Array(w*w);depth.fill(-Infinity);
 for(let i=0;i<a.length;i+=4){a[i]=30;a[i+1]=36;a[i+2]=44;a[i+3]=255}
 const p=pr.xy;
 for(let i=0;i<p.length;i+=9){
  const ax=p[i],ay=p[i+1],bx=p[i+3]-ax,by=p[i+4]-ay,cx=p[i+6]-ax,cy=p[i+7]-ay,det=bx*cy-by*cx;if(Math.abs(det)<1e-8)continue;
  const z1=p[i+5]-p[i+2],z2=p[i+8]-p[i+2],nx=by*z2-z1*cy,ny=z1*cx-bx*z2,nz=det,normal=Math.hypot(nx,ny,nz);
  const shade=.42+.58*Math.max(0,(-nx*.27-ny*.4+nz*.87)*Math.sign(nz)/normal),col=type==='source'?[217,177,143]:[164,197,220];
  for(let y=Math.max(0,Math.ceil(Math.min(ay,ay+by,ay+cy)-.5));y<=Math.min(w-1,Math.floor(Math.max(ay,ay+by,ay+cy)-.5));y++)for(let x=Math.max(0,Math.ceil(Math.min(ax,ax+bx,ax+cx)-.5));x<=Math.min(w-1,Math.floor(Math.max(ax,ax+bx,ax+cx)-.5));x++){
   const u=((x+.5-ax)*cy-(y+.5-ay)*cx)/det,v=(bx*(y+.5-ay)-by*(x+.5-ax))/det;if(u<0||v<0||u+v>1)continue;const z=p[i+2]+u*z1+v*z2,k=y*w+x;if(z<=depth[k])continue;depth[k]=z;for(let j=0;j<3;j++)a[k*4+j]=shade*col[j]
  }
 }
 ctx.putImageData(im,0,0);ctx.font='bold 16px system-ui';ctx.textAlign='center';
 function dot(point,i){const [x,y]=marker(point,pr);ctx.fillStyle='#12161b';ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffd18e';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#ffd18e';ctx.fillText(String(i),x,y+6)}
 pairs.forEach((p,i)=>dot(p[type],i+1));if(pending&&type==='source')dot(pending,pairs.length+1)
}
function pick(mesh,pr,x,y){
 const p=pr.xy;let best=-Infinity,result=null;
 for(let i=0;i<p.length;i+=9){const ax=p[i],ay=p[i+1],bx=p[i+3]-ax,by=p[i+4]-ay,cx=p[i+6]-ax,cy=p[i+7]-ay,d=bx*cy-by*cx;if(Math.abs(d)<1e-8)continue;
  const u=((x-ax)*cy-(y-ay)*cx)/d,v=(bx*(y-ay)-by*(x-ax))/d,w=1-u-v;if(u<0||v<0||w<0)continue;const z=p[i+2]*w+p[i+5]*u+p[i+8]*v;if(z<=best)continue;best=z;result=[0,1,2].map(k=>mesh.p[i+k]*w+mesh.p[i+k+3]*u+mesh.p[i+k+6]*v);
 }return result
}
export function mountDonorImport({current,review,status}){
 let baking=false;let raw=null,choices=[],donor=null,target=null,pairs=[],pending=null,view=0,prS,prT,fitted=null,worker=null,context=null,serial=0,sourceHash=null,fullTarget=null;
 const modal=$('epicDialog'),message=t=>$('epicStatus').textContent=t,sc=$('epicSource'),tc=$('epicTarget');
 function invalidate(){pairs=[];pending=null;fitted=null}
 function refresh(){
  for(const k of ['epicFile','epicMesh','epicTile','epicUp','epicTurn','epicColor','epicRough','epicConfirm','epicEdit','epicNormal','epicNormalConvention','epicHeadZip'])$(k).disabled=baking;

  $('epicCount').textContent=pairs.length+' pairs (minimum 8; 12–20 recommended)';
  $('epicPrompt').textContent=fitted?'Aligned donor preview. Return to marks to refine.':(pending?'Tap matching point on GNM: ':'Tap donor: ')+((context?.variant==='body'?bodyLabels:labels)[pairs.length]||'additional matching surface point');
  $('epicFit').disabled=pairs.length<8||baking;$('epicBake').disabled=!fitted||baking;$('epicUndo').disabled=(!pairs.length&&!pending)||baking;$('epicSaveCalibration').disabled=!fitted||!sourceHash||baking;$('epicLoadCalibration').disabled=!sourceHash||baking;
  if(target){prT=project(target,view);paint(tc,target,prT,pairs,'target')}
  if(donor){const m=fitted||donor;prS=project(m,view,fitted?bounds(target.p):null);paint(sc,m,prS,fitted?[]:pairs,'source',fitted?null:pending)}
 }
 function choose(){
  invalidate();fitted=null;try{raw=tileMesh(choices[+$('epicMesh').value],+$('epicTile').value);donor=orientDonor(raw,target,$('epicUp').value,+$('epicTurn').value);message('Select matching anatomical points. Use Front, Left, Right and Back to cover the entire surface.');refresh()}catch(e){donor=null;sc.getContext('2d').clearRect(0,0,512,512);message(e.message);refresh()}
 }
 function close(){serial++;worker?.terminate();worker=null;baking=false;modal.close();context=null;raw=donor=target=fullTarget=fitted=null;choices=[];sourceHash=null;pairs=[];pending=null;for(const k of ['epicFile','epicColor','epicRough','epicCalibrationFile','epicNormal','epicHeadZip'])$(k).value=''}
 $('epicOpen').onclick=async()=>{
  const c=current();if(!c){status('Select a ready GNM character first.');return}
  context=c;invalidate();view=0;$('epicConfirm').checked=false;$('epicUp').value='Y';$('epicTurn').value='0';$('epicTile').value=c.variant==='body'?'1002':'1001';$('epicHeading').textContent='MetaHuman → GNM · '+c.variant+' transfer beta';$('epicTargetName').textContent='GNM '+c.variant;$('epicHeadSection').hidden=c.variant!=='body';$('epicNormalConvention').value='dx';sc.getContext('2d').clearRect(0,0,512,512);$('epicMesh').replaceChildren();modal.showModal();message('Preparing exact canonical '+c.variant+' surface…');
  try{if(c.variant==='body'){fullTarget=headBridge(c.g,await loadGeometry('head'));if(context!==c)return;target=bodyRegistrationTarget(fullTarget)}else target=fullTarget=skinTriangles(c.g);
   message('Load the extracted neutral '+c.variant+'.fbx or its UV-preserving OBJ equivalent. No asset is uploaded.');refresh()
  }catch(e){message(e.message)}
 };
 $('epicClose').onclick=close;modal.addEventListener('cancel',e=>{e.preventDefault();close()});
 $('epicFile').onchange=async()=>{if(!target){message('Wait for the canonical surface to load.');return}let t=++serial;message('Reading local mesh…');sourceHash=null;choices=[];donor=null;invalidate();$('epicMesh').replaceChildren();sc.getContext('2d').clearRect(0,0,512,512);refresh();try{const file=$('epicFile').files[0];const list=await importFile(file),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');if(t!==serial)return;sourceHash=hash;choices=list;$('epicMesh').replaceChildren(...choices.map((m,i)=>new Option(m.name,i)));choose()}catch(e){if(t===serial)message(e.message)}};
 for(const id of ['epicMesh','epicTile','epicUp','epicTurn'])$(id).onchange=()=>{if(choices.length)choose()};
 for(const b of modal.querySelectorAll('[data-donor-view]'))b.onclick=()=>{view=+b.dataset.donorView;refresh()};
 sc.onpointerup=e=>{if(!donor||fitted||worker||pairs.length>=96)return;const b=sc.getBoundingClientRect(),p=pick(donor,prS,(e.clientX-b.left)*512/b.width,(e.clientY-b.top)*512/b.height);if(p){pending=p;refresh()}};
 tc.onpointerup=e=>{if(!pending||fitted||worker)return;const b=tc.getBoundingClientRect(),p=pick(target,prT,(e.clientX-b.left)*512/b.width,(e.clientY-b.top)*512/b.height);if(p){pairs.push({source:pending,target:p});pending=null;refresh()}};
 $('epicUndo').onclick=()=>{fitted=null;if(pending)pending=null;else pairs.pop();refresh()};
 $('epicFit').onclick=()=>{try{if(!donor)throw Error('Choose donor geometry.');if(pending)throw Error('Complete current pair first.');fitted=registerDonor(donor,pairs);message('Registered surface shown. Inspect front, profile and rear. Baking reports actual coverage and uses existing GNM skin for unmatched regions.');refresh()}catch(e){message(e.message)}};
 $('epicEdit').onclick=()=>{fitted=null;refresh()};
 $('epicSaveCalibration').onclick=()=>{
  if(!fitted||!sourceHash)return;
  const record={format:'PoseLab donor '+context.variant+' calibration',version:1,sourceHash,mesh:+$('epicMesh').value,up:$('epicUp').value,turn:+$('epicTurn').value,tile:+$('epicTile').value,pairs};
  const url=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='SkinStudio-'+context.variant+'-calibration.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);message('Calibration saved to Files. Reuse with the exact same donor mesh and other matching skin maps.');
 };
 $('epicLoadCalibration').onclick=()=>$('epicCalibrationFile').click();
 $('epicCalibrationFile').onchange=async()=>{
  const file=$('epicCalibrationFile').files[0];$('epicCalibrationFile').value='';if(!file||!sourceHash)return;
  try{
   if(file.size>30000)throw Error('Calibration file too large.');
   const r=JSON.parse(await file.text());
   if(r.format!==('PoseLab donor '+context.variant+' calibration')||r.version!==1||r.sourceHash!==sourceHash||!Number.isInteger(r.mesh)||!choices[r.mesh]||!['Y','Z'].includes(r.up)||![0,90,180,270].includes(r.turn)||![1001,1002,1003,1004,1005].includes(r.tile)||!Array.isArray(r.pairs)||r.pairs.some(p=>!Array.isArray(p.source)||!Array.isArray(p.target)||p.source.length!==3||p.target.length!==3))throw Error('Calibration does not belong to this exact donor file.');
   const m=tileMesh(choices[r.mesh],r.tile),d=orientDonor(m,target,r.up,r.turn),f=registerDonor(d,r.pairs);
   $('epicMesh').value=r.mesh;$('epicUp').value=r.up;$('epicTurn').value=r.turn;$('epicTile').value=r.tile;raw=m;donor=d;pairs=r.pairs;pending=null;fitted=f;message('Exact donor calibration restored. Inspect the registered surface before baking.');refresh();
  }catch(e){message('Calibration refused: '+e.message)}
 };

 $('epicBake').onclick=async()=>{
  if(!fitted||!context||baking)return;const token=++serial,c=context;
  try{if(!$('epicConfirm').checked)throw Error('Confirm matching licensed source texture and donor UV tile.');
   baking=true;refresh();message('Decoding maps locally…');const input=await readPixels($('epicColor').files[0],'color'),rough=$('epicRough').files[0]?await readPixels($('epicRough').files[0],'roughness'):null;
   const normalInput=$('epicNormal').files[0]?await readPixels($('epicNormal').files[0],'normal'):null;
   let headColor=null,headRough=null,headNormal=null;
   if(c.variant==='body'&&$('epicHeadZip').files[0]){
    const hf=$('epicHeadZip').files[0];if(hf.size>192*1048576)throw Error('Head material ZIP too large.');
    const hm=readSkinMaterial(new Uint8Array(await hf.arrayBuffer()),'head').maps;
    headColor=await readPixels(null,'color',hm.color,N);headRough=await readPixels(null,'roughness',hm.roughness,N);headNormal=await readPixels(null,'normal',hm.normal,N)
   }
   const [base,br]=await Promise.all([readPixels(null,'color',c.maps.color,N),readPixels(null,'roughness',c.maps.roughness,N)]);
   if(token!==serial)return;worker=new Worker(new URL('./donor-transfer-worker.js',import.meta.url),{type:'module'});const w=worker;refresh();
   w.onmessage=async e=>{
    if(token!==serial)return;const {progress,result,error}=e.data;if(progress!==undefined){message('Projecting true donor surfaces onto GNM… '+Math.floor(progress*100)+'%');return}
    w.terminate();worker=null;
    if(error){baking=false;message('Bake refused: '+error);refresh();return}
    try{message('Encoding 2K GNM maps…');const flat=new Uint8ClampedArray(N*N*4);for(let i=0;i<flat.length;i+=4){flat[i]=flat[i+1]=128;flat[i+2]=flat[i+3]=255}
     const out={color:await png(result.color),roughness:await png(result.roughness),normal:await png(result.normal||flat),eye:c.maps.eye,oral:c.maps.oral};
     if(token!==serial)return;
     const report={format:'local-donor-gnm-v1',variant:c.variant,normal:normalInput?'transported':'flat',headMapped:result.headMapped||0,sourceSize:input.n,targetSize:N,coverageTexels:result.covered,mappedTexels:result.mapped,fullTexels:result.full,p95mm:result.p95mm,landmarks:pairs.length,roughness:rough?'donor':'retained'};
     close();await review(out,report,c);
    }catch(e){baking=false;message(e.message);refresh()}
   };
   w.onerror=e=>{w.terminate();worker=null;baking=false;message('Transfer worker failed: '+e.message);refresh()};
   const images={color:input.a,width:input.n,roughness:rough?.a,roughWidth:rough?.n,base:base.a,baseRough:br.a,normal:normalInput?.a,normalWidth:normalInput?.n,directX:$('epicNormalConvention').value==='dx',headColor:headColor?.a,headWidth:N,headRough:headRough?.a,headNormal:headNormal?.a};
   w.postMessage({donor,target:fullTarget,pairs,images,n:N},[input.a.buffer,base.a.buffer,br.a.buffer,...(rough?[rough.a.buffer]:[]),...(normalInput?[normalInput.a.buffer]:[]),...(headColor?[headColor.a.buffer,headRough.a.buffer,headNormal.a.buffer]:[])]);
  }catch(e){if(token===serial){baking=false;message(e.message);refresh()}}
 };
}
export {importFile,tileMesh,project,pick};
