import {readFileSync,writeFileSync} from 'node:fs';
const file=new URL('../public/assistente.html',import.meta.url);
let h=readFileSync(file,'utf8');
const old='<option value="pdf">PDF (.pdf)</option>';
if(!h.includes(old))throw Error('Office format selector missing');
h=h.replace(old,old+'<option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV (.csv)</option>');
h=h.replace('Crie um documento Word ou PDF a partir de instruções','Crie Word, PDF, Excel ou CSV a partir de instruções');
h=h.replace('Peça o que quiser: imagens, vídeo, PDF, Word, atividades...','Peça imagens, PDF, Word, Excel, análises, atividades...');
h=h.replace('app.js?v=public5','app.js?v=office6');
writeFileSync(file,h);
const js=new URL('../public/static/js/app.js',import.meta.url);let s=readFileSync(js,'utf8');
const gate='if (/\\b(?:pesquise|pesquisar';
if(!s.includes(gate))throw Error('Tool router gate missing');
s=s.replace(gate,'if ((imageIdAtSend || /\\b(?:planilha|excel|xlsx|csv|consegue|pode|sabe|pesquise|pesquisar');
s=s.replace('diagnóstico)\\b/i.test(message) && await tryChatTool','diagnóstico)\\b/i.test(message)) && await tryChatTool');
// Correct stale claims of local-only tools; real availability stays in backend.
s=s.replace("'Documentos: ' + ready(data.documents)","'Arquivos: ' + ready(data.documents) + ' (' + (data.documents?.formats || []).join(', ').toUpperCase() + ')'");
writeFileSync(js,s);
