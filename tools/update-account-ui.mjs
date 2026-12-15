// Preserve the existing layout and replace obsolete single-owner instructions.
import {readFileSync,writeFileSync} from 'node:fs';
const path=new URL('../public/portal-assets/lia-access.js',import.meta.url);
let s=readFileSync(path,'utf8');
const edits=[
 ['Use a conta privada configurada no Worker.','Crie sua conta com nome, e-mail e senha de pelo menos 12 caracteres.'],
 ['Configuração de conta','Criar conta'],
 ['Acesso privado. A conta é configurada no Worker.','Seu histórico e sua memória são separados por conta. A verificação de e-mail ainda não está disponível.'],
 ["nameWrap.hidden=mode!=='register';","nameWrap.hidden=mode!=='register';document.getElementById('lia-account-name').required=mode==='register';document.getElementById('lia-account-password').minLength=mode==='register'?12:1;document.getElementById('lia-account-password').autocomplete=mode==='register'?'new-password':'current-password';document.getElementById('lia-account-password').placeholder=mode==='register'?'Pelo menos 12 caracteres':'Sua senha';"],
 ['form.reset();await refresh();closeModal();','form.reset();location.reload();']
];
for(const [old,next] of edits){if(s.includes(next))continue;if(!s.includes(old))throw Error('Unexpected account interface: '+old);s=s.replace(old,next);}
writeFileSync(path,s);

// A visitor is a server-issued private session, not a shared account.
const guestEdit=(old,next)=>{if(!s.includes(old))throw Error('Unexpected guest interface: '+old);s=s.replace(old,next);};
guestEdit('let session={authenticated:false,remaining:0,trial_limit:0};','let session={authenticated:false,remaining:null,trial_limit:0};let refreshing;');
guestEdit("indicator.textContent=session.authenticated?'✓ '+(session.name||'Minha conta'):'Entrar na LIA';","indicator.textContent=session.guest?'Visitante · Entrar':session.authenticated?'✓ '+(session.name||'Minha conta'):'Entrar na LIA';");
guestEdit("indicator.title=session.authenticated?'Clique para sair da conta':'Entrar ou criar conta';","indicator.title=session.authenticated&&!session.guest?'Clique para sair da conta':'Entrar ou criar conta';");
const refreshStart=s.indexOf('async function refresh(){'),refreshEnd=s.indexOf('function blocked()',refreshStart);
if(refreshStart<0||refreshEnd<0)throw Error('Account refresh missing');
s=s.slice(0,refreshStart)+`async function refresh(){
 if(refreshing)return refreshing;
 refreshing=(async()=>{
  try{
   const response=await call('/api/access/status');
   if(!response.ok)throw Error('Status indisponível');
   session=await response.json();
   if(!session.authenticated&&session.guest_available){
    const guest=await call('/api/access/guest',{method:'POST'});
    if(guest.ok){const status=await call('/api/access/status');if(status.ok)session=await status.json();}
   }
   if(indicator)updateIndicator();
   if(session.authenticated)window.dispatchEvent(new Event("lia-account-ready"));
  }catch(e){console.warn('LIA acesso: status temporariamente indisponível',e);session.remaining=0;}
 })();
 try{return await refreshing;}finally{refreshing=null;}
}
`+s.slice(refreshEnd);
guestEdit("const path=new URL(url,location.href).pathname;","const target=new URL(url,location.href),path=target.pathname;if(target.origin===location.origin&&path.startsWith('/api/')&&!path.startsWith('/api/access/')&&!session.authenticated&&session.remaining!==0)await refresh();");
guestEdit("if(!session.authenticated){openModal('login');return;}","if(!session.authenticated||session.guest){openModal('login');return;}");
guestEdit("if(!session.authenticated){openModal('login');e.preventDefault();e.stopImmediatePropagation();}","if(!session.authenticated&&session.remaining===0){openModal('login');e.preventDefault();e.stopImmediatePropagation();}");
writeFileSync(path,s);

