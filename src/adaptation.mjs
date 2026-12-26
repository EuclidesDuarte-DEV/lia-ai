// No separate transcript or model training. Only values in these finite sets
// can travel between conversations, and only after the account opts in.
import {clean} from './neural.mjs';
const labels={
 short:'Respostas curtas e diretas',detailed:'Explicações detalhadas',
 examples:'Usar exemplos práticos',plain:'Evitar exemplos desnecessários',
 bullets:'Organizar em tópicos',prose:'Escrever em texto corrido',
 docx:'Documentos em Word',pdf:'Documentos em PDF',
 portrait:'vertical',landscape:'horizontal',square:'quadrado'
};
const aspect=s=>/\b(?:vertical|verticais|9:16|reels|stories|tiktok)\b/.test(s)?'portrait':/\b(?:horizontal|horizontais|16:9)\b/.test(s)?'landscape':/\b(?:quadrad[oa]s?|1:1)\b/.test(s)?'square':undefined;
const normalize=s=>clean(s).trim().replace(/[.! ]+$/,'').replace(/\s+/g,' ');
export function signals(text){
 const s=normalize(text).replace(/^(?:(?:lia|na verdade|correcao|nao(?=,)|de agora em diante|daqui pra frente|sempre|por favor)[, ]+)+/,'');
 if(s.length>160||/[\n"'@<>]|https?:|senha|token|\d{5,}/i.test(text))return {};
 const values={};
 if(/^(?:(?:eu )?(?:prefiro|gosto de|quero sempre) (?:respostas?|explicacoes?) (?:mais )?(?:curtas?|diretas?|objetivas?|resumidas?)|(?:seja|responda|responde|fala) (?:sempre )?(?:mais )?(?:diret[oa]|breve|resumid[oa]|curto)|(?:a resposta |isso )?(?:ficou|esta|ta) (?:muito )?long[oa](?: demais)?)$/.test(s))values.length='short';
 if(/^(?:(?:eu )?(?:prefiro|gosto de|quero sempre) (?:respostas?|explicacoes?) (?:mais )?(?:detalhadas?|completas?|passo a passo)|(?:explique|explica|detalhe) sempre (?:melhor|passo a passo|com mais detalhes)|(?:ficou|esta|ta) muito (?:curt[oa]|resumid[oa]|superficial))$/.test(s))values.length='detailed';
 const style=s.match(/^(?:(?:eu )?prefiro (?:respostas? )?|(?:responda|explique|escreva) sempre )(?:em )?(topicos|texto corrido|com exemplos(?: praticos)?|sem exemplos)$/);
 if(style){
  if(style[1].includes('exemplos'))values.examples=style[1].startsWith('com')?'examples':'plain';
  else values.layout=style[1]==='topicos'?'bullets':'prose';
 }
 const next=s.match(/^para (?:os proximos videos|as proximas (?:imagens|fotos)),? (?:eu )?prefiro (?:na |em )?(vertical|horizontal|quadrado|9:16|16:9|1:1)$/);
 if(next)values[s.includes('videos')?'video':'image']=aspect(next[1]);
 const pref=s.match(/^(?:(?:eu )?(?:prefiro|quero sempre)|(?:faca|gere|crie|mande|envie|salve) sempre) (?:os |as |meus |minhas )?(documentos?|arquivos?|relatorios?|fotos?|imagens|imagem|videos?) (?:em |no formato |na |na posicao )?(pdf|word|docx|vertical|horizontal|verticais|horizontais|quadrad[oa]s?|9:16|16:9|1:1)$/);
 if(pref){
  const [,target,format]=pref;
  if(/^(documento|arquivo|relatorio)/.test(target)){
   if(/^(pdf|word|docx)$/.test(format))values.document=format==='pdf'?'pdf':'docx';
  }else if(aspect(format))values[target.startsWith('video')?'video':'image']=aspect(format);
 }
 return values;
}
export function isPreference(text){
 return Object.keys(signals(text)).length>0||/^(?:lia[, ]+)?(?:eu )?(?:prefiro|gosto de|nao gosto de|minha preferencia e)\b/.test(normalize(text));
}
export function profileFrom(rows){
 const values={};
 for(const row of [...rows].sort((a,b)=>a.id-b.id))Object.assign(values,signals(row.user));
 return values;
}
export function describeProfile(p){
 return Object.entries(p).map(([k,v])=>k==='video'?'Vídeo em formato '+labels[v]:k==='image'?'Imagem em formato '+labels[v]:labels[v]).filter(Boolean);
}
export function responseStyle(p,query){
 const q=normalize(query);
 const selected=[...(!/\b(?:resuma|resumo|breve|curt[oa]|detalh\w*|passo a passo|uma frase|linhas|palavras|diret[oa]|complet[oa]|extens[oa])\b/.test(q)?[p.length]:[]),
  ...(!/\b(?:exemplos?|exemplifique)\b/.test(q)?[p.examples]:[]),
  ...(!/\b(?:tabela|lista|json|codigo|markdown|topicos|texto corrido|paragrafos?)\b/.test(q)?[p.layout]:[])].filter(Boolean);
 return selected.length?'\nPreferências de estilo para respostas comuns, subordinadas ao pedido atual e ao formato da ferramenta. '+selected.map(x=>labels[x]).join('. ')+'.':'';
}
const key=e=>'adapt-v59:'+e.account.id;
const db=(e,q,...a)=>e.DB.prepare(q).bind(...a);
export async function setAdaptation(e,enabled){
 if(e.account.guest)return;
 if(!enabled){await db(e,'DELETE FROM lia3_meta WHERE key=?',key(e)).run();return;}
 // Set the starting point once. Saving other settings must not reset it.
 await db(e,'INSERT OR IGNORE INTO lia3_meta(key,value) SELECT ?,CAST(COALESCE(MAX(id),0) AS TEXT) FROM lia3_turns WHERE user_id=?',key(e),e.account.id).run();
}
export async function adaptationStart(e){
 if(e.account.guest)return null;
 const r=await db(e,'SELECT value FROM lia3_meta WHERE key=?',key(e)).first();
 return r&&/^\d+$/.test(r.value)?Number(r.value):null;
}
export async function personalProfile(e,history,start){
 if(history===undefined){
  const local=await db(e,'SELECT id,user FROM lia3_turns WHERE user_id=? AND thread_id=? AND length(user)<=180 ORDER BY id DESC LIMIT 40',e.account.id,e.thread||'').all();
  history=local.results;
 }
 if(start===undefined)start=await adaptationStart(e);
 if(start===null)return profileFrom(history);
 const rows=await db(e,'SELECT id,user FROM lia3_turns WHERE user_id=? AND id>? AND created_at>=? AND length(user)<=180 ORDER BY id DESC LIMIT 200',e.account.id,start,Math.floor(Date.now()/1000)-90*86400).all();
 // Explicit corrections from this conversation still count before opt-in.
 return profileFrom([...rows.results,...history]);
}
export function adaptPlan(plan,p,request,hasImage){
 if(plan.action==='chat'||plan.action==='clarify'||plan.action==='capabilities')return plan;
 const q=normalize(request);
 for(const step of plan.steps||[plan]){
  const kind=step.kind||step.action;
  if(!hasImage&&['image','video'].includes(kind)&&p[kind]&&!aspect(q)&&!/\b(?:retrato|paisagem|panorama|proporcao|formato original)\b/.test(q))
   step.aspect=p[kind];
  if(kind==='document'&&p.document&&step.formats?.length===1&&step.formats[0]==='docx'&&!step.previous&&!/\b(?:word|wrod|wrd|docx?|pdf|pfd)\b/.test(q))
   step.formats=[p.document];
 }
 return plan;
}
