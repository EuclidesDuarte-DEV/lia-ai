// The phrase is parsed locally after speech recognition. Recognition itself
// may use the browser's voice service. Only explicit wake words reach Vision.
export function voiceQuestion(phrase){
 const match=String(phrase||'').trim().match(/^(?:oi[,\s]+)?l[ií]a(?:[,\s.!?:-]+)(.+)$/iu);
 if(!match)return null;
 const text=match[1].trim();
 if(!text||text.length>2000)return null;
 if(/^(?:parar|encerrar|desligar)(?: (?:a )?(?:conversa|voz|tela|acompanhamento))?[.!? ]*$/i.test(text))return {stop:true};
 return {text};
}
export function voiceGuide({share,status,startMic,stopMic,canSend,ask,chat,note,changed}){
 let session=null;
 const current=()=>session?.live===true;
 function end(message='Voz com tela encerrada.'){
  const last=session;if(!last)return;
  session=null;clearTimeout(last.timer);
  stopMic();if(!last.voiceOnly&&(last.owned||last.live))share.stop();
  note(last.voiceOnly&&message==='Voz com tela encerrada.'?'Conversa por voz encerrada.':message);changed();
 }
 function valid(s){
  if(!s||s!==session)return false;
  const changedSource=s.voiceOnly?(share.active()||status().pending):(!share.active()||status().paused);
  if(changedSource||s.thread!==location.search||Date.now()>=s.until){
   end('Tela ou sessão interrompida. Autorize novamente para continuar.');return false;
  }
  return true;
 }
 function arm(s){
  clearTimeout(s.timer);s.until=Date.now()+180000;
  s.timer=setTimeout(()=>{if(session===s)end('Acompanhamento encerrado por inatividade.');},180000);
 }
 async function start(media,voiceOnly=false){
  if(session){end();return;}
  if(!canSend()||status().pending||status().paused){note('Conclua a pergunta atual e retire os anexos antes de começar.');return;}
  if(voiceOnly&&(!chat||share.active())){note("Encerre a captura antes de conversar só por voz.");return;}
  const s=session={thread:location.search,live:false,voiceOnly,owned:!voiceOnly&&!share.active()};
  arm(s);changed();
  try{
   if(s.owned&&!await share.start(media)){
    if(session===s)end(status().message||'A tela não foi autorizada.');
    return;
   }
   if(!valid(s))return;
   s.live=true;changed();startMic();
  }catch{if(session===s)end('Não consegui ativar a tela e o microfone.');}
 }
 function spoken(phrase){
  const s=session;
  if(!s)return;
  if(!s.live||!valid(s))return false;
  const command=voiceQuestion(phrase);
  if(!command)return false;
  if(command.stop){end();return false;}
  if(!canSend()){note('Aguarde a resposta ou remova o anexo.');return false;}
  arm(s);
  return async()=>{
   if(!valid(s))return;
   if(s.voiceOnly)await chat(command.text);
   else await ask(command.text,()=>valid(s));
  };
 }
 return {start,end,spoken,current,voiceOnly:()=>!!session?.voiceOnly,busy:()=>!!session,
  check:()=>{if(current())valid(session);},
  micOff:()=>{if(current())end('O microfone foi desligado.');}
 };
}
