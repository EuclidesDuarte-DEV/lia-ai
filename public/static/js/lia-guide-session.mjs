import {screenChanged,cropScreen,WATCH_INTERVAL} from './lia-screen-watch.mjs?v=63';
import {guidePrompt} from './lia-guidance.mjs?v=63';

// One preview, one explicit authorization, one bounded series of observations.
export function guideSession({share,status,request,sample=cropScreen,notify,clock=Date.now,thread,level}){
 let current=null;
 function stop(message='Guia encerrado.',fresh=false){
  const s=current;
  if(!s)return;
  current=null;
  clearTimeout(s.timer);
  clearTimeout(s.expiry);
  s.controller.abort();
  if(s.owns)share.stop();
  notify({state:'idle',message,fresh,answer:s.answer||''});
 }
 function valid(s){
  if(s!==current)return false;
  const now=clock();
  if(s.thread!==thread()||now>=s.deadline||now-s.lastCheck>60000){
   stop('Sessão expirada. Revise a tela para continuar.');return false;
  }
  if(!s.print&&(!share.active()||status().paused||status().surface!==s.surface)){
   stop('A captura foi interrompida ou mudou. Confira a tela novamente.');return false;
  }
  return true;
 }
 function onStatus(next){
  if(current&&!current.print&&!current.starting&&(!next.active||next.paused||next.surface!==current.surface))
   stop('A captura foi interrompida. Nenhuma nova imagem será enviada.');
 }
 async function preview({goal,print}){
  if(current)throw Error('Encerre o guia antes de trocar a área.');
  if(!goal.trim())throw Error('Diga o que você quer fazer.');
  if(!print&&status().pending)throw Error('Conclua a seleção de tela em andamento.');
  const s=current={goal,print:!!print,owns:!print&&!share.active(),thread:thread(),starting:true,
   controller:new AbortController(),lastCheck:clock(),deadline:clock()+60000,count:0};
  notify({state:'preparing',message:'Preparando a prévia local…'});
  s.expiry=setTimeout(()=>{if(current===s)stop('A prévia expirou.');},60000);
  try{
   if(s.owns&&!await share.start()){
    if(current===s)stop(status().message||'Captura indisponível. Use um print.');
    return;
   }
   if(s!==current)return;
   s.starting=false;s.surface=status().surface;
   if(!valid(s))return;
   const frame=print?await print():await share.freshFrame();
   if(!valid(s))return;
   s.preview=await sample(frame,'full');
   if(!valid(s))return;
   s.shape=s.preview.shape;
   notify({state:'preview',frame:s.preview.jpeg,print:s.print,message:'Confira a imagem. Até aqui, nada foi enviado.'});
  }catch(e){if(current===s)stop(e.message);}
 }
 async function tick(s){
  if(!valid(s))return;
  s.lastCheck=clock();
  try{
   // A static window may not produce a new decoded frame. Poll locally first.
   if(!s.preview&&share.frame){
    const still=await sample(share.frame(),'full');
    if(!valid(s))return;
    if(still.shape!==s.shape)throw Error('A área mudou de tamanho. Revise a tela novamente.');
    if(!screenChanged(s.previous,still.signature)){
     s.timer=setTimeout(()=>void tick(s),WATCH_INTERVAL);return;
    }
   }
   const frame=s.preview||await sample(await share.freshFrame(),'full');
   s.preview=null;
   if(!valid(s))return;
   if(frame.shape!==s.shape)throw Error('A área mudou de tamanho. Revise a tela novamente.');
   if(screenChanged(s.previous,frame.signature)){
    notify({state:'active',message:'Analisando imagem '+(s.count+1)+' de '+s.max+'…',answer:s.answer});
    const response=await request('/api/workspace/screen/ask',{method:'POST',signal:s.controller.signal,
     headers:{'Content-Type':'application/json'},body:JSON.stringify({
      question:guidePrompt(s.goal,level()),frame:frame.jpeg,confirm_screen:true,monitor_region:true,
      live_source:s.print?'print':'screen',previous_observation:s.answer
     })});
    const data=await response.json();
    if(!valid(s))return;
    if(!data.screen_analyzed||!data.response)throw Error('Não recebi uma análise visual.');
    s.previous=frame.signature;s.answer=data.response.slice(0,1800);s.count++;
    if(s.count>=s.max){stop('Guia concluído após '+s.count+(s.count===1?' análise.':' análises.'),true);return;}
    notify({state:'active',fresh:true,message:'Observando mudanças · '+s.count+' de '+s.max,answer:s.answer});
    s.timer=setTimeout(()=>void tick(s),15000);
   }else s.timer=setTimeout(()=>void tick(s),WATCH_INTERVAL);
  }catch(error){if(s===current)stop('Guia interrompido. '+error.message);}
 }
 function authorize(automatic){
  const s=current;
  if(!s?.preview||s.max||!valid(s))return;
  s.max=automatic===true&&!s.print?3:1;
  s.deadline=clock()+180000;s.lastCheck=clock();clearTimeout(s.expiry);
  s.expiry=setTimeout(()=>{if(current===s)stop('Fim dos 3 minutos de acompanhamento.');},180000);
  return tick(s);
 }
 return {preview,authorize,stop,onStatus,busy:()=>!!current,live:()=>!!current?.max};
}
