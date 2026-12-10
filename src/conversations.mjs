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
export async function conversationContext(e,query){
 const recent=await recentTurns(e,12);
 if(recent.length<12)return recent;
 const words=terms(query).filter(w=>w.length>=4).slice(0,6);
 const params=[e.account.id,e.thread||'',recent[0].id];
 const first=await db(e,'SELECT id,user,assistant FROM lia3_turns WHERE user_id=? AND thread_id=? AND id<? ORDER BY id LIMIT 2',...params).all();
 let matched=[];
 if(words.length){
  const rank=words.map(()=>'((instr(lower(user),?)>0)*2+(instr(lower(assistant),?)>0))').join('+');
  const rows=await db(e,'SELECT * FROM (SELECT id,user,assistant,'+rank+' AS score FROM lia3_turns WHERE user_id=? AND thread_id=? AND id<?) WHERE score>0 ORDER BY score DESC,id DESC LIMIT 4',...words.flatMap(w=>[w,w]),...params).all();
  matched=rows.results;
 }
 const unique=new Map([...first.results,...matched,...recent].map(row=>[row.id,row]));
 return [...unique.values()].sort((a,b)=>a.id-b.id);
}
export function relevantFacts(rows,query){
 if(/(?:o que|quais).{0,30}(?:lembra de mim|memorias|guardou sobre mim)/.test(clean(query)))return rows;
 const words=terms(query);
 return rows.filter(r=>words.some(w=>w.length>=3&&terms(r.fact).includes(w))).slice(0,6);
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
 if(!/\b(?:(?:nes[st]e|des[st]e|do|no|o mesmo|o ultimo) (?:arquivo|pdf|documento|anexo|texto)|(?:arquivo|documento|pdf) (?:anexado|anterior|enviado)|(?:a |na )?pagina \d+)\b/.test(clean(text)))return [];
 const row=await db(e,'SELECT value FROM lia3_meta WHERE key=?',key).first();
 return row?JSON.parse(row.value):[];
}
