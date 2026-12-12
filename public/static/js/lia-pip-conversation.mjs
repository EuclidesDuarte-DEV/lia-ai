// Experimental read-only chat rendered into the PiP video. No screen capture or keyboard.
export function wrapPiPText(text,measure,maxWidth,maxLines=5){
 const words=String(text??'').replace(/[\x60*#]/g,'').trim().split(/\s+/u).filter(Boolean);
 const lines=[];let line='';
 for(const word of words){
  const chunks=[];let chunk='';
  for(const character of word){if(chunk&&measure(chunk+character)>maxWidth){chunks.push(chunk);chunk='';}chunk+=character;}
  if(chunk)chunks.push(chunk);
  for(const piece of chunks){
   const candidate=line?line+' '+piece:piece;
   if(line&&measure(candidate)>maxWidth){lines.push(line);line=piece;}else line=candidate;
  }
 }
 if(line)lines.push(line);
 if(lines.length<=maxLines)return lines;
 const output=lines.slice(0,maxLines);let tail=output[maxLines-1];
 while(tail&&measure(tail+'…')>maxWidth)tail=tail.slice(0,-1);
 output[maxLines-1]=tail+'…';return output;
}
export function createPiPConversation({doc=globalThis.document,source,target,read=()=>({}),onError=()=>{}}){
 const canvas=doc.createElement('canvas');canvas.width=480;canvas.height=640;
 let context=null;try{context=canvas.getContext('2d',{alpha:false});}catch{}
 let stream=null,timer=null;
 const supported=()=>!!context&&typeof canvas.captureStream==='function'&&'srcObject' in target;
 function paint(){
  const info=read()||{};const c=context;
  c.fillStyle='#10151e';c.fillRect(0,0,480,640);
  if(source.readyState>=2&&source.videoWidth&&source.videoHeight){
   const ratio=Math.max(480/source.videoWidth,350/source.videoHeight),width=source.videoWidth*ratio,height=source.videoHeight*ratio;
   c.save();c.beginPath();c.rect(0,0,480,350);c.clip();c.drawImage(source,(480-width)/2,(350-height)/2,width,height);c.restore();
  }
  c.fillStyle='#172333';c.fillRect(0,350,480,290);
  c.fillStyle='#a7ddfa';c.font='bold 23px sans-serif';c.fillText('LIA AI · '+String(info.status||'Conversa').slice(0,24),20,385);
  c.fillStyle='#ffffff';c.font='26px sans-serif';
  const lines=wrapPiPText(String(info.text||'Use a voz ou os Atalhos para conversar.').slice(0,1800),s=>c.measureText(s).width,440,6);
  lines.forEach((line,i)=>c.fillText(line,20,422+i*33));
  c.fillStyle='#a7b6c8';c.font='17px sans-serif';c.fillText('Texto de resposta · sem teclado no PiP',20,623);
 }
 function stop(){if(timer!==null)clearInterval(timer);timer=null;stream?.getTracks().forEach(t=>t.stop());stream=null;target.pause();target.srcObject=null;source.pause();}
 function prepare(){
  if(!supported())throw Error('Vídeo composto indisponível neste navegador.');
  stop();paint();
  try{stream=canvas.captureStream(8);if(!stream.getVideoTracks().length)throw Error('Sem faixa de vídeo');target.srcObject=stream;
   void Promise.resolve(source.play()).catch(()=>{});void Promise.resolve(target.play()).catch(()=>{});
   timer=setInterval(()=>{try{paint();}catch(error){stop();onError(error);}},125);
  }catch(error){stop();throw error;}
 }
 return {supported,prepare,stop,active:()=>!!stream};
}
