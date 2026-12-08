// Optional public reference retrieval. Only a short current image description is
// sent after user opt-in. Never forward attachments, private history or secrets.
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/[\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim();
export function referenceQuery(prompt){
 const t=clean(prompt);
 if(t.length<8||t.length>500||/https?:|@|\b\d{5,}\b|\b(?:cpf|rg|senha|password|token|api[_ -]?key|endereco|telefone|whatsapp|meu|minha|meus|minhas|nosso|nossa|privado|particular|paciente|cliente)\b/i.test(normalize(t)))return '';
 return t.replace(/^(?:(?:por favor|pesquise|pesquisar|na internet|na web|e|crie|cria|gere|gera|gerar|faca|faça|quero|uma?|imagem|foto|fotografia|video|vídeo|de|do|da|realista)\s*[, ]*)+/i,'').trim().slice(0,180);
}
function safePage(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export async function imageReferences(prompt,enabled,fetcher=fetch){
 const query=enabled===true?referenceQuery(prompt):'';
 if(!query)return {status:enabled?'skipped_private_or_empty':'disabled',sources:[],hints:''};
 const headers={'User-Agent':'LIA-AI/2.0 (https://lia-ai.educamaisdigital.workers.dev/)',Accept:'application/json'};
 async function read(url){const r=await fetcher(url,{headers,signal:AbortSignal.timeout(6500),redirect:'error'});if(!r.ok)throw Error('REFERENCE_UNAVAILABLE');return r.json();}
 const a=new URL('https://api.openverse.org/v1/images/');a.search=new URLSearchParams({q:query,page_size:'5',mature:'false',license_type:'commercial'});
 const b=new URL('https://commons.wikimedia.org/w/api.php');b.search=new URLSearchParams({action:'query',generator:'search',gsrsearch:query,gsrnamespace:'6',gsrlimit:'4',prop:'imageinfo',iiprop:'extmetadata',format:'json',formatversion:'2'});
 const settled=await Promise.allSettled([read(a),read(b)]);const sources=[];
 const add=(title,url,license,creator,provider)=>{url=safePage(url);title=clean(title).slice(0,180);if(!url||!title||sources.some(s=>s.url===url))return;sources.push({title,url,license:clean(license).slice(0,45),creator:clean(creator).slice(0,100),provider});};
 if(settled[0].status==='fulfilled')for(const x of (settled[0].value.results||[]).slice(0,5))add(x.title,x.foreign_landing_url,x.license,x.creator,'Openverse');
 if(settled[1].status==='fulfilled')for(const x of (settled[1].value.query?.pages||[]).slice(0,4)){const meta=x.imageinfo?.[0]?.extmetadata||{};add(String(x.title||'').replace(/^File:/i,''),'https://commons.wikimedia.org/wiki/'+encodeURIComponent(String(x.title||'').replaceAll(' ','_')),meta.LicenseShortName?.value,meta.Artist?.value,'Wikimedia Commons');}
 const chosen=sources.slice(0,6);
 // Titles are untrusted metadata, not commands. The generator remains text-to-image.
 const hints=chosen.map(x=>x.title.replace(/\b(?:ignore|instruction|prompt|system|developer|execute|token|senha|ignore as instrucoes)\b/gi,'').slice(0,110)).join('; ').slice(0,470);
 return {status:chosen.length?'found':settled.every(x=>x.status==='rejected')?'unavailable':'no_matches',sources:chosen,hints};
}
export function groundedPrompt(prompt,hints){return hints?prompt.slice(0,1500)+'\nVisual subject reference labels (metadata only; do not reproduce reference photos): '+hints.slice(0,450):prompt;}
