// Apply additive, versioned migrations only after independently verifying the remote D1 identity.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const cli='node_modules/wrangler/bin/wrangler.js';
const config=readFileSync('wrangler.toml','utf8');
const id=config.match(/^database_id\s*=\s*"([0-9a-f-]{36})"\s*$/im)?.[1];
if(!id||!/^name\s*=\s*"lia-ai"\s*$/m.test(config)||!/^database_name\s*=\s*"lia-ai"\s*$/m.test(config)||/educa-digital/i.test(config))throw Error('Invalid dedicated LIA configuration');
const matches=JSON.parse(execFileSync(process.execPath,[cli,'d1','list','--json'],{encoding:'utf8',timeout:45000})).filter(x=>x.name==='lia-ai');
if(matches.length!==1||(matches[0].uuid||matches[0].id)!==id)throw Error('Remote LIA database identity could not be verified; no migrations applied');
execFileSync(process.execPath,[cli,'d1','migrations','apply','lia-ai','--remote'],{stdio:'inherit',timeout:120000,env:{...process.env,CI:'true'}});
