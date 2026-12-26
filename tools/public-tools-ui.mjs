import {readFileSync,writeFileSync} from 'node:fs';
const p=new URL('../public/static/js/app.js',import.meta.url);let s=readFileSync(p,'utf8');
const edits=[
 ['Imagem gerada pela LIA no ComfyUI','Imagem gerada pela LIA'],
 ["'imagem PNG'","'imagem'"],
 ['Enviando imagem ao ComfyUI local. O resultado aparecerá aqui.','Gerando sua imagem na nuvem. O resultado aparecerá aqui.'],
 ['Imagem gerada localmente pela LIA.','Imagem gerada pela LIA.'],
 ['Imagem gerada pelo ComfyUI local.','Imagem gerada pelo Workers AI.'],
 ["const job = await waitForJob('image', data.job_id, result);","const job = data.status==='done'?data:await waitForJob('image', data.job_id, result);"],
 ["'image', 'LIA_imagem.png'","'image', job.filename || 'LIA_imagem.jpg'"],
 ['Enviando pedido à GPU local...','Enviando pedido ao gerador em nuvem...'],
 ['Consultando o modelo visual local...','Consultando o modelo visual na nuvem...'],
 ['Verificando recursos locais...','Verificando recursos da sua conta...'],
 ["'Imagens locais: '","'Geração de imagens: '"],
 ["'Vídeos locais: '","'Geração de vídeo: '"],
 ["'AINSFW: sem API pública oficial confirmada; não conectado.',","'Pesquisa enciclopédica: ' + ready(data.research),"],
 ['Se um gerador não estiver pronto, confira o ComfyUI na porta 8188 e o Ollama na 11434.','Os recursos de nuvem estão sujeitos às cotas. Vídeo generativo exige motor próprio.']
];
for(const [a,b] of edits){if(!s.includes(a))throw Error('Expected UI text not found: '+a);s=s.replace(a,b);}
s=s.replace("a.download = 'LIA_imagem.png'","a.download = 'LIA_imagem.jpg'");
writeFileSync(p,s);
const h=new URL('../public/assistente.html',import.meta.url);writeFileSync(h,readFileSync(h,'utf8').replace('app.js?v=voice4','app.js?v=public5'));
