import {adaptationStart,setAdaptation,personalProfile,describeProfile} from './adaptation.mjs';
// Opt-in recall over existing private chat history. No duplicate transcript store,
// no global training from user conversations, no updates to Educa+.
import {planTier} from './accounts.mjs';
import {ASTRA_MODEL,validEffort} from '../public/static/js/lia-reasoning.mjs';
import {terms,clean} from './neural.mjs';
const db=(e,q,...a)=>e.DB.prepare(q).bind(...a);
const now=()=>Math.floor(Date.now()/1000);
const hasOpenAI=e=>e.LIA_PREVIEW!=='true'&&!e.account?.guest&&e.LIA_OPENAI_ENABLED==='true'&&typeof e.OPENAI_API_KEY==='string'&&e.OPENAI_API_KEY.length>=20&&typeof e.OPENAI_MODEL==='string'&&/^[a-zA-Z0-9._-]{3,100}$/.test(e.OPENAI_MODEL);
// Existing external configurations cannot silently start spending on Astra.
export const astraConfigured=e=>hasOpenAI(e)&&e.OPENAI_MODEL===ASTRA_MODEL&&e.LIA_ASTRA_ENABLED==='true'&&planTier(e)==='premium';
export const openAIConfigured=e=>hasOpenAI(e)&&(!/^gpt-6\.3-astra/i.test(e.OPENAI_MODEL)||astraConfigured(e));
export async function preferences(e){const r=await db(e,'SELECT recall,openai FROM lia4_preferences WHERE user_id=?',e.account.id).first();return {recall:r?.recall===1,openai:r?.openai===1,openai_configured:openAIConfigured(e),astra_configured:astraConfigured(e)};}
export async function setPreferences(e,data){if(typeof data.recall!=='boolean'||typeof data.openai!=='boolean'||data.adapt!==undefined&&typeof data.adapt!=='boolean')return null;
 if(data.adapt!==undefined)await setAdaptation(e,data.adapt);
 await db(e,'INSERT INTO lia4_preferences(user_id,recall,openai) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET recall=excluded.recall,openai=excluded.openai',e.account.id,Number(data.recall),Number(data.openai)).run();return learningStats(e);}
const sensitive=s=>/\b(?:senha|password|token|chave privada|api[_ -]?key|cpf|cartao de credito|codigo de verificacao)\b/.test(clean(s))||/[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b/i.test(s);
export function rankHistory(rows,query){const words=terms(query);if(!words.length||sensitive(query))return [];
 return rows.filter(x=>!sensitive(x.user+' '+x.assistant)).map(x=>({x,score:words.reduce((n,t)=>n+3*Number(terms(x.user).includes(t))+Number(terms(x.assistant).includes(t)),0)})).filter(x=>x.score>=3).sort((a,b)=>b.score-a.score||b.x.id-a.x.id).slice(0,3).map(({x})=>({question:x.user.slice(0,450),answer:x.assistant.slice(0,800)}));}
export async function recallHistory(e,query,enabled,exclude=[]){if(!enabled)return [];const r=await db(e,'SELECT id,user,assistant FROM lia3_turns WHERE user_id=? AND thread_id=? AND created_at>=? ORDER BY id DESC LIMIT 200 OFFSET 8',e.account.id,e.thread||'',now()-90*86400).all();const ids=new Set(exclude);return rankHistory(r.results.filter(row=>!ids.has(row.id)),query);}
export async function learningStats(e){
 const start=await adaptationStart(e);
 const p={...await preferences(e),adapt:start!==null,adapted:start!==null?describeProfile(await personalProfile(e,[],start)):[]};
 const count=await db(e,'SELECT COUNT(*) AS total FROM lia3_turns WHERE user_id=?',e.account.id).first();return {...p,turns:Number(count?.total||0),recall_window_days:90,max_history_candidates:200,shared_training:false,model_weights_updated:false};}
// The five reviewed links in Educa+'s source-controlled library; not live sync.
const reviewedLinks=[
 ['research-central-2026','verified-bc-bank','orientacao-verificada'],
 ['research-inss-prova-2026','verified-cert-sms','alerta-sms'],
 ['research-inss-biometria-2026','verified-cert-sms','desinformacao'],
 ['research-deepfake-video-2026','verified-bc-family','confirmar-identidade'],
 ['research-clonagem-voz-2026','verified-bc-family','confirmar-identidade']
];
export function graph(nodes){const safe=nodes.filter(n=>n.status==='published');const ids=new Set(safe.map(n=>n.id));return {nodes:safe.map(n=>({id:n.id,title:n.title,source:n.source})),links:reviewedLinks.filter(([a,b])=>ids.has(a)&&ids.has(b)).map(([source,target,relation])=>({source,target,relation})),origin:'Biblioteca revisada do código Educa+; cópia independente, não sincronização ao vivo'};}
// Optional OpenAI Responses API. No calls without both operator activation and user consent.
// Only the current prompt is sent, never the private history, memories or attachments.
export async function openAIReply(e,question,max,fetcher=fetch,{effort='medium',signal}={}){
 if(!openAIConfigured(e))throw Error('OPENAI_DISABLED');
 const astra=astraConfigured(e);
 if(astra&&(!validEffort(effort)||effort==='auto'))throw Error('INVALID_EFFORT');
 const requested=Number(e.LIA_ASTRA_OUTPUT_LIMIT);
 const ceiling=Number.isSafeInteger(requested)&&requested>=512&&requested<=25000?requested:8192;
 const limits={low:2048,medium:4096,high:8192,xhigh:16384,max:25000};
 const payload={
  model:e.OPENAI_MODEL,store:false,
  max_output_tokens:astra?Math.min(ceiling,limits[effort]):Math.min(1600,Math.max(200,max)),
  ...(astra?{reasoning:{effort}}:{}),
  instructions:'Você é o motor complementar da LIA AI. Responda no idioma do usuário com precisão, clareza e honestidade. Você recebe apenas a pergunta atual. Não afirme ter executado ferramentas indisponíveis, consultado anexos ou acessado o histórico. Não invente fontes.',
  input:question
 };
 const timeout=AbortSignal.timeout(astra?180000:25000);
 const r=await fetcher('https://api.openai.com/v1/responses',{
  method:'POST',redirect:'error',signal:signal?AbortSignal.any([signal,timeout]):timeout,
  headers:{Authorization:'Bearer '+e.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(payload)
 });
 if(!r.ok)throw Error(r.status===429?'OPENAI_LIMIT':'OPENAI_UNAVAILABLE');
 const d=await r.json();
 if(d.status==='incomplete')throw Error('OPENAI_INCOMPLETE');
 if(d.error||(d.status&&d.status!=='completed')||!Array.isArray(d.output))throw Error('OPENAI_UNAVAILABLE');
 const messages=d.output.filter(x=>x.type==='message'&&x.role!=='user');
 if(messages.some(m=>m.status&&m.status!=='completed'))throw Error('OPENAI_INCOMPLETE');
 const answer=messages.flatMap(x=>x.content||[]).map(x=>x.type==='output_text'?x.text:x.type==='refusal'?x.refusal:'').filter(x=>typeof x==='string'&&x.trim()).join('\n');
 if(!answer.trim())throw Error('OPENAI_EMPTY');
 return {text:answer,model:e.OPENAI_MODEL,effort:astra?effort:undefined};
}
