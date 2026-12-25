// Orthographic artist reference sheet from the actual evaluated mesh.
// Render in an isolated scene using the existing WebGL context, never alter
// the current viewport camera, pose, visibility, selection or source geometry.
import * as T from './vendor/three.module.js';
const VIEWS=[['FRONT',0],['SIDE',90],['REAR',180],['THREE-QUARTER',35]];
export function referenceSheet(renderer,geometry,{bones=null,edges=null,width=1024,height=1280,light=false}={}){
 if(width<128||height<128||width>1024||height>1280)throw Error('Invalid reference sheet resolution.');
 const position=geometry.getAttribute('position'),box=new T.Box3().setFromBufferAttribute(position);
 const centre=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
 if(!Number.isFinite(size.length())||size.length()<1e-5)throw Error('Character has no usable size.');
 const worldWidth=Math.hypot(size.x,size.z),half=Math.max(size.y/2,worldWidth/(2*width/height))*1.17;
 const distance=Math.max(2,half*4),cam=new T.OrthographicCamera(-half*width/height,half*width/height,half,-half,.001,distance+half*4);
 const viewScene=new T.Scene();viewScene.background=new T.Color(light?0xd9dadd:0x3d4249);
 viewScene.add(new T.HemisphereLight(0xeaf1ff,0x787069,1.0));
 for(const [c,p,loc] of [[0xfff0db,1.65,[2,4,3]],[0xc2d8ff,.75,[-3,2,2]],[0xffffff,.8,[0,3,-3]],[0xf2eeee,.5,[1,2,-3]]]){
  const l=new T.DirectionalLight(c,p);l.position.set(...loc);viewScene.add(l);
 }
 const material=new T.MeshStandardMaterial({color:light?0x8b8984:0xa6a29a,roughness:.78,side:T.DoubleSide});
 viewScene.add(new T.Mesh(geometry,material));
 const dispose=[material];
 if(edges){
  material.polygonOffset=true;material.polygonOffsetFactor=1;material.polygonOffsetUnits=1;
  const g=new T.BufferGeometry();g.setAttribute('position',position);g.setIndex(new T.BufferAttribute(edges,1));
  const m=new T.LineBasicMaterial({color:0x34383c,opacity:.75,transparent:true,depthTest:true});
  const wire=new T.LineSegments(g,m);wire.renderOrder=2;viewScene.add(wire);dispose.push(g,m);
 }
 if(bones){
  const g=new T.BufferGeometry(),points=new Float32Array((bones.parents.length-1)*6);
  let at=0;for(let j=0;j<bones.parents.length;j++){const p=bones.parents[j];if(p<0)continue;points.set(bones.positions.subarray(p*3,p*3+3),at);points.set(bones.positions.subarray(j*3,j*3+3),at+3);at+=6}
  g.setAttribute('position',new T.BufferAttribute(points,3));const m=new T.LineBasicMaterial({color:0x1eb8e8,depthTest:false,transparent:true,opacity:.85});const lines=new T.LineSegments(g,m);lines.renderOrder=3;viewScene.add(lines);
  const ball=new T.SphereGeometry(Math.max(size.length()*.004,.002),10,8),dotmat=new T.MeshBasicMaterial({color:0xffc36e,depthTest:false});for(let j=0;j<bones.parents.length;j++){const dot=new T.Mesh(ball,dotmat);dot.position.fromArray(bones.positions,j*3);dot.renderOrder=4;viewScene.add(dot)}
  dispose.push(g,m,ball,dotmat);
 }
 const target=new T.WebGLRenderTarget(width,height,{depthBuffer:true});target.texture.colorSpace=T.SRGBColorSpace;
 const pixels=new Uint8Array(width*height*4),tile=document.createElement('canvas');tile.width=width;tile.height=height;
 const tileCtx=tile.getContext('2d'),image=tileCtx.createImageData(width,height);
 const out=document.createElement('canvas');out.width=2*width;out.height=2*height;const ctx=out.getContext('2d');
 const saved=renderer.getRenderTarget(),tone=renderer.toneMapping;
 try{
  renderer.toneMapping=T.NoToneMapping;
  for(let i=0;i<VIEWS.length;i++){
   const [label,deg]=VIEWS[i],a=T.MathUtils.degToRad(deg);cam.position.copy(centre).add(new T.Vector3(Math.sin(a)*distance,0,Math.cos(a)*distance));cam.lookAt(centre);cam.updateMatrixWorld();
   renderer.setRenderTarget(target);renderer.clear();renderer.render(viewScene,cam);renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
   for(let y=0;y<height;y++)image.data.set(pixels.subarray(y*width*4,(y+1)*width*4),(height-1-y)*width*4);
   tileCtx.putImageData(image,0,0);
   const x=i%2*width,y=Math.floor(i/2)*height;ctx.drawImage(tile,x,y);
   const band=Math.round(width*.060);
   ctx.fillStyle=light?'#f0f0f2':'#22272e';ctx.fillRect(x,y,width,band);
   ctx.fillStyle=light?'#2c323b':'#e8edf4';ctx.font='600 '+Math.floor(width*.023)+'px system-ui, sans-serif';ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillText(label,x+width*.028,y+band/2);
   ctx.textAlign='right';ctx.fillStyle=light?'#6c7078':'#b1becb';ctx.fillText('POSELAB',x+width*.97,y+band/2);
  }
  ctx.strokeStyle=light?'#b3b7bc':'#22272e';ctx.lineWidth=Math.max(2,width*.004);ctx.beginPath();ctx.moveTo(width,0);ctx.lineTo(width,out.height);ctx.moveTo(0,height);ctx.lineTo(out.width,height);ctx.stroke();
  return out;
 }finally{
  renderer.setRenderTarget(saved);renderer.toneMapping=tone;target.dispose();for(const resource of dispose)resource.dispose();
 }
}
