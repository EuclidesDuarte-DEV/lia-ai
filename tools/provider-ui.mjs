import {readFileSync,writeFileSync} from 'node:fs';
const file=new URL('../public/assistente.html',import.meta.url);
let h=readFileSync(file,'utf8');h=h.replace('app.js?v=office6','app.js?v=neural7');
if(!/<\/body>/i.test(h))throw Error('Assistant body missing');
h=h.replace(/<\/body>/i,'<script type="module" src="/static/js/lia-provider-choice.mjs?v=1"></script></body>');writeFileSync(file,h);
const js=new URL('../public/static/js/app.js',import.meta.url);let s=readFileSync(js,'utf8');
// Read the opt-in choice at the point of request serialization, without patching unrelated tools.
const at=s.indexOf("'/api/chat'");if(at<0)throw Error('Chat request not found');
const before=s.slice(0,at),after=s.slice(at);
const updated=after.replace(/JSON\.stringify\(\{\s*message(?=\s*[,}])/,"JSON.stringify({provider:document.getElementById('lia-provider-choice')?.value||'lia',message");
if(updated===after)throw Error('Chat serialization not found');
writeFileSync(js,before+updated);
