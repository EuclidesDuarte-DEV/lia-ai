export const clean = v => String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const stop=new Set('para como voce quero isso estou pode sobre porque preciso agora aqui tudo entao esse essa quem fazer uma com que dos das qual quais seja seria ainda muito mais menos mesmo mesma isso fale diga saber pergunta resposta exemplo melhor explique detalhe continue continua certo correto hoje atual atualmente outra outro novo nova'.split(' '));
export const terms = v => [...new Set(clean(v).match(/[a-z0-9]{3,}/g)||[])].filter(w=>!stop.has(w)).slice(0,12);
export function rankNotes(rows,query){const t=terms(query);return rows.filter(r=>r.status==='published').map(r=>{const title=new Set(terms(r.title)),keywords=new Set(terms(r.keywords)),content=new Set(clean(r.content).match(/[a-z0-9]{3,}/g)||[]);return {r,score:t.reduce((s,w)=>s+6*Number(title.has(w))+3*Number(keywords.has(w))+Number(content.has(w)),0)};}).filter(x=>x.score>=3).sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.r);}
export const trusted = source => {try {const u=new URL(source);return u.protocol==='https:'&&['gov.br','bcb.gov.br','cert.br','nic.br','febraban.org.br'].some(h=>u.hostname===h||u.hostname.endsWith('.'+h));}catch{return false;}};
export function importable(n){return !!(n&&typeof n.id==='string'&&/^[\w-]{4,90}$/.test(n.id)&&['conhecimento','cenario','decisao'].includes(n.category)&&n.status==='published'&&n.visibility==='public'&&trusted(n.source)&&typeof n.content==='string'&&n.content.trim()&&n.content.length<=18000&&!/\b(?:\d{3}\.?\d{3}\.?\d{3}-?\d{2}|\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}|[\w.+-]+@[\w.-]+\.[a-z]{2,})\b/i.test(n.content+' '+n.summary));}
const db=(env,q,...p)=>env.DB.prepare(q).bind(...p);
const BASE='https://educa-digital.educamaisdigital.workers.dev/api/lia/neural';
// GET only, never invokes learning, publishing, training or writes in Educa+.
export async function syncNeural(env,fetcher=fetch){
 if(!env.EDUCA_NEURAL_READ_TOKEN||env.NEURAL_SYNC_ENABLED!=='true')return {enabled:false,imported:0};
 const get=async p=>{const r=await fetcher(BASE+p,{headers:{Authorization:'Bearer '+env.EDUCA_NEURAL_READ_TOKEN},redirect:'error',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Origem Neural indisponível: '+r.status);return r.json();};
 const {nodes}=await get('');if(!Array.isArray(nodes))throw Error('Exportação inválida');
 const eligible=nodes.filter(n=>['conhecimento','cenario','decisao'].includes(n.category)&&n.status==='published'&&n.visibility==='public'&&trusted(n.source)&&/^[\w-]{4,90}$/.test(n.id));
 const known=(await db(env,'SELECT id,revision FROM lia2_kb').all()).results;const versions=new Map(known.map(n=>[n.id,n.revision]));let imported=0;
 for(const n of eligible.filter(n=>versions.get(n.id)!==String(n.updated_at||'')).slice(0,8)){
  const {node}=await get('/nodes/'+encodeURIComponent(n.id));if(!importable(node)||node.id!==n.id)continue;
  await db(env,`INSERT INTO lia2_kb VALUES(?,?,?,?,?,?, 'published') ON CONFLICT(id) DO UPDATE SET title=excluded.title,content=excluded.content,keywords=excluded.keywords,source=excluded.source,revision=excluded.revision,status='published'`,node.id,String(node.title).slice(0,120),String(node.summary||node.content).slice(0,4000),String(node.keywords||'').slice(0,500),node.source,String(n.updated_at||'')).run();imported++;
 }
 // Never silently remove local records when the source listing is paginated.
 if(nodes.length<350){const ids=new Set(eligible.map(n=>n.id));for(const row of known.filter(r=>!r.revision.startsWith('educa-code-')&&!ids.has(r.id)).slice(0,8)){await db(env,"UPDATE lia2_kb SET status='archived' WHERE id=?",row.id).run();}}
 await db(env,"INSERT INTO lia2_sync VALUES('last_success',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",new Date().toISOString()).run();return {enabled:true,imported};
}
