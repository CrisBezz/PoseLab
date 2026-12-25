// Viewport-only chord recognizer. Recognize only a complete, quick,
// overlapping 2/3-touch tap; never act on a navigation drag or mixed input.
export function createTouchHistory({maxMove=10,maxTime=400,maxJoin=180,maxRelease=200}={}){
 let active=new Map(),started=0,peak=0,firstRelease=null,invalid=false;
 const reset=()=>{active.clear();started=peak=0;firstRelease=null;invalid=false};
 return {
  get active(){return active.size>0},
  block(){if(active.size)invalid=true},
  down(id,x,y,time,blocked=false){
   if(!active.size){reset();started=time}
   if(active.has(id))return;
   if(time-started>maxJoin||firstRelease!==null||blocked)invalid=true;
   active.set(id,[x,y]);
   peak=Math.max(peak,active.size);
   if(peak>3)invalid=true;
  },
  move(id,x,y){const p=active.get(id);if(p&&Math.hypot(x-p[0],y-p[1])>maxMove)invalid=true},
  up(id,x,y,time,blocked=false){
   if(!active.has(id))return null;
   this.move(id,x,y);
   if(firstRelease===null)firstRelease=time;
   if(blocked)invalid=true;
   active.delete(id);
   if(active.size)return null;
   const result=!invalid&&time-started<=maxTime&&time-firstRelease<=maxRelease&&(peak===2||peak===3)?(peak===2?'undo':'redo'):null;
   reset();return result;
  },
  cancel(id){if(active.has(id)){invalid=true;active.delete(id);if(!active.size)reset()}},
  reset
 };
}
