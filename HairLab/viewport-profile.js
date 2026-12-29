// Opt-in device-local performance sample. No forced quality or geometry changes.
// RAF interval includes browser scheduling and rendering; JS submission is not GPU time.
export function createViewportProfile(onFinish,{duration=2200,warmup=3}={}){
 let sample=null;
 return {
  get active(){return sample!==null},
  start(label){sample={label,frames:0,last:null,first:null,intervals:[],cpu:[]}},
  cancel(){sample=null},
  frame(time,submit,stats){
   if(!sample)return;
   const s=sample;s.frames++;
   if(s.frames<=warmup){s.last=time;return}
   if(s.first===null){s.first=time;s.last=time;return}
   if(time>s.last&&Number.isFinite(submit)){s.intervals.push(time-s.last);s.cpu.push(submit);s.last=time}
   if(time-s.first<duration||!s.intervals.length)return;
   const elapsed=time-s.first,sorted=s.intervals.slice().sort((a,b)=>a-b);
   const result={label:s.label,fps:s.intervals.length*1000/elapsed,p95:sorted[Math.ceil(sorted.length*.95)-1],cpu:s.cpu.reduce((a,b)=>a+b,0)/s.cpu.length,frames:s.intervals.length,...stats};
   sample=null;onFinish(result);
  }
 };
}
