// Resolve only the existing dedicated LIA database. No creation, no migration, no deployment.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const placeholder='REPLACE_WITH_LIA_AI_D1_ID';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const template=readFileSync('wrangler.toml.example','utf8');
const account='f05263aac47ff16838615bedc066edf8';
if(process.env.CLOUDFLARE_ACCOUNT_ID&&process.env.CLOUDFLARE_ACCOUNT_ID!==account)throw Error('Build is authenticated to a different account.');
let id;
const cli='node_modules/wrangler/bin/wrangler.js';
try {
  const raw=execFileSync(process.execPath,[cli,'d1','list','--json'],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:45000,env:{...process.env,CLOUDFLARE_ACCOUNT_ID:account}});
  id=raw;
} catch {
  // Explicitly configured ID from an authorized Cloudflare build variable only.
  id=process.env.LIA_D1_ID;
  if(!id) throw Error('D1 lia-ai could not be resolved. Set LIA_D1_ID in Cloudflare Builds to the UUID of the existing lia-ai database, or grant this build token permission to list D1 databases.');
}
if(id && id!==process.env.LIA_D1_ID){
  const matches=JSON.parse(id).filter(x=>x.name==='lia-ai');
  if(matches.length!==1) throw Error('D1 lia-ai not uniquely found');
  id=matches[0].uuid||matches[0].id;
}
if(!uuid.test(id||'')||/^00000000-0000-0000-0000-000000000000$/.test(id)) throw Error('Invalid dedicated LIA D1 UUID');
if(process.env.LIA_D1_ID && process.env.LIA_D1_ID.toLowerCase()!==id.toLowerCase()) throw Error('Configured D1 ID does not match discovered lia-ai database');
let cfg=existsSync('wrangler.toml')?readFileSync('wrangler.toml','utf8'):template;
if(!/^name\s*=\s*"lia-ai"\s*$/m.test(cfg)||!/^database_name\s*=\s*"lia-ai"\s*$/m.test(cfg)||/educa-digital/i.test(cfg))throw Error('Worker or database name mismatch');
if(cfg.includes(placeholder)) cfg=cfg.replace(placeholder,id);
else if(!cfg.includes('database_id = "'+id+'"')) throw Error('Existing config has another database ID');
writeFileSync('wrangler.toml',cfg);
console.log('Dedicated LIA D1 configuration verified; no remote write performed.');
