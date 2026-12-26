// Runs in the extension popup. Injection uses only the current user-invoked tab.
// The host page never receives questions, answers, account data or a session key.
async function pinConversation(){
 if(busy)return;
 const conversation=tabs.get($('conversation').value);
 if(!conversation){status('Escolha uma conversa antes de fixar.');return;}
 busy=true;sync();
 let listener,timer;
 try{
  const tab=await currentTab();
  if(!tab.url.startsWith('https://')||tab.id===conversation.id)throw Error('Abra a extensão na outra aba HTTPS em que quer conversar.');
  const key=crypto.randomUUID();
  const frameURL=api.runtime.getURL('float.html');
  let complete;
  const connected=new Promise(resolve=>{complete=resolve;});
  listener=(msg,sender,respond)=>{
   if(sender.id!==api.runtime.id||sender.tab?.id!==tab.id||!sender.frameId||
      sender.url?.split('#')[0]!==frameURL||msg?.type!=='LIA_FLOAT_ATTACH'||msg.key!==key)return false;
   api.runtime.onMessage.removeListener(listener);
   respond({id:conversation.id,thread:conversation.thread});
   complete(true);return false;
  };
  api.runtime.onMessage.addListener(listener);
  timer=setTimeout(()=>complete(false),7000);
  const [result]=await api.scripting.executeScript({target:{tabId:tab.id},func:mountCompanion,args:[frameURL+'#'+key,tab.url]});
  if(result?.result!==true||!await connected)throw Error('A página ou o navegador não permitiu fixar o chat. Use a janela da extensão.');
  status('Chat fixado. Feche pelo × na página.');
 }catch(error){status(error.message||'Não foi possível fixar nesta aba.');}
 finally{
  clearTimeout(timer);if(listener)api.runtime.onMessage.removeListener(listener);
  busy=false;sync();
 }
}

// Executed in the isolated world of the selected top-level tab. Only the drag
// handle and frame placement belong here. Input lives on the extension origin.
function mountCompanion(url,expectedURL){
 if(window.top!==window||location.href!==expectedURL||!expectedURL.startsWith('https://'))return false;
 const slot=Symbol.for('dev.liaai.floating.close');
 globalThis[slot]?.();
 const host=document.createElement('aside');
 const root=host.attachShadow({mode:'closed'});
 const css=(node,style)=>{for(const [prop,value] of Object.entries(style))node.style.setProperty(prop,value,'important');};
 css(host,{all:'initial',display:'block',position:'fixed','z-index':'2147483646',margin:'0',padding:'0',isolation:'isolate',direction:'ltr'});
 const box=document.createElement('div');
 css(box,{background:'#fff',color:'#24203b','box-shadow':'0 8px 40px #170d3a44',border:'1px solid #dcd6f0','border-radius':'18px',overflow:'hidden',font:'600 15px system-ui',display:'flex','flex-direction':'column'});
 const bar=document.createElement('div');
 css(bar,{display:'flex',gap:'4px',padding:'5px',background:'#efeafb','align-items':'center','flex-shrink':'0'});
 const control=(text,label)=>{
  const node=document.createElement('button');node.type='button';node.textContent=text;node.setAttribute('aria-label',label);
  css(node,{font:'inherit',color:'#44289f',background:'transparent','border-radius':'9px',border:'0',padding:'6px','min-width':'36px',height:'36px',cursor:'pointer'});
  bar.append(node);return node;
 };
 const handle=control('LIA AI','Mover painel da LIA'),min=control('−','Minimizar'),close=control('×','Fechar chat nesta aba');
 css(handle,{flex:'1',cursor:'move','touch-action':'none','user-select':'none','text-align':'left'});
 const frame=document.createElement('iframe');
 frame.title='Conversa com a LIA';frame.referrerPolicy='no-referrer';
 frame.allow="camera 'none'; microphone 'none'; display-capture 'none'; geolocation 'none'";
 css(frame,{display:'block',width:'100%',border:'0',flex:'1','min-height':'0'});
 let compact=false,drag=null,x=null,y=null;
 const view=window.visualViewport;
 function place(){
  const w=view?.width||innerWidth,h=view?.height||innerHeight;
  const width=Math.max(1,Math.min(compact?168:345,w-22)),height=Math.max(1,Math.min(compact?46:446,h-22));
  x=Math.max(0,Math.min(x??w-width-14,w-width-3));y=Math.max(0,Math.min(y??h-height-14,h-height-3));
  css(box,{width:width+'px',height:height+'px'});
  css(host,{left:(x+(view?.offsetLeft||0))+'px',top:(y+(view?.offsetTop||0))+'px'});
 }
 function remove(){
  if(globalThis[slot]!==remove)return;
  delete globalThis[slot];window.removeEventListener('pagehide',remove);window.removeEventListener('resize',place);
  view?.removeEventListener('resize',place);view?.removeEventListener('scroll',place);host.remove();
 }
 globalThis[slot]=remove;
 close.onclick=remove;
 min.onclick=()=>{compact=!compact;css(frame,{display:compact?'none':'block'});min.textContent=compact?'+':'−';min.setAttribute('aria-label',compact?'Expandir':'Minimizar');place();};
 handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX-x,y:e.clientY-y};};
 handle.onpointermove=e=>{if(drag?.id===e.pointerId){x=e.clientX-drag.x;y=e.clientY-drag.y;place();}};
 handle.onlostpointercapture=()=>{drag=null;};
 handle.onkeydown=e=>{
  const delta={ArrowUp:[0,-22],ArrowDown:[0,22],ArrowRight:[22,0],ArrowLeft:[-22,0]}[e.key];
  if(delta){e.preventDefault();x+=delta[0];y+=delta[1];place();}
 };
 window.addEventListener('pagehide',remove);window.addEventListener('resize',place);
 view?.addEventListener('resize',place);view?.addEventListener('scroll',place);
 frame.src=url;box.append(bar,frame);root.append(box);place();document.documentElement.append(host);
 return true;
}
$('pin').onclick=pinConversation;
