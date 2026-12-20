// Only inspect the surface explicitly granted by the browser. No persistent image history.
const regions = {
 center: ['Centro', .2, .25, .6, .5],
 upper: ['Metade superior', .04, .05, .92, .4],
 lower: ['Metade inferior', .04, .54, .92, .4],
 full: ['Tela inteira (todos os apps visíveis)', 0, 0, 1, 1]
};
export const WATCH_INTERVAL=5000, SEND_INTERVAL=30000, SESSION_LIMIT=600000;
export function watchScopeAllowed(region,status){return !!status?.active&&!status.paused&&(region!=='full'||status.surface==='monitor');}
export function screenChanged(previous,current){
 if(!previous||previous.length!==current.length)return true;
 let total=0,changed=0;
 for(let i=0;i<current.length;i+=4){
  const delta=(Math.abs(previous[i]-current[i])+Math.abs(previous[i+1]-current[i+1])+Math.abs(previous[i+2]-current[i+2]))/3;
  total+=delta;if(delta>22)changed++;
 }
 const count=current.length/4;
 return count>0&&(total/count>=4||changed/count>=.035);
}
export async function cropScreen(frame, region) {
 const img = new Image(); img.src = frame; await img.decode();
 const [,x,y,w,h] = regions[region];
 const canvas = document.createElement('canvas');
 const sw = img.width*w, sh = img.height*h, scale = Math.min(1,960/sw,960/sh);
 canvas.width = Math.max(1,Math.round(sw*scale)); canvas.height = Math.max(1,Math.round(sh*scale));
 canvas.getContext('2d',{alpha:false}).drawImage(img,img.width*x,img.height*y,sw,sh,0,0,canvas.width,canvas.height);
 const jpeg = canvas.toDataURL('image/jpeg',.68);
 const thumb=document.createElement('canvas');thumb.width=32;thumb.height=32;
 const context=thumb.getContext('2d',{alpha:false,willReadFrequently:true});context.drawImage(canvas,0,0,32,32);
 const signature=context.getImageData(0,0,32,32).data;canvas.width=canvas.height=thumb.width=thumb.height=1;
 if(jpeg.length>380000)throw Error('Escolha uma área menor.');
 return {jpeg,signature,shape:img.width+'x'+img.height};
}
export function screenWatch(parent, share, request) {
 const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
 const box=el('details'),title=el('summary','Acompanhar mudanças na tela');
 const select=el('select');select.setAttribute('aria-label','Área da tela');
 for(const [id,[name]] of Object.entries(regions)){const opt=el('option',name);opt.value=id;select.append(opt);}
 const preview=el('button','Ver prévia local'),confirm=el('button','Autorizar acompanhamento por 10 minutos'),stop=el('button','Parar acompanhamento');
 const badge=el('button','Acompanhamento ativo · Parar'),image=el('img'),result=el('p'),notice=el('p');
 result.setAttribute('role','status');notice.setAttribute('role','status');image.alt='Área que poderá ser enviada à LIA';image.style.maxWidth='100%';
 for(const button of [preview,confirm,stop,badge])button.type='button';
 box.append(title,el('p','Confira a prévia antes de autorizar. A LIA verifica mudanças a cada 5 s e envia imagens quando necessário, no máximo uma vez a cada 30 s, por até 10 minutos. A tela inteira inclui outros aplicativos e pode expor dados privados. Pare antes de abrir senhas, bancos ou conversas privadas. Imagens podem ser processadas pelo servidor; o modo não salva capturas ou análises no histórico.'),select,notice,preview,image,confirm,stop,result);
 parent.append(box,badge);let epoch=0,timer,controller,shape,previous,granted=false,status={},deadline=0,lastCheck=0,lastSent=0,lastAnswer='';
 function reset(message=''){
  ++epoch;clearTimeout(timer);controller?.abort();controller=null;granted=false;previous=null;shape=null;deadline=lastCheck=lastSent=0;lastAnswer='';
  confirm.hidden=stop.hidden=badge.hidden=image.hidden=true;image.removeAttribute('src');select.disabled=false;preview.disabled=false;
  result.textContent=message;
 }
 function valid(){return share.active()&&watchScopeAllowed(select.value,status);}
 async function tick(id){
  try{
   const now=Date.now();
   if(now>=deadline)throw Error('Autorização de 10 minutos encerrada. Autorize novamente se desejar.');
   if(now-lastCheck>90000)throw Error('A página ficou suspensa. Autorize novamente.');
   if(!valid())throw Error('Captura indisponível ou escopo alterado.');
   lastCheck=now;
   const sample=await cropScreen(await share.freshFrame(),select.value);
   if(id!==epoch||!granted)return;
   if(!valid()||Date.now()>=deadline)throw Error('Autorização encerrada.');
   if(sample.shape!==shape)throw Error('Dimensões da tela alteradas. Revise a área novamente.');
   const changed=screenChanged(previous,sample.signature);
   if(changed)lastAnswer='';
   if(changed&&Date.now()-lastSent>=SEND_INTERVAL){
    lastSent=Date.now();controller=new AbortController();
    const response=await request('/api/workspace/screen/ask',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'Descreva brevemente a atividade e o conteúdo visível na captura atual. Não transcreva dados pessoais, financeiros, mensagens privadas, códigos ou credenciais. Se houver conteúdo sensível, informe apenas que é necessário pausar.',frame:sample.jpeg,confirm_screen:true,monitor_region:true})});
    const data=await response.json();
    if(id!==epoch)return;
    if(!valid()||Date.now()>=deadline)throw Error('Autorização encerrada.');
    if(!data.screen_analyzed)throw Error('Análise indisponível.');
    previous=sample.signature;lastAnswer=data.response;
   }
   result.textContent=(lastAnswer||'A imagem mudou. Aguardando nova análise…')+' · Última verificação: '+new Date().toLocaleTimeString('pt-BR');
   if(id===epoch)timer=setTimeout(()=>void tick(id),Math.min(WATCH_INTERVAL,Math.max(0,deadline-Date.now())));
  }catch(error){if(id===epoch)reset('Acompanhamento encerrado. '+error.message);}
 }
 preview.onclick=async()=>{
  reset();const id=epoch;preview.disabled=true;
  try{
   if(!valid())throw Error('A tela inteira precisa estar confirmada pelo navegador. Selecione Tela inteira no seletor.');
   const sample=await cropScreen(await share.freshFrame(),select.value);
   if(id!==epoch)return;
   if(!valid())throw Error('Captura alterada.');
   shape=sample.shape;image.src=sample.jpeg;image.hidden=false;confirm.hidden=false;
  }catch(error){if(id===epoch)reset(error.message);}
  finally{if(id===epoch)preview.disabled=false;}
 };
 confirm.onclick=()=>{
  if(!shape||granted||!valid())return;
  granted=true;deadline=Date.now()+SESSION_LIMIT;lastCheck=Date.now();lastSent=0;confirm.hidden=image.hidden=true;image.removeAttribute('src');select.disabled=preview.disabled=true;
  badge.hidden=stop.hidden=false;result.textContent='Acompanhando a captura autorizada…';void tick(epoch);
 };
 stop.onclick=badge.onclick=()=>reset('Acompanhamento encerrado.');select.onchange=()=>reset();
 window.addEventListener('pagehide',()=>reset(),{once:true});
 reset();box.hidden=true;
 const update=next=>{const changed=status.surface!==next.surface;status=next;box.hidden=!status.active;notice.textContent=status.surface==='monitor'?'Tela inteira confirmada pelo navegador.': 'O navegador não confirmou tela inteira. Apenas a superfície autorizada pode ser analisada.';if(!status.active||status.paused||changed)reset();};
 update.busy=()=>granted||!!shape;
 return update;
}
