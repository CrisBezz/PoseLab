// P61 opt-in local timings. No model, images, filenames, account or UA data are retained.
// A rendered RAF interval includes browser scheduling; CPU submission is NOT GPU timing.
const limit=60,groupsLimit=32,frameLimit=512;
const pct=(a,p)=>a[Math.max(0,Math.ceil(a.length*p)-1)];
const finite=n=>Number.isFinite(n)&&n>=0;
export function summary(values){
 const a=values.filter(finite).slice().sort((x,y)=>x-y);
 if(!a.length)return null;
 return {samples:a.length,median:pct(a,.5),p95:pct(a,.95),max:a.at(-1)};
}
export function createDeviceProfile({now=()=>performance.now(),duration=2200,warmup=3,onChange=()=>{}}={}){
 let enabled=false,generation=0,operations=new Map(),view=null,lastView=null,viewReason='',startup=null,change=onChange;
 const signal=()=>change();
 function cancel(reason='Viewport measurement cancelled.'){if(!view)return;view=null;viewReason=reason;signal()}
 const api={
  get enabled(){return enabled},get active(){return !!view},
  onChange(fn){change=fn},
  markStartup(readyMs,prepared){if(startup===null&&finite(readyMs))startup={readyMs,prepared:!!prepared}},
  enable(v){v=!!v;if(v!==enabled){enabled=v;generation++;if(!enabled)cancel();signal()}},
  clear(){cancel();generation++;operations.clear();lastView=null;viewReason='';signal()},
  begin(name,context='Body'){
   if(!enabled)return null;
   return {name,context,generation,start:now()};
  },
  end(token,ok=true){
   if(!token||!enabled||token.generation!==generation)return;
   const ms=now()-token.start;if(!finite(ms))return;
   const key=token.name+' · '+token.context;
   if(!operations.has(key)){if(operations.size>=groupsLimit)operations.delete(operations.keys().next().value);operations.set(key,{samples:[],failed:0})}
   const set=operations.get(key);if(!ok)set.failed++;else{set.samples.push(ms);if(set.samples.length>limit)set.samples.shift()}
   // UI renders summaries on Workspace open, not on each pointer update.
  },
  start(context){if(view)return false;if(!enabled)api.enable(true);view={context,frames:0,first:null,last:null,intervals:[],cpu:[],started:now()};viewReason='Measuring actual rendered frames…';signal();return true},
  cancel,
  frame(time,submit,stats){
   if(!view)return;
   const v=view;if(!finite(time)||!finite(submit)||now()-v.started>10000){cancel('Measurement interrupted or too slow. Retry with a lighter viewport.');return}
   if(++v.frames<=warmup)return;
   if(v.first===null){v.first=v.last=time;return}
   if(time>v.last){v.intervals.push(time-v.last);v.cpu.push(submit);v.last=time}
   if(time-v.first<duration&&v.intervals.length<frameLimit)return;
   if(!v.intervals.length){cancel('Not enough actual rendered frames.');return}
   lastView={context:v.context,frames:v.intervals.length,fps:v.intervals.length*1000/(time-v.first),frameMs:summary(v.intervals),cpuSubmitMs:summary(v.cpu),triangles:stats.triangles,drawCalls:stats.drawCalls,pixelWidth:stats.pixelWidth,pixelHeight:stats.pixelHeight};
   view=null;viewReason='Viewport measurement complete.';signal();
  },
  report(){return {format:'PoseLab performance report',version:1,startup,view:lastView,viewReason,operations:[...operations].map(([label,v])=>({label,timingMs:summary(v.samples),failed:v.failed}))}}
 };
 return api;
}
export const deviceProfile=createDeviceProfile();
