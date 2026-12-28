"""Real WebGL environment map/material + custom fibre shader, on the actual GNM head."""
import os
from playwright.sync_api import sync_playwright

url=os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1100,'height':780})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('THREE.WebGLProgram' in m.text or 'Shader Error' in m.text or 'WebGL' in m.text) else None)
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 result=page.evaluate("""async()=>{
  const T=await import('../Studio/vendor/three.module.js'),{createHairStudio}=await import('./studio-look.js?v=H18.0');
  const {makeGuide}=await import('../Studio/hair-cards.js');
  const {makeFibreRender,updateFibreRender,DEFAULT_RENDER_SETTINGS}=await import('./fibre-render.js?v=H18.0');
  const {defaultAppearance}=await import('../Studio/hair-appearance.js');
  const response=await fetch('./gnm-head.bin.gz'),raw=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const v=new Float32Array(raw,0,17821*3),q=new Uint16Array(raw,17821*12,17662*4),tri=new Uint32Array(q.length/4*6);
  for(let i=0,j=0;i<q.length;i+=4,j+=6)tri.set([q[i],q[i+1],q[i+2],q[i],q[i+2],q[i+3]],j);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(v,3));geo.setIndex(new T.BufferAttribute(tri,1));geo.computeBoundingBox();geo.computeVertexNormals();
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(420,480);renderer.outputColorSpace=T.SRGBColorSpace;
  document.body.append(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color(0x131924);
  const studio=createHairStudio(renderer,scene,[],()=>{});if(!studio.environmentSupported)throw Error('WebGL HDR not supported');
  const mat=new T.MeshStandardMaterial({color:0xaeb8c0,roughness:.68,envMapIntensity:.8});
  const head=new T.Mesh(geo,mat);head.receiveShadow=true;scene.add(head);
  const bounds=geo.boundingBox.clone(),centre=bounds.getCenter(new T.Vector3());
  const top=centre.clone();top.y=bounds.max.y-(bounds.max.y-bounds.min.y)*.28;
  const ray=new T.Raycaster(),guides=[];
  for(let i=0;i<40;i++){
   const a=i*2.399963,u=.10+1.1*(i%37)/36,d=new T.Vector3(Math.sin(u)*Math.cos(a),Math.cos(u),Math.sin(u)*Math.sin(a));
   ray.set(top.clone().addScaledVector(d,1),d.clone().negate());const hit=ray.intersectObject(head,false)[0];
   const n=hit.face.normal.clone();if(n.dot(d)<0)n.negate();const p=hit.point.clone().addScaledVector(n,.003),t=new T.Vector3(.013,-.045,.025);
   guides.push(makeGuide(i+1,'Crown',[p.toArray(),p.clone().addScaledVector(n,.015).addScaledVector(t,.5).toArray(),p.clone().addScaledVector(n,.021).add(t).toArray()],n.toArray(),{width:.035,taper:.4,twist:0,segments:12,arch:.16}));
  }
  const appearance=defaultAppearance(),renderSettings={...DEFAULT_RENDER_SETTINGS,quality:'draft'};
  const fibre=makeFibreRender(guides,{density:12,samples:20},appearance,studio.settings,renderSettings,480,geo);
  scene.add(fibre);bounds.union(fibre.geometry.boundingBox);studio.layout(bounds);
  const camera=new T.OrthographicCamera(-.2,.2,.23,-.23,.01,5);
  camera.position.copy(centre).add(new T.Vector3(.18,.08,.85));camera.lookAt(centre);
  const canvas=document.createElement('canvas');canvas.width=420;canvas.height=480;const ctx=canvas.getContext('2d');
  function pixels(){updateFibreRender(fibre,appearance,studio.settings,renderSettings,480,studio.enabled);renderer.render(scene,camera);ctx.drawImage(renderer.domElement,0,0);return ctx.getImageData(0,0,420,480).data}
  function diff(a,b){let n=0,total=0;for(let i=0;i<a.length;i+=4){let d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>1)n++;total+=d}return {n,total}}
  pixels();const base=pixels(),originalMap=scene.environment;
  studio.set({environment:'softbox',environmentStrength:70});const soft=pixels(),softMap=scene.environment;
  if(!softMap||softMap.mapping!==T.CubeUVReflectionMapping||softMap.type!==T.HalfFloatType)throw Error('PMREM output missing');
  if(Math.abs(mat.envMapIntensity-.56)>1e-9)throw Error('PBR strength not applied');
  studio.set({environmentStrength:20});const weak=pixels();if(scene.environment!==softMap)throw Error('Strength incorrectly regenerated map');
  studio.set({environment:'warm',environmentStrength:70});const warm=pixels();if(scene.environment===softMap)throw Error('Warm map not regenerated');
  studio.set({environment:'cool'});const cool=pixels();
  studio.set({environment:'off'});const offBeforeHide=pixels();
  studio.set({environment:'cool'});pixels();
  // Test fibre shader separately by rendering actual dense fibres without the head.
  head.visible=false;const coolFibre=pixels();studio.set({environment:'off'});const offFibre=pixels();
  head.visible=true;studio.layout(bounds);const off=pixels();
  if(scene.environment!==originalMap||mat.envMapIntensity!==.8)throw Error('Off failed to restore material');
  const baselineDiff=diff(base,offBeforeHide);
  // The software GPU's antialiased depth pass is not byte-identical across
  // repeated draw/PMREM shader transitions. Require sub-colour-step average
  // deviation and restored exact environment/intensity state above.
  if(baselineDiff.total/(420*480)>.5||baselineDiff.total>diff(base,soft).total*.15)throw Error('Off did not restore original appearance: '+JSON.stringify(baselineDiff));
  studio.set({environment:'warm'});pixels();let low=renderer.info.memory.textures,high=low;
  for(let i=0;i<6;i++){studio.set({environment:['cool','softbox','warm'][i%3]});pixels();high=Math.max(high,renderer.info.memory.textures)}
  if(high-low>2)throw Error('Environment map memory appears unbounded');
  studio.set({environment:'off'});pixels();
  const d={baseToSoft:diff(base,soft),softToWeak:diff(soft,weak),softToWarm:diff(soft,warm),warmToCool:diff(warm,cool),fibreOnly:diff(coolFibre,offFibre),offRestoration:baselineDiff,texturesMin:low,texturesMax:high};
  if(Object.entries(d).some(([k,v])=>k!=='offRestoration'&&typeof v==='object'&&v.n<100))throw Error('No lighting change: '+JSON.stringify(d));
  renderer.dispose();return d;
 }""")
 assert not errors,errors
 print('PASS H18 WebGL PMREM and matching fibres; Off baseline within sub-colour-step average, distinct profiles, strength reuses map, bounded textures:',result)
 b.close()
