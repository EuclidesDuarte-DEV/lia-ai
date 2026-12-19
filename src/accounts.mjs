import {bootstrapImageGrant} from './image-entitlement.mjs';
import {ensureSchema} from './schema.mjs';
const db=(e,q,...a)=>e.DB.prepare(q).bind(...a);
const now=()=>Math.floor(Date.now()/1000);
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
async function same(a,b){const [x,y]=await Promise.all([sha(a),sha(b)]);let v=0;for(let i=0;i<x.length;i++)v|=x.charCodeAt(i)^y.charCodeAt(i);return v===0;}
async function derive(password,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:100000,hash:'SHA-256'},k,256));}
const json=(v,status=200,headers={})=>Response.json(v,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const fail=(status,detail,code)=>json({ok:false,detail,code},status);
const cookie=r=>r.headers.get('cookie')?.match(/(?:^|;\s*)lia3_session=([a-f0-9]{64})(?:;|$)/)?.[1]||'';
export const guestEnabled=e=>e.LIA_GUEST_ENABLED==='true'&&e.LIA_PREVIEW!=='true';
export const isGuestId=id=>typeof id==='string'&&/^guest-[a-f0-9-]{36}$/.test(id);
export async function accountSession(r,e){const token=cookie(r);if(!token)return null;const a=await db(e,'SELECT u.id,u.name,u.email,u.created_at FROM lia3_sessions s JOIN lia3_users u ON u.id=s.user_id WHERE s.hash=? AND s.expires>?',await sha(token),now()).first();if(!a)return null;if(isGuestId(a.id))return guestEnabled(e)?{id:a.id,name:'Visitante',guest:true,imageQuotaExempt:false}:null;return {id:a.id,name:a.name,imageQuotaExempt:await bootstrapImageGrant(a,e)};}
// Shortcuts receives a separate, revocable capability. It never receives the browser cookie.
export async function issueCompanion(r,e,thread){
 if(!e.account||e.account.guest)return fail(403,'Entre em uma conta para vincular Atalhos.');
 const sessionHash=await sha(cookie(r));
 const session=await db(e,'SELECT expires FROM lia3_sessions WHERE hash=? AND user_id=? AND expires>?',sessionHash,e.account.id,now()).first();
 if(!session)return fail(403,'Sessão inválida.');
 const token=hex(crypto.getRandomValues(new Uint8Array(32))),expires=Math.min(session.expires,now()+86400);
 await db(e,'INSERT INTO lia6_companion(user_id,hash,session_hash,thread_id,expires) VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET hash=excluded.hash,session_hash=excluded.session_hash,thread_id=excluded.thread_id,expires=excluded.expires',e.account.id,await sha(token),sessionHash,thread,expires).run();
 return json({token,expires_at:expires});
}
export async function companionAccount(r,e){
 const token=r.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!token)return null;
 const row=await db(e,'SELECT u.id,u.name,u.email,u.created_at,c.thread_id FROM lia6_companion c JOIN lia3_users u ON u.id=c.user_id JOIN lia3_sessions s ON s.hash=c.session_hash AND s.user_id=c.user_id WHERE c.hash=? AND c.expires>? AND s.expires>?',await sha(token),now(),now()).first();
 if(!row||isGuestId(row.id))return null;
 if(!await throttle(e,'companion:'+row.id,12,60))return {limited:true};
 return {account:{id:row.id,name:row.name,imageQuotaExempt:await bootstrapImageGrant(row,e)},thread:row.thread_id};
}
// Short-lived text access for the native notification panel. One grant per
// device session, independent from Shortcuts, with no browser cookie in the extension.
export async function issuePanel(r,e){
 const key=await sha(cookie(r)),id=e.account.id;
 const session=await db(e,'SELECT expires FROM lia3_sessions WHERE hash=? AND user_id=? AND expires>?',key,id,now()).first();
 if(!session)return fail(403,'Entre de novo na LIA.');
 if(!await throttle(e,'panel-link:'+id,6,60))return fail(429,'Aguarde um minuto e tente novamente.');
 const token=hex(crypto.getRandomValues(new Uint8Array(32))),expires=Math.min(session.expires,now()+1800);
 await db(e,'DELETE FROM lia7_text_panel WHERE expires<=?',now()).run();
 await db(e,'INSERT INTO lia7_text_panel(session_hash,hash,thread_id,expires) VALUES(?,?,?,?) ON CONFLICT(session_hash) DO UPDATE SET hash=excluded.hash,thread_id=excluded.thread_id,expires=excluded.expires',key,await sha(token),e.thread,expires).run();
 return json({token,expires_at:expires});
}
export async function panelAccess(r,e){
 const token=r.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if(!token)return null;
 const key=await sha(token);
 if(r.method==='DELETE'){
  await db(e,'DELETE FROM lia7_text_panel WHERE hash=?',key).run();
  return json({ok:true});
 }
 const row=await db(e,'SELECT u.id,u.name,u.email,u.created_at,p.thread_id FROM lia7_text_panel p JOIN lia3_sessions s ON s.hash=p.session_hash JOIN lia3_users u ON u.id=s.user_id WHERE p.hash=? AND p.expires>? AND s.expires>?',key,now(),now()).first();
 if(!row)return null;
 const guest=isGuestId(row.id);
 if(guest&&!guestEnabled(e))return null;
 if(!await throttle(e,'companion:'+row.id,12,60))return {limited:true};
 const account=guest?{id:row.id,guest:true,name:'Visitante',imageQuotaExempt:false}:{id:row.id,name:row.name,imageQuotaExempt:await bootstrapImageGrant(row,e)};
 return {account,thread:row.thread_id};
}
export const isOwner=e=>e.account?.id==='legacy-owner';
async function throttle(e,key,max,seconds){const bucket=Math.floor(now()/seconds);const r=await db(e,'INSERT INTO lia3_auth_limits(key,hits,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits',key+':'+bucket,(bucket+1)*seconds).first();return r.hits<=max;}
export const accountQuota=(e,kind,max)=>throttle(e,kind+':'+e.account.id,max,86400);
async function issue(e,id){const token=hex(crypto.getRandomValues(new Uint8Array(32))),ttl=isGuestId(id)?86400:604800;await db(e,'INSERT INTO lia3_sessions(hash,user_id,expires) VALUES(?,?,?)',await sha(token),id,now()+ttl).run();return json({ok:true,guest:isGuestId(id)},200,{'set-cookie':'lia3_session='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+ttl});}
// Use the same bounded guest bootstrap for page navigation and the API.
export async function startGuest(r,e){
  if(!guestEnabled(e))return fail(403,'Modo visitante desativado.','signup_required');
  const existing=await accountSession(r,e);if(existing)return json({ok:true,guest:!!existing.guest});
  const ip=await sha(r.headers.get('cf-connecting-ip')||'unknown');
  if(!await throttle(e,'guest-ip:'+ip,10,86400)||!await throttle(e,'guest-global',100,86400))return fail(429,'Limite temporário de novas sessões de teste atingido.');
  const id='guest-'+crypto.randomUUID();
  await db(e,'INSERT INTO lia3_users(id,email,name,salt,password_hash,created_at) VALUES(?,?,?,?,?,?)',id,id+'@guest.invalid','Visitante','','',now()).run();
  return issue(e,id);
}

