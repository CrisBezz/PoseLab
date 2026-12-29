// Treat the modelling workspace like a native editor: browser selection,
// image dragging and long-press callouts must not steal Pencil interactions.
// Native text entry and the Files picker stay intact.
export function installInteractionGuard(viewport,canvas){
 const editable=target=>target instanceof Element&&!!target.closest('textarea,input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=tel],input[type=password],input[type=number],[contenteditable]:not([contenteditable=false])');
 const forbid=e=>{if(!editable(e.target))e.preventDefault()};
 document.addEventListener('selectstart',forbid,true);
 document.addEventListener('dragstart',forbid,true);
 // Keep context menus available outside the viewport (e.g. navigation links).
 viewport.addEventListener('contextmenu',forbid,true);
 // Clear any stale browser selection when a new tool/navigation gesture begins.
 // Avoid cancelling native control activation: the actual canvas owns the drag.
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='pen'||e.pointerType==='touch'||e.button===0){
   const selection=document.getSelection();
   if(selection&&!selection.isCollapsed&&!editable(selection.anchorNode?.parentElement))selection.removeAllRanges();
  }
 },true);
}
