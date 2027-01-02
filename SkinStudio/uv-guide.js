// Exact GNM skin-material atlas guide. Uses the original skin face corner UVs,
// not the posed mesh or the separately textured eye/oral regions.
export function skinUVEdges(g){
 if(!g||!['body','head'].includes(g.variant)||g.uvFaces.length!==g.groups.length*4)throw Error('GNM skin atlas not loaded.');
 const map=new Map();let faces=0;
 for(let f=0;f<g.groups.length;f++)if(g.groups[f]===0){
  faces++;for(let k=0;k<4;k++){const x=g.uvFaces[f*4+k],y=g.uvFaces[f*4+(k+1)%4];if(x===y)continue;
   const a=Math.min(x,y),b=Math.max(x,y),key=a+':'+b;let e=map.get(key);if(!e){e={a,b,count:0};map.set(key,e)}e.count++;
  }
 }
 if(!faces||!map.size)throw Error('No skin UV faces.');
 return {faces,inner:[...map.values()].filter(e=>e.count>1),borders:[...map.values()].filter(e=>e.count===1)};
}
export function drawSkinUVGuide(canvas,g,n,edges=skinUVEdges(g),preview=false){
 if(![512,1024,2048,4096].includes(n))throw Error('Unsupported UV guide resolution.');
 canvas.width=n;canvas.height=n;const ctx=canvas.getContext('2d',{alpha:true});
 ctx.clearRect(0,0,n,n);
 const stroke=(list,color,width)=>{const path=new Path2D();for(const {a,b} of list){path.moveTo(g.uvs[a*2]*n,(1-g.uvs[a*2+1])*n);path.lineTo(g.uvs[b*2]*n,(1-g.uvs[b*2+1])*n)}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(path)};
 // The available image itself represents U=0..1 / V=0..1. PNG rows
 // are top-to-bottom, so V is inverted exactly as in the baked skin maps.
 const scale=n/2048;stroke(edges.inner,preview?'rgba(20,85,116,.70)':'rgba(10,76,112,.72)',Math.max(.65,scale));
 stroke(edges.borders,'rgba(0,213,245,.98)',Math.max(1.6,scale*2.5));
 return edges;
}
const png=c=>new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error('UV guide PNG creation failed.')),'image/png'));
export function mountUVGuide({image,getGeometry,getSize,isReady,download,status}){
 const controls=document.createElement('div');controls.className='row wrap';controls.innerHTML='<button id="toggleUVGuide" aria-pressed="false" type="button">UV overlay</button><button id="saveUVGuide" type="button">Save UV guide · PNG</button>';
 const note=document.createElement('p');note.className='muted';note.textContent='Exact skin UVs only: cyan island borders and the real quad grid. Use the transparent guide as a separate paint layer; hide it before exporting your maps.';
 const box=document.createElement('div');box.style.cssText='position:relative;margin-top:5px';image.before(box);image.style.marginTop='0';box.append(image);
 const guide=document.createElement('canvas');guide.setAttribute('aria-hidden','true');guide.style.cssText='position:absolute;left:1px;top:1px;width:calc(100% - 2px);height:calc(100% - 2px);pointer-events:none;border-radius:6px';guide.hidden=true;guide.style.display='none';box.append(guide);box.after(controls);controls.after(note);
 const toggle=controls.querySelector('#toggleUVGuide'),save=controls.querySelector('#saveUVGuide');let shown=false,geom=null,edges=null,saving=false;
 const ensure=g=>{if(g!==geom){geom=g;edges=skinUVEdges(g);if(shown)drawSkinUVGuide(guide,g,1024,edges,true)}return edges};
 function sync(){
  const g=getGeometry(),n=getSize(),ready=!!g&&isReady();toggle.disabled=!ready;save.disabled=!ready||saving;save.textContent='Save '+(g?.variant==='head'?'Head':'Body')+' UV guide · '+(n/1024)+'K PNG';
  if(shown&&g&&ready){ensure(g);if(guide.width!==1024)drawSkinUVGuide(guide,g,1024,edges,true);guide.hidden=false;guide.style.display='block'}else{guide.hidden=true;guide.style.display='none'}
 }
 toggle.onclick=()=>{if(!isReady()||!getGeometry())return;shown=!shown;toggle.setAttribute('aria-pressed',String(shown));if(shown){const g=getGeometry(),e=ensure(g);drawSkinUVGuide(guide,g,1024,e,true)}else guide.width=guide.height=0;sync()};
 save.onclick=async()=>{if(saving||!isReady())return;const g=getGeometry(),n=getSize();if(!g||![2048,4096].includes(n))return;saving=true;sync();const c=document.createElement('canvas');
  try{drawSkinUVGuide(c,g,n,ensure(g));const blob=await png(c);if(g!==getGeometry()||n!==getSize()||!isReady())throw Error('Selected atlas changed; save the guide again.');download(blob,'GNM-'+g.variant+'-skin-UV-guide-'+n+'.png','image/png');status('Transparent '+g.variant+' '+n+'px skin UV guide saved. Use on a separate paint layer.')}
  catch(e){status(e.message)}finally{c.width=c.height=0;saving=false;sync()}
 };
 sync();return {sync};
}
