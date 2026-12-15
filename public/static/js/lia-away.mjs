// Only an OS-owned presentation can outlive the foreground tab. Keep its
// state independent of screen sharing, the microphone and the in-page dock.
export function outsideTab({video,pip,changed,onExit,doc=document,delay=4000}){
 let phase='inline',epoch=0,timer,closing=false;
 const cancelWait=()=>{clearTimeout(timer);timer=null;};
 const set=next=>{phase=next;changed?.();};
 const available=()=>pip.supported();
 function reconcile(){
  const shown=pip.active();
  if(shown){
   cancelWait();
   if(closing){void pip.stop().catch(()=>{});return;}
   if(phase!=='outside')set('outside');
  }else if(phase==='outside'){
   cancelWait();video.pause();set('inline');onExit?.();
  }
 }
 function fail(ticket){
  if(ticket!==epoch)return;
  cancelWait();
  if(pip.active()){reconcile();return;}
  video.pause();set('retry');
 }
 function open(){
  if(phase==='opening'||pip.active()){reconcile();return;}
  const ticket=++epoch;
  closing=false;
  if(!available()){
   // WebKit sometimes reports support only once a real frame is decoded.
   set('manual');
   try{void Promise.resolve(video.play()).catch(()=>{});}catch{}
   return;
  }
  set('opening');
  timer=setTimeout(()=>fail(ticket),delay);
  // No await, permission dialog or timer before the gesture-sensitive call.
  try{
   void pip.start().then(()=>{
    if(ticket!==epoch){if(closing)void pip.stop().catch(()=>{});return;}
    reconcile();
   },()=>fail(ticket));
  }catch{fail(ticket);}
 }
 async function stop(){
  ++epoch;closing=true;cancelWait();
  const active=pip.active()||phase==='outside';
  if(phase!=='inline')set('inline');
  try{await pip.stop();}catch{video.pause();}
  if(active)onExit?.();
  if(pip.active()){closing=false;set('outside');}
 }
 function event(){
  if(!pip.active()&&phase==='opening')return;
  reconcile();
 }
 for(const type of ['enterpictureinpicture','leavepictureinpicture','webkitpresentationmodechanged'])video.addEventListener(type,event);
 video.addEventListener('loadedmetadata',()=>{if(phase==='manual'&&available())set('retry');});
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)reconcile();});
 return {open,stop,available,phase:()=>phase,unblock:()=>{closing=false;},active:()=>pip.active()};
}

export function clampPosition(pos,view,box){
 const top=view.offsetTop||0,left=view.offsetLeft||0;
 const dx=Math.max(0,view.width-box.width),dy=Math.max(0,view.height-box.height);
 return {left:left+Math.max(0,Math.min(dx,pos.x)),top:top+Math.max(0,Math.min(dy,pos.y))};
}
