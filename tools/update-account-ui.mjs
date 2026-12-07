// Preserve the existing layout and replace obsolete single-owner instructions.
import {readFileSync,writeFileSync} from 'node:fs';
const path=new URL('../public/portal-assets/lia-access.js',import.meta.url);
let s=readFileSync(path,'utf8');
const edits=[
 ['Use a conta privada configurada no Worker.','Crie sua conta com nome, e-mail e senha de pelo menos 12 caracteres.'],
 ['Configuração de conta','Criar conta'],
 ['Acesso privado. A conta é configurada no Worker.','Seu histórico e sua memória são separados por conta. A verificação de e-mail ainda não está disponível.'],
 ["nameWrap.hidden=mode!=='register';","nameWrap.hidden=mode!=='register';document.getElementById('lia-account-name').required=mode==='register';document.getElementById('lia-account-password').minLength=mode==='register'?12:1;document.getElementById('lia-account-password').autocomplete=mode==='register'?'new-password':'current-password';document.getElementById('lia-account-password').placeholder=mode==='register'?'Pelo menos 12 caracteres':'Sua senha';"],
 ['form.reset();await refresh();closeModal();','form.reset();location.reload();']
];
for(const [old,next] of edits){if(s.includes(next))continue;if(!s.includes(old))throw Error('Unexpected account interface: '+old);s=s.replace(old,next);}
writeFileSync(path,s);
