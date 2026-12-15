// Resolve the dedicated LIA D1 by name or preserve its existing production binding.
// Read-only lookups. Do not create databases, change other Workers, or print credentials.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const account='f05263aac47ff16838615bedc066edf8';
const placeholder='REPLACE_WITH_LIA_AI_D1_ID';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cfg=readFileSync('wrangler.toml','utf8');
if(!/^name\s*=\s*"lia-ai"\s*$/m.test(cfg)||!/^database_name\s*=\s*"lia-ai"\s*$/m.test(cfg)||/educa-digital/i.test(cfg))throw Error('Expected only the dedicated LIA Worker and D1.');
if(process.env.CLOUDFLARE_ACCOUNT_ID&&process.env.CLOUDFLARE_ACCOUNT_ID!==account)throw Error('Unexpected Cloudflare account.');
const env={...process.env,CLOUDFLARE_ACCOUNT_ID:account};
let existing, discovered, listAvailable=false;
if(env.CLOUDFLARE_API_TOKEN){
 try{
  const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/lia-ai/settings',{headers:{Authorization:'Bearer '+env.CLOUDFLARE_API_TOKEN},signal:AbortSignal.timeout(12000),redirect:'error'});
  if(r.ok){
   const d=await r.json();const bindings=d.result?.bindings;
   if(d.success&&Array.isArray(bindings)){
    const matches=bindings.filter(b=>b.name==='DB'&&b.type==='d1');
    if(matches.length===1)existing=matches[0].database_id||matches[0].id;
   }
  }else console.log('Existing LIA binding lookup HTTP '+r.status);
 }catch{console.log('Existing LIA binding lookup unavailable.');}
}
try{
 const raw=execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','list','--json'],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:45000,env});
 const rows=JSON.parse(raw);
 if(Array.isArray(rows)){
  listAvailable=true;
  const matches=rows.filter(d=>d.name==='lia-ai');
  if(matches.length===1)discovered=matches[0].uuid||matches[0].id;
 }
}catch{console.log('D1 listing unavailable; checking existing LIA binding.');}
const supplied=env.LIA_D1_ID;
if(discovered&&existing&&discovered.toLowerCase()!==existing.toLowerCase())throw Error('Named LIA database and existing Worker binding disagree; no deployment.');
if(supplied&&[discovered,existing].filter(Boolean).some(x=>x.toLowerCase()!==supplied.toLowerCase()))throw Error('LIA_D1_ID does not match existing LIA database.');
if(listAvailable&&!discovered)throw Error('No uniquely named lia-ai D1 in this account; no deployment.');
const id=discovered||existing||supplied;
if(!uuid.test(id||'')||/^00000000-0000-0000-0000-000000000000$/.test(id))throw Error('Cannot resolve LIA D1. Add the existing lia-ai D1 UUID as build variable LIA_D1_ID.');
const before=cfg.match(/^database_id\s*=\s*"([^"]+)"\s*$/m)?.[1];
if(before!==placeholder&&before!==id)throw Error('Refusing to change the existing D1 ID.');
const commit=process.env.WORKERS_CI_COMMIT_SHA || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(!/^[0-9a-f]{40}$/.test(commit))throw Error('Invalid production commit.');
const configured=cfg.replace(placeholder,id).replace(/^LIA_PRODUCTION_COMMIT *=.*$/gm,'');
writeFileSync('wrangler.toml',configured.replace('[vars]', '[vars]\nLIA_PRODUCTION_COMMIT = "'+commit+'"'));
console.log('Dedicated LIA D1 configured from '+(discovered?'named database':existing?'existing Worker binding':'explicit build variable')+'.');