// Separate daily feature allowances. Keep the existing shared infrastructure safeguards.
export const PLAN_LIMITS={visitor:{messages:10,voice:300,images:1,videos:1,documents:1,research:3},free:{messages:30,voice:1200,images:3,videos:3,documents:5,research:10}};
function premiumPlan(e,a){return !!a&&!a.guest&&e.LIA_PREVIEW!=='true'&&(e.LIA_UNLIMITED_IMAGE_USER_ID?/^(?:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}|legacy-owner)$/i.test(e.LIA_UNLIMITED_IMAGE_USER_ID)&&a.id===e.LIA_UNLIMITED_IMAGE_USER_ID:e.LIA_IMAGE_BOOTSTRAP_DISABLED!=='true'&&a.imageQuotaExempt===true);}
export function planTier(e,a=e.account){return a?.guest?'visitor':premiumPlan(e,a)?'premium':'free';}
async function planSubject(r,a){return a.guest?'visitor:'+await sha(r.headers.get('cf-connecting-ip')||'unknown'):'account:'+a.id;}
const planKey=(kind,subject,day)=>'plan-v1:'+kind+':'+subject+':'+day;
// A visitor's plan is IP scoped, rendering also has an account and shared budget.
export const SHARED_IMAGE_LIMIT=2;
export async function availableImages(e,account,day,personal){
 const key='public:image:'+day;
 const used=async k=>Number((await db(e,'SELECT hits FROM lia2_limits WHERE key=?',k).first())?.hits||0);
 const [accountHits,sharedHits]=await Promise.all([used(key+':'+account.id),used(key)]);
 return Math.max(0,Math.min(personal-accountHits,SHARED_IMAGE_LIMIT-sharedHits));
}
export async function planStatus(r,e,a){
 if(e.LIA_PLAN_LIMITS!=='true'||!a)return null;
 const tier=planTier(e,a),limits=PLAN_LIMITS[tier],day=Math.floor(now()/86400);
 if(!limits)return {tier,limits:null,remaining:null,reset_at:(day+1)*86400};
 const subject=await planSubject(r,a),remaining={};
 await Promise.all(Object.keys(limits).map(async kind=>{const row=await db(e,'SELECT hits FROM lia3_auth_limits WHERE key=?',planKey(kind,subject,day)).first();remaining[kind]=Math.max(0,limits[kind]-Number(row?.hits||0));}));
 remaining.images=Math.min(remaining.images,await availableImages(e,a,day,limits.images));
 const videos=await db(e,'SELECT hits FROM lia2_limits WHERE key=?','public:free-video-v17:'+day+':'+a.id).first();
 remaining.videos=Math.min(remaining.videos,Math.max(0,3-Number(videos?.hits||0)));
 return {tier,limits,remaining,reset_at:(day+1)*86400,voice_unit:'estimated_playback_seconds'};
}
export async function reservePlan(r,e,kind,amount=1){
 if(e.LIA_PLAN_LIMITS!=='true'||!e.account)return null;
 const tier=planTier(e),max=PLAN_LIMITS[tier]?.[kind];
 if(max===undefined)return null;
 if(!Number.isInteger(amount)||amount<1||amount>max)return fail(422,'Quantidade inválida.');
 const day=Math.floor(now()/86400),key=planKey(kind,await planSubject(r,e.account),day);
 const row=await db(e,'INSERT INTO lia3_auth_limits(key,hits,expires) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET hits=hits+excluded.hits WHERE hits+excluded.hits<=? RETURNING hits',key,amount,(day+1)*86400,max).first();
 if(row)return null;
 const labels={messages:'mensagens',voice:'voz',images:'imagens',videos:'vídeos',documents:'documentos',research:'pesquisas'};
 return json({ok:false,code:tier==='visitor'?'GUEST_PLAN_LIMIT':'FREE_PLAN_LIMIT',resource:kind,detail:'Limite diário de '+labels[kind]+' atingido. '+(tier==='visitor'?'Crie uma conta gratuita ou volte após a renovação.':'Volte após a renovação da cota.'),reset_at:(day+1)*86400},429);
}
export async function access(r,e,p,m){
 if(!['/api/access/status','/api/access/login','/api/access/register','/api/access/logout','/api/access/guest'].includes(p))return null;
 await ensureSchema(e);
 if(p.endsWith('/status')&&m==='GET'){const a=await accountSession(r,e);return json({authenticated:!!a,guest:!!a?.guest,guest_available:guestEnabled(e),name:a?.name||null,remaining:a?null:0,trial_limit:0,requires_account:!a&&!guestEnabled(e),registration_open:true,plan:await planStatus(r,e,a)});}
 if(m!=='POST')return fail(405,'Método não permitido.');
 if(p.endsWith('/guest'))return startGuest(r,e);
 if(p.endsWith('/logout')){await db(e,'DELETE FROM lia3_sessions WHERE hash=?',await sha(cookie(r))).run();return json({ok:true},200,{'set-cookie':'lia3_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'});}
 if(Number(r.headers.get('content-length')||0)>4000)return fail(413,'Pedido grande demais.');
 const raw=await r.text();if(raw.length>4000)return fail(413,'Pedido grande demais.');
 const d=JSON.parse(raw||'{}'),email=typeof d.email==='string'?d.email.trim().toLowerCase():'',password=d.password,name=typeof d.name==='string'?d.name.trim():'';
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length>128)return fail(422,'E-mail ou senha inválidos.');
 const ip=await sha(r.headers.get('cf-connecting-ip')||'unknown'),emailKey=await sha(email);
 if(!await throttle(e,'auth-ip:'+ip,30,900)||!await throttle(e,'auth-email:'+emailKey,12,900))return fail(429,'Muitas tentativas. Tente novamente em alguns minutos.');
 if(email.endsWith('@guest.invalid'))return fail(422,'Endereço reservado.');
 const ownerEmail=String(e.OWNER_EMAIL||'').trim().toLowerCase();
 if(p.endsWith('/register')){
  if(password.length<12||name.length<2||name.length>100)return fail(422,'Informe seu nome e uma senha com pelo menos 12 caracteres.');
  if(ownerEmail&&email===ownerEmail)return fail(409,'Use a opção de entrar na conta.');
  if(!await throttle(e,'signup-ip:'+ip,5,86400)||!await throttle(e,'signup-global',100,86400))return fail(429,'Limite temporário de cadastros atingido.');
  const id=crypto.randomUUID(),salt=hex(crypto.getRandomValues(new Uint8Array(16))),pw=await derive(password,salt);
  const made=await db(e,'INSERT INTO lia3_users(id,email,name,salt,password_hash,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id',id,email,name,salt,pw,now()).first();
  if(!made)return fail(409,'Não foi possível criar a conta. Se já possui cadastro, entre.');
  return issue(e,id);
 }
 if(ownerEmail&&email===ownerEmail&&typeof e.OWNER_PASSWORD==='string'&&e.OWNER_PASSWORD.length>=16){
  if(!await same(password,e.OWNER_PASSWORD))return fail(401,'E-mail ou senha inválidos.');
  const existing=await db(e,'SELECT id FROM lia3_users WHERE email=?',email).first();
  if(existing&&existing.id!=='legacy-owner')return fail(409,'Conta existente. Procure a administração.');
  await db(e,'INSERT OR IGNORE INTO lia3_users VALUES(?,?,?,?,?,?)','legacy-owner',email,e.OWNER_NAME||'Minha conta','','',now()).run();
  const owner=await db(e,'SELECT id FROM lia3_users WHERE email=?',email).first();
  if(owner?.id!=='legacy-owner')return fail(409,'Conta administrativa não disponível.');
  return issue(e,owner.id);
 }
 const user=await db(e,'SELECT id,salt,password_hash FROM lia3_users WHERE email=?',email).first();
 const derived=await derive(password,user?.salt||'00000000000000000000000000000000');
 if(!user||user.id==='legacy-owner'||isGuestId(user.id)||!await same(derived,user.password_hash))return fail(401,'E-mail ou senha inválidos.');
 return issue(e,user.id);
}