// Login prompts are only for explicitly account-required mode. Visitor bootstrap
// failures are reported as service errors, never a demand to register.
guestEdit("function blocked(){if(!session.authenticated&&session.remaining===0){openModal('login');return true;}return false;}","function blocked(){if(!session.authenticated&&session.requires_account===true&&!session.guest_available){openModal('login');return true;}return false;}");
guestEdit("if(!session.authenticated && options?.method?.toUpperCase()==='POST' && (path.startsWith('/api/workspace/') || path==='/api/assistant/route') && session.remaining===0)","if(!session.authenticated && options?.method?.toUpperCase()==='POST' && (path.startsWith('/api/workspace/') || path==='/api/assistant/route') && session.requires_account===true&&!session.guest_available)");
guestEdit("&&!session.authenticated&&session.remaining!==0)await refresh();","&&!session.authenticated)await refresh();");
guestEdit("if(d.code==='signup_required'){session.remaining=0;updateIndicator();openModal('login');}","if(d.code==='signup_required'){void refresh().then(()=>{if(session.requires_account===true&&!session.guest_available&&!session.authenticated)openModal('login');});}");
guestEdit("if(!session.authenticated&&session.remaining===0){openModal('login');e.preventDefault();e.stopImmediatePropagation();}","if(blocked()){e.preventDefault();e.stopImmediatePropagation();}");
guestEdit("if(indicator)updateIndicator();","if(indicator)updateIndicator();if(session.guest&&modal)closeModal();");
writeFileSync(path,s);
// Force browsers to fetch the corrected script instead of retaining the old login gate.
const assistant=new URL('../public/assistente.html',import.meta.url);
const html=readFileSync(assistant,'utf8');
const updated=html.replace(/(\/?portal-assets\/lia-access\.js)(?:\?[^"'\s<>]*)?/g,'$1?v=guest-auto-r2');
if(updated===html&&!html.includes('lia-access.js?v=guest-auto-r2'))throw Error('Guest script cache hook missing');
writeFileSync(assistant,updated);

// Show a small remaining-messages indicator, and invite registration only on an actual visitor limit.
guestEdit("indicator.textContent=session.guest?'Visitante · Entrar':session.authenticated?'✓ '+(session.name||'Minha conta'):'Entrar na LIA';","indicator.textContent=session.guest?(session.plan?.remaining?'Visitante · '+session.plan.remaining.messages+' msgs':'Visitante · Entrar'):session.authenticated?'✓ '+(session.name||'Minha conta'):'Entrar na LIA';");
guestEdit("indicator.title=session.authenticated&&!session.guest?'Clique para sair da conta':'Entrar ou criar conta';","indicator.title=session.guest&&session.plan?.remaining?('Restantes hoje: '+session.plan.remaining.messages+' mensagens, '+Math.ceil(session.plan.remaining.voice/60)+' min estimados de voz, '+session.plan.remaining.images+' imagens, '+session.plan.remaining.videos+' vídeos, '+session.plan.remaining.documents+' documentos, '+session.plan.remaining.research+' pesquisas. Clique para criar conta ou entrar.'):session.authenticated&&!session.guest?'Clique para sair da conta':'Entrar ou criar conta';");
guestEdit("if(indicator)updateIndicator();if(session.guest&&modal)closeModal();","if(indicator)updateIndicator();");
guestEdit('  try{\n   const response=await call(\'/api/access/status\');','  try{\n   const previous=session.authenticated;\n   const response=await call(\'/api/access/status\');');
guestEdit('if(session.authenticated)window.dispatchEvent(new Event("lia-account-ready"));','if(session.authenticated&&!previous)window.dispatchEvent(new Event("lia-account-ready"));');
guestEdit(" if(path==='/api/chat' && response.ok){setTimeout(refresh,150);}"," if(target.origin===location.origin&&[429,403].includes(response.status)){response.clone().json().then(d=>{if(d.code==='GUEST_PLAN_LIMIT'||d.code==='GUEST_MEMORY'){openModal('register');heading.textContent='Continue sua experiência com a LIA';description.textContent=d.detail;}}).catch(()=>{});}\n if(target.origin===location.origin&&(options?.method||'GET').toUpperCase()==='POST'&&!path.startsWith('/api/access/')&&(response.ok||response.status===429)){setTimeout(refresh,150);}");
writeFileSync(path,s);
writeFileSync(assistant,readFileSync(assistant,'utf8').replace('lia-access.js?v=guest-auto-r2','lia-access.js?v=guest-auto-r2-plan1'));
