const api=globalThis.browser||globalThis.chrome;
const $=id=>document.getElementById(id),ORIGIN='https://lia-ai.educamaisdigital.workers.dev';
let inspected=false,busy=false;
function sync(){ $('ask').disabled=busy||!inspected||!$('page').value.trim()||!$('question').value.trim();$('read').disabled=busy; }
function status(text){$('status').textContent=text;}
$('page').oninput=$('question').oninput=sync;
// Runs only in the user-authorized active tab after tapping Read.
async function readPage(){
 inspected=false;$('page').value='';$('answer').textContent='';busy=true;sync();
 try{
  const [tab]=await api.tabs.query({active:true,currentWindow:true});
  if(!tab?.id)throw Error('Nenhuma aba disponível.');
  const results=await api.scripting.executeScript({target:{tabId:tab.id},func:()=>{
   if(!['http:','https:'].includes(location.protocol))return {error:'Página protegida pelo navegador.'};
   const selected=window.getSelection()?.toString()?.trim();
   if(selected)return {text:selected.slice(0,10000)};
   // Read visible text nodes, never form values, editable fields, scripts or hidden nodes.
   const root=document.body;if(!root)return {error:'A página ainda não carregou.'};
   const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let text='',node;
   while((node=walk.nextNode())&&text.length<10000){
    const parent=node.parentElement;if(!parent||parent.closest('script,style,noscript,input,textarea,select,[contenteditable],[hidden],[aria-hidden="true"]'))continue;
    const style=getComputedStyle(parent),rect=parent.getBoundingClientRect();
    if(style.display==='none'||style.visibility!=='visible'||rect.width<=0||rect.height<=0||rect.bottom<0||rect.top>innerHeight)continue;
    const part=node.textContent.trim();if(part)text+=(text?'\n':'')+part;
   }
   return {text:text.slice(0,10000)};
  }});
  const result=results?.[0]?.result;if(result?.error)throw Error(result.error);
  if(!result?.text)throw Error('Nenhum texto acessível. Selecione um trecho da página.');
  $('page').value=result.text;inspected=true;status('Revise e remova dados privados antes de enviar.');
 }catch(e){status('Não consegui ler esta aba. Autorize a extensão no Safari. '+(e.message||''));}
 finally{busy=false;sync();}
}
$('read').onclick=readPage;
$('ask').onclick=async()=>{
 if(!inspected||busy||!$('page').value.trim()||!$('question').value.trim())return;
 busy=true;sync();status('Consultando a LIA…');$('answer').textContent='';
 try{
  const tabs=await api.tabs.query({url:ORIGIN+'/*'});
  const tab=tabs.find(t=>typeof t.url==='string'&&new URL(t.url).origin===ORIGIN&&['/conversar','/assistente','/assistente.html'].includes(new URL(t.url).pathname));
  if(!tab?.id)throw Error('Abra a LIA em outra aba do Safari e entre na conta antes de perguntar.');
  const r=await api.tabs.sendMessage(tab.id,{type:'LIA_PAGE_GUIDE',question:$('question').value.trim(),page:$('page').value.trim(),confirm_page:true});
  if(!r?.ok)throw Error(r?.message||'A aba da LIA não respondeu. Atualize-a e tente novamente.');
  $('answer').textContent=r.response;status('Resposta recebida. A LIA leu apenas o trecho autorizado.');
 }catch(e){status(e.message||'Não foi possível consultar a LIA.');}
 finally{busy=false;sync();}
};
$('open').onclick=()=>api.tabs.create({url:ORIGIN+'/conversar'});
sync();
