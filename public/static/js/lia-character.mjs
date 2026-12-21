// All companion surfaces use the chat's own portrait. A still is also
// available before playback starts, on reduced motion and in the minimized chip.
export function portraitPhoto(doc,portrait){
 const photo=doc.createElement('img');
 photo.className='lia-face-photo';
 photo.src=portrait.querySelector('img.poster')?.src||new URL('/static/img/lia-lovable-poster.jpg',location.origin).href;
 photo.alt='Avatar original da LIA';
 photo.draggable=false;
 return photo;
}

export function characterState(node){
 node.classList.add('lia-character');
 function update(phase,vocal=false){
  const next=vocal?'speaking':phase==='listening'?'listening':phase==='thinking'?'thinking':'idle';
  if(node.dataset.mood!==next)node.dataset.mood=next;
 }
 update();
 return {node,update};
}

// Some PiP windows cannot fetch even same-origin assets from about:blank.
// Use the opener's decoded poster and active avatar frame, never the screen.
// The visible PiP window owns the paint clock. No second player or audio.
export function floatingCharacter(doc,portrait){
 const node=doc.createElement('div'),win=doc.defaultView;
 const poster=portrait.querySelector('img.poster');
 node.setAttribute('role','img');
 node.setAttribute('aria-label','Avatar original da LIA');
 function layer(name,width){
  const canvas=doc.createElement('canvas');
  canvas.className=name;
  canvas.width=width;canvas.height=width*16/9;
  node.append(canvas);
  return canvas.getContext('2d');
 }
 const backdrop=layer('lia-face-backdrop',90),face=layer('lia-face-frame',360);
 function follow(source){
  if(!face){
   node.replaceChildren(portraitPhoto(doc,portrait));
   return;
  }
  const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
  let frame,visible=true,disposed=false,lastPaint=-Infinity;
  function showPoster(){
   if(node.dataset.frame==='poster'||!poster?.naturalWidth)return;
   face.drawImage(poster,0,0,360,640);
   node.dataset.frame='poster';
  }
  function loadPoster(){
   backdrop?.drawImage(poster,0,0,90,160);
   if(node.dataset.frame!=='live')showPoster();
  }
  function paint(now){
   if(disposed)return;
   frame=win.requestAnimationFrame(paint);
   if(now-lastPaint<32)return;
   lastPaint=now;
   const clip=source();
   if(!clip||clip.readyState<2||clip.paused||clip.ended||clip.error){
    showPoster();
    return;
   }
   try{
    face.drawImage(clip,0,0,360,640);
    if(node.dataset.frame!=='live')node.dataset.frame='live';
   }catch{showPoster();}
  }
  function refresh(){
   win.cancelAnimationFrame(frame);
   if(disposed||!visible||doc.hidden)return;
   if(motion.matches)showPoster();
   else frame=win.requestAnimationFrame(paint);
  }
  if(poster?.naturalWidth)loadPoster();
  else poster?.addEventListener('load',loadPoster,{once:true});
  const observer=new win.IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();});
  observer.observe(node);
  motion.addEventListener('change',refresh);
  doc.addEventListener('visibilitychange',refresh);
  refresh();
  return ()=>{
   disposed=true;
   observer.disconnect();
   poster?.removeEventListener('load',loadPoster);
   motion.removeEventListener('change',refresh);
   doc.removeEventListener('visibilitychange',refresh);
   win.cancelAnimationFrame(frame);
  };
 }
 return {...characterState(node),follow};
}
