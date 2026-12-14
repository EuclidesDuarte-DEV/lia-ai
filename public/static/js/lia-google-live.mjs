// The Worker keeps the API key. The client only receives a single-use ticket.
export async function askGoogleLive({fetchOk,signal,frame,question,consent,Socket=WebSocket}){
 if(consent!==true)throw Error('Confirme o envio desta pergunta ao Google.');
 const res=await fetchOk('/api/live/token',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({google_live_consent:true}),signal});
 const {token,setup}=await res.json();
 signal.throwIfAborted();
 const endpoint='wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
 return new Promise((resolve,reject)=>{
  let socket,done=false,sent=false,reply='';
  const fail=()=>finish(Error('Gemini Live interrompido. Selecione a LIA para uma nova análise.'));
  const abort=()=>finish(Error('Análise interrompida.'));
  const timer=setTimeout(fail,45000);
  function finish(error){
   if(done)return;
   done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);
   try{socket?.close();}catch{}
   if(error)reject(error);else resolve(reply.trim());
  }
  signal.addEventListener('abort',abort,{once:true});
  try{
   socket=new Socket(endpoint+'?access_token='+encodeURIComponent(token));
   socket.binaryType='arraybuffer';
   socket.onerror=socket.onclose=fail;
   socket.onopen=()=>{try{if(!done)socket.send(JSON.stringify({setup}));}catch{fail();}};
   socket.onmessage=({data})=>{
    if(done)return;
    try{
     const msg=JSON.parse(typeof data==='string'?data:new TextDecoder().decode(data));
     if(msg.error||msg.goAway||msg.serverContent?.interrupted)return fail();
     if(msg.setupComplete&&!sent){
      sent=true;
      socket.send(JSON.stringify({realtimeInput:{video:{mimeType:'image/jpeg',data:frame.split(',')[1]}}}));
      socket.send(JSON.stringify({realtimeInput:{text:question}}));
      return;
     }
     // Keep LIA's own voice for playback. Discard audio chunks.
     if(!sent)return;
     const text=msg.serverContent?.outputTranscription?.text;
     if(typeof text==='string')reply+=text;
     if(reply.length>16000)return fail();
     if(msg.serverContent?.turnComplete)reply.trim()?finish():fail();
    }catch{fail();}
   };
  }catch{fail();}
 });
}
