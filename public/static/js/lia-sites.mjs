// The panel and its session stay in the first party. Sites never receive the
// conversation, a permission grant, a referrer or a channel to the assistant.
export function siteAddress(raw, origin) {
 const text=raw.trim();
 if(!text||text.startsWith('/')||text.length>4096||/[\\\s]/.test(text))return null;
 try{
  const url=new URL(/^[a-z][a-z0-9+.-]*:/i.test(text)?text:'https://'+text);
  if(url.protocol!=='https:'||url.origin===origin||url.username||url.password||!url.hostname.includes('.'))return null;
  return url;
 }catch{return null;}
}

export function createSites({onClose,onUse,external}){
 const host=document.createElement('section');
 host.className='lia-browse';host.hidden=true;host.setAttribute('aria-label','Sites com o chat da LIA');
 host.innerHTML=`
  <form autocomplete="off">
   <input type="text" inputmode="url" spellcheck="false" autocapitalize="none" aria-label="Endereço do site" placeholder="Endereço do site" required maxlength="4096">
   <button type="submit">Abrir</button>
   <button type="button" class="sites-end" aria-label="Fechar todos os sites e voltar ao chat">Voltar</button>
  </form>
  <div class="sites-row" hidden><div class="sites-tabs" role="group" aria-label="Sites abertos"></div>
   <button type="button" class="lia-new-tab" title="Abrir o endereço original fora do painel">Outra aba</button>
  </div>
  <p role="status"></p>
  <div class="sites-hint">
   <div aria-hidden="true">✦</div><div><strong>Navegue com a LIA</strong>
   <p>Abra um site na barra acima. O chat acompanha você ao mudar de página aqui.</p></div>
  </div>
  <div class="sites-content"></div>`;
 const q=s=>host.querySelector(s), field=q('input'),row=q('.sites-row'),bar=q('.sites-tabs'),area=q('.sites-content'),info=q('p');
 const tabs=[];
 let current=null;
 function select(tab){
  current=tab;
  for(const item of tabs){
   item.frame.hidden=item!==tab;
   item.name.setAttribute('aria-pressed',String(item===tab));
  }
  row.hidden=!tab;q('.sites-hint').hidden=!!tab;
  field.value='';
  field.placeholder=tab?'Adicionar site':'Endereço do site';
  info.textContent=tab?'O chat fica aqui se você abrir outra aba. Alguns sites bloqueiam a exibição.':'Até três sites compatíveis. Mova o chat pelo título. Evite dados privados.';
  if(tab)tab.name.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function remove(tab){
  const i=tabs.indexOf(tab);if(i===-1)return;
  tabs.splice(i,1);tab.frame.remove();tab.group.remove();
  if(tab===current)select(tabs[i]||tabs.at(-1)||null);
 }
 function close(){
  for(const tab of tabs){tab.frame.remove();tab.group.remove();}
  tabs.length=0;select(null);host.hidden=true;
 }
 q('form').onsubmit=e=>{
  e.preventDefault();
  const url=siteAddress(field.value,location.origin);
  if(!url){info.textContent='Digite um site HTTPS externo sem usuário ou senha.';return;}
  let tab=tabs.find(t=>t.url===url.href);
  if(!tab){
   if(tabs.length>=3){info.textContent='Feche um dos três sites pelo × para abrir outro.';return;}
   const group=document.createElement('div'),name=document.createElement('button'),dismiss=document.createElement('button');
   const frame=document.createElement('iframe');
   frame.title='Site aberto a partir de '+url.hostname;
   frame.setAttribute('sandbox','allow-scripts');
   frame.referrerPolicy='no-referrer';
   frame.allow="camera 'none'; microphone 'none'; display-capture 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'; autoplay 'none'";
   name.type=dismiss.type='button';name.textContent=url.hostname;dismiss.textContent='×';
   dismiss.setAttribute('aria-label','Fechar '+url.hostname);
   tab={group,name,frame,url:url.href};tabs.push(tab);
   name.onclick=()=>{select(tab);onUse();};dismiss.onclick=()=>remove(tab);
   group.append(name,dismiss);bar.append(group);frame.src=url.href;area.append(frame);
  }
  field.blur();select(tab);onUse();
 };
 q('.lia-new-tab').onclick=()=>{if(current)external(current.url);};
 q('.sites-end').onclick=()=>{close();onClose();};
 select(null);
 return {host,close,open(){host.hidden=false;field.focus();},active:()=>!host.hidden};
}
