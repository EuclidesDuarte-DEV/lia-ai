const el=id=>document.getElementById(id);
const adapt=el('lia-adapt'),summary=el('lia-adapted');
const status=el('lia-learning-status'),recall=el('lia-recall'),openai=el('lia-openai'),save=el('lia-save-learning');
async function request(path,options){const r=await fetch(path,{cache:'no-store',...options});if(!r.ok)throw Error('Entre na sua conta ou tente novamente.');return r.json();}
async function refresh(){const p=await request('/api/neural/preferences');if(adapt){
  adapt.checked=p.adapt===true;adapt.disabled=false;
  summary.textContent=adapt.checked?(p.adapted?.length?'Preferências em uso nesta conta — '+p.adapted.join(', ')+'.':'Ainda não identifiquei preferências nesta conta.'):'As correções de estilo valem só na conversa atual.';
 }
 recall.checked=p.recall;recall.disabled=false;openai.checked=p.openai;openai.disabled=!p.openai_configured&&!p.openai;save.disabled=false;status.textContent=p.turns+' pares de pergunta e resposta no seu histórico. OpenAI: '+(p.openai_configured?'configurada; escolha explícita necessária':'aguardando autorização/configuração')+'.';}
save.addEventListener('click',async()=>{save.disabled=true;try{await request('/api/neural/preferences',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({recall:recall.checked,adapt:adapt?.checked,openai:openai.checked})});await refresh();status.textContent+=' Preferências salvas.';}catch(e){status.textContent=e.message;}finally{save.disabled=false;}});
async function showGraph(){const g=await request('/api/neural/graph');const map=new Map(g.nodes.map(n=>[n.id,n]));const root=el('lia-graph-list');const intro=document.createElement('p');intro.textContent=g.origin+' — '+g.nodes.length+' notas publicadas, '+g.links.length+' conexões.';root.replaceChildren(intro);for(const l of g.links){const row=document.createElement('p');row.textContent=map.get(l.source).title+' → '+map.get(l.target).title+' ('+l.relation+')';root.append(row);}}
void Promise.all([refresh(),showGraph()]).catch(e=>status.textContent=e.message);
