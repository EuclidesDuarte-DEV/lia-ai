import {sourceFile} from '../public/static/js/lia-code.mjs';
import {clean,terms} from './neural.mjs';
const db=(e,sql,...args)=>e.DB.prepare(sql).bind(...args);
export const conversationKey=(e,kind)=>kind+':'+e.account.id+(e.thread?':'+e.thread:'');
export function saveTurn(e,user,assistant){
 return db(e,'INSERT INTO lia3_turns(user_id,thread_id,user,assistant,created_at) VALUES(?,?,?,?,?)',e.account.id,e.thread||'',user,assistant,Math.floor(Date.now()/1000)).run();
}
export async function recentTurns(e,limit){
 const r=await db(e,'SELECT id,user,assistant FROM lia3_turns WHERE user_id=? AND thread_id=? ORDER BY id DESC LIMIT ?',e.account.id,e.thread||'',limit).all();
 return r.results.reverse();
}
// Retrieve only turns belonging to the current account and conversation.
export function focusQuery(query,history=[]){
 const q=clean(query).trim();
 if(/^(?:oi|ola|bom dia|boa tarde|boa noite|tudo bem|obrigad[oa])[!?.\s]*$/.test(q))return '';
 // Short follow-ups resolve against the nearest user request, never another chat.
 if(/^(?:e (?:o|a|os|as|depois|agora)|continue|continua|prossiga|detalhe|explique melhor|por que|porque|corrija|arrume|melhore|faca isso|agora|qual era|qual foi|o segundo|a segunda)\b/.test(q)&&q.length<120)
  return [history.at(-1)?.user?.slice(0,1000),query].filter(Boolean).join(' ');
 return query;
}
export function boundedHistory(rows,max=36000){
 const kept=[];let used=0;
 for(const row of [...rows].reverse()){
  const user=String(row.user??'').slice(0,6000),raw=String(row.assistant??'');
  const assistant=raw.slice(0,!kept.length&&raw.includes('```')?24000:8000);
  const remaining=max-used-40;if(remaining<500)break;
  const u=user.slice(0,Math.min(6000,Math.floor(remaining*0.55))),answer=assistant.slice(0,remaining-u.length);
  kept.unshift({...row,user:u,assistant:answer});used+=u.length+answer.length+40;
 }
 return kept;
}
export async function conversationContext(e,query){
 const recent=await recentTurns(e,12);
 if(recent.length<12)return boundedHistory(recent);
 const words=terms(focusQuery(query,recent)).filter(w=>w.length>=4).slice(0,8);
 const params=[e.account.id,e.thread||'',recent[0].id];
 const first=await db(e,'SELECT id,user,assistant FROM lia3_turns WHERE user_id=? AND thread_id=? AND id<? ORDER BY id LIMIT 2',...params).all();
 let matched=[];
 if(words.length){
  // SQLite lower() is ASCII-only; normalize Portuguese accents in JS.
  const rows=await db(e,'SELECT id,user,assistant FROM lia3_turns WHERE user_id=? AND thread_id=? AND id<? ORDER BY id DESC LIMIT 200',...params).all();
  matched=rows.results.map(row=>{const u=new Set(terms(row.user)),a=new Set(terms(row.assistant));return {row,score:words.reduce((n,w)=>n+3*Number(u.has(w))+Number(a.has(w)),0)};}).filter(x=>x.score>=3).sort((a,b)=>b.score-a.score||b.row.id-a.row.id).slice(0,4).map(x=>x.row);
 }
 const unique=new Map([...first.results,...matched,...recent].map(row=>[row.id,row]));
 return boundedHistory([...unique.values()].sort((a,b)=>a.id-b.id));
}
export function relevantFacts(rows,query){
 if(/(?:o que|quais).{0,30}(?:lembra de mim|memorias|guardou sobre mim)/.test(clean(query)))return rows;
 const words=terms(query);
 return rows.filter(r=>words.some(w=>w.length>=4&&terms(r.fact).includes(w))).slice(0,6);
}
export async function listConversations(e){
 const rows=await db(e,`SELECT t.id,COALESCE((SELECT substr(user,1,80) FROM lia3_turns WHERE user_id=t.user_id AND thread_id=t.id ORDER BY id LIMIT 1),'Nova conversa') AS title FROM lia5_threads t WHERE t.user_id=? ORDER BY created_at DESC,rowid DESC LIMIT 100`,e.account.id).all();
 return [{id:'',title:'Conversa principal'},...rows.results];
}
export async function documentReferences(e,text,ids){
 if(!Array.isArray(ids)||ids.length>3)throw Error('FILES_INVALID');
 const key=conversationKey(e,'documents');
 if(ids.length){
  for(const id of ids){
   if(typeof id!=='string'||!await db(e,"SELECT id FROM lia3_files WHERE id=? AND user_id=? AND kind!='image'",id,e.account.id).first())throw Error('FILE_MISSING');
  }
  await db(e,'INSERT INTO lia3_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(ids)).run();
  return ids;
 }
 const reuseSource=!/\b(?:gere|crie|criar|escreva|novo|nova|outro|outra)\b/.test(clean(text))&&/\b(?:n?esse|n?este|meu|mesmo|ultimo|desse|deste)\s+(?:codigo|script|programa|fonte)\b|\b(?:codigo|script|programa)\s+(?:anexado|enviado|anterior)\b/.test(clean(text))&&!/```|\n/.test(text);
 if(!reuseSource&&!/\b(?:resum[ao]|leia|analise|converta|edite|traduza|revise)\s+(?:o|a)\s+(?:pdf|word|documento|arquivo|planilha|relatorio|anexo)\b/.test(clean(text))&&!/\b(?:(?:nes[st][ea]|des[st][ea]|es[st][ea]|do|da|no|na|meu|minha|o mesmo|o ultimo) (?:arquivo|pdf|word|docx|documento|anexo|planilha|apresentacao|csv|xlsx|pptx|excel|txt)|(?:nes[st]e|des[st]e|do|no|o mesmo|o ultimo) texto|(?:arquivo|documento|pdf) (?:anexado|anterior|enviado)|(?:a |na )?pagina \d+)\b/.test(clean(text)))return [];
 const row=await db(e,'SELECT value FROM lia3_meta WHERE key=?',key).first();
 if(!row)return [];
 let saved;try{saved=JSON.parse(row.value);}catch{return [];}
 if(!Array.isArray(saved))return [];
 const valid=[];
 for(const id of saved.slice(0,3)){
  if(typeof id!=='string')continue;
  const file=await db(e,"SELECT id,name FROM lia3_files WHERE id=? AND user_id=? AND kind!='image'",id,e.account.id).first();
  if(file&&(!reuseSource||sourceFile(file.name)))valid.push(id);
 }
 return valid;
}
