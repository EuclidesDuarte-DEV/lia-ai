import {languages,language,sourceFormat,sourceAccept,hasCredential} from './lia-code.mjs?v=65';
import {supported,examples} from './lia-code-lab.mjs?v=65';
import {downloadLocal} from './lia-local-ui.mjs?v=63';
import {organizedZip} from './lia-local.mjs?v=65';

const create=(tag,text,cls)=>{
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(cls)node.className=cls;
 return node;
};
function action(text,click,cls){
 const node=create('button',text,cls);node.type='button';node.onclick=click;return node;
}
const save=(text,name)=>downloadLocal(new Blob([text],{type:'text/plain;charset=utf-8'}),name);
const fileLabel=(name,lang,n=1)=>{
 const format=language(lang)||language('text');
 if(/^[A-Za-z][\w-]{0,66}\.[a-z0-9]{1,12}$/i.test(name)&&sourceFormat(name)?.key===format.key&&!/^(?:con|nul|prn|aux|com\d|lpt\d)\./i.test(name))return name;
 return (format.key==='sql'?'banco':'codigo')+(n===1?'':'-'+n)+'.'+format.ext;
};
export function codeBlock(fragment,header,code,complete,pieces,edit){
 const [tag,name]=header.trim().split(/\s+/,2);
 const format=language(tag)||sourceFormat(tag)||language('text');
 const filename=fileLabel(language(tag)?name:tag,format.key,pieces.length+1);
 const box=create('span',null,'lia-snippet'),bar=create('span',null,'lia-codebar'),pre=create('pre');
 pre.append(create('code',code));pre.tabIndex=0;
 const copy=action('Copiar',async()=>{
  try{await navigator.clipboard.writeText(code);copy.textContent='Copiado';}
  catch{
   const range=document.createRange(),selection=window.getSelection();
   range.selectNodeContents(pre);selection.removeAllRanges();selection.addRange(range);copy.textContent='Selecionado';
  }
  setTimeout(()=>{copy.textContent='Copiar';},1800);
 });
 bar.append(create('strong',format.name+(complete?'':' · trecho incompleto')),copy);
 if(complete&&code.trim()){
  bar.append(action(format.key==='sql'?'Abrir no SQLite':'Editar',()=>edit({key:format.key,text:code,name:filename})));
  bar.append(action('Baixar .'+filename.split('.').at(-1),()=>save(code,filename)));
  if(format.key!=='text')pieces.push({code,filename});
 }
 box.append(bar,pre);fragment.append(box);
}
export function codeBundle(fragment,pieces){
 if(pieces.length<2)return;
 const button=action('Baixar '+pieces.length+' trechos em ZIP',async()=>{
  try{
   button.disabled=true;
   const files=pieces.map(({filename,code})=>new File([code],filename));
   downloadLocal(await organizedZip(files),'LIA-codigo.zip');
  }catch{button.textContent='Use o download de cada trecho';}
  finally{button.disabled=false;}
 },'lia-code-zip');
 fragment.append(button);
}
export function speechProse(s){
 return s.split(/^\s*```[^\n]*$/gm).filter((_,i)=>!(i%2)).join(' ').trim();
}
const goals={
 build:'Crie o código',fix:'Corrija o código e mostre um teste de regressão',
 review:'Revise o código e mostre as melhorias aplicadas',test:'Escreva testes unitários para o código',
 teach:'Explique o código passo a passo, com um exemplo'
};
const detect=text=>{
 if(/^\s*(?:def |from \S+ import |import \w+\s*$|print\(|class \w+:)/m.test(text))return 'python';
 if(/^\s*(?:create (?:table|index)|select\b|insert into|pragma |alter table)/im.test(text))return 'sql';
 if(/^\s*(?:const |let |var |function |console\.|export |import \{)/m.test(text))return 'javascript';
 if(/^\s*[{[]/.test(text))return 'json';
 return '';
};
export function setupProgramming({by,dialog,open,dom,blocked,uploadFiles}){
 const source=by('devSource'),goal=by('devGoal'),lang=by('devLang'),task=by('devTask'),draft=by('devDraft');
 const run=by('devRun'),status=by('devStatus'),result=by('devResult'),dbButton=by('devDatabase'),pick=by('devFile');
 let sql=false,editor,scratch,worker,timer,database,report='',generation=0;
 const key=()=>sql?'sql':lang.value||detect(source.value);
 const current=()=>sql?scratch:editor;
 for(const item of languages)lang.add(new Option(item.name,item.key));
 pick.accept=sourceAccept;
 function stop(){
  worker?.terminate();worker=null;clearTimeout(timer);
 }
 function clearResults(){
  stop();generation++;database=null;report='';dbButton.hidden=true;
  result.replaceChildren();result.hidden=true;status.textContent='';
 }
 function prompt(){
  const prefix=sql?'Revise este código SQLite e corrija eventuais erros':goals[task.value];
  const label=lang.value&&!sql?' em '+language(lang.value).name:'';
  return [prefix+label+'.',sql?'':goal.value.trim(),report].filter(Boolean).join('\n');
 }
 function large(){
  return source.value.length+prompt().length+25>dom.input.maxLength;
 }
 function refresh(){
  const k=key(),has=!!source.value.trim();
  const lines=source.value.split('\n').length;
  by('devLines').textContent=lines+(lines===1?' linha':' linhas')+' · '+source.value.length+' caracteres';
  by('devFilename').textContent=current().name||(sql?'banco.sql':k?language(k).name:'Código opcional');
  by('devExample').hidden=!!k&&!Object.hasOwn(examples,k);
  by('devSave').disabled=!has;by('devSave').textContent=sql?'Baixar .sql':'Baixar código';
  run.hidden=!!k&&!supported(k);
  run.disabled=!has||!!worker;
  run.textContent=worker?'Verificando…':sql?'Executar SQL':k==='sql'?'Abrir no SQLite':'Verificar sintaxe';
  draft.textContent=large()?'Anexar à LIA':sql?'Pedir revisão no chat':'Preparar no chat';
  by('devPrivacy').textContent=large()?'O anexo será enviado à LIA ao tocar no botão. Retire dados privados e chaves antes.':
   'O teste é local. Remova senhas, chaves e dados pessoais antes de enviar à LIA.';
 }
 function change(){
  clearResults();current().text=source.value;current().dirty=!!source.value;refresh();
 }
 function show(isSql){
  clearResults();sql=isSql;
  by('devOptions').hidden=by('devGoalLabel').hidden=sql;by('devInfo').hidden=!sql;
  by('devSql').setAttribute('aria-pressed',String(sql));by('devCode').setAttribute('aria-pressed',String(!sql));
  source.value=current().text;refresh();
 }
 function load({key:k,text,name},toSql=k==='sql'){
  const before=toSql?scratch:editor;
  if(text.length>60000||text.includes('\0')){status.textContent='Abra texto de até 60 mil caracteres.';return;}
  if(before.dirty&&text!==before.text&&!confirm('Substituir as alterações no editor?'))return;
  Object.assign(before,{text,name,dirty:false});
  if(!toSql)lang.value=k||'';
  show(toSql);
 }
 function reset(){
  editor={text:'',name:''};scratch={text:examples.sql,name:'banco.sql'};
  task.value='build';goal.value=lang.value='';show(false);
 }
 function finish(data){
  stop();result.hidden=false;
  if(data.error){
   if(sql)report='Erro no teste local de SQLite: '+data.error;
   result.append(create('strong',sql?'Confira o SQL':'Verificação indisponível'),create('p',data.error));
  }else if(data.issues){
   const title=data.issues.length?'Possíveis erros de sintaxe':'Nenhum erro de sintaxe detectado';
   result.append(create('strong',title));
   const notes=[];
   for(const issue of data.issues){
    const label=(issue.line?'Linha '+issue.line+', coluna '+issue.column+' · ':'')+issue.hint;
    notes.push(label);
    if(issue.line)result.append(action(label,()=>{
     source.focus();source.setSelectionRange(issue.offset,issue.offset);
     source.scrollTop=Math.max(0,(issue.line-3)*parseFloat(getComputedStyle(source).lineHeight));
    }));
    else result.append(create('p',label));
   }
   if(notes.length)report='Indícios do analisador local (confirme antes de corrigir):\n'+notes.join('\n').slice(0,650);
   result.append(create('p','Análise de sintaxe de '+language(key()).name+'. O código não foi executado.'));
  }else{
   const {tables,columns,values,count,n,bytes}=data;
   result.append(create('strong',n+(n===1?' instrução executada':' instruções executadas')+' no SQLite'));
   if(tables.length)result.append(create('p','Tabelas · '+tables.join(', ')));
   if(columns.length){
    const wrap=create('div',null,'dev-grid'),table=create('table');
    const row=(values,tag)=>{const tr=create('tr');for(const v of values)tr.append(create(tag,v));table.append(tr);};
    row(columns,'th');for(const r of values)row(r,'td');
    wrap.append(table);result.append(wrap,create('p','Último resultado · '+values.length+' de '+count+' linhas. Textos longos podem ser abreviados.'));
   }
   if(bytes){database=new Blob([bytes],{type:'application/vnd.sqlite3'});dbButton.hidden=false;}
   else result.append(create('p','Crie uma tabela permanente para baixar o banco.'));
  }
  refresh();result.scrollIntoView({block:'nearest'});
 }
 run.onclick=()=>{
  if(worker||!source.value.trim())return;
  if(key()==='sql'&&!sql){load({key:'sql',text:source.value,name:'banco.sql'});return;}
  clearResults();
  if(!supported(key())){status.textContent='Escolha a linguagem para verificar ou peça uma revisão à LIA.';return;}
  const id=generation;
  const fail=msg=>{if(id!==generation)return;stop();status.textContent=msg;refresh();};
  try{
   worker=new Worker(new URL('./lia-code-worker.js?v=65',import.meta.url));
   worker.onmessage=({data})=>{if(id===generation)finish(data);};
   worker.onerror=()=>fail('A ferramenta local não iniciou. Recarregue e tente de novo.');
   timer=setTimeout(()=>fail('Tempo esgotado. Use um exemplo menor ou limite a consulta.'),12000);
   worker.postMessage({key:key(),text:source.value});refresh();
  }catch{fail('Este navegador não conseguiu iniciar a ferramenta local.');}
 };
 source.oninput=change;goal.oninput=task.onchange=refresh;
 lang.onchange=()=>{editor.name='';clearResults();refresh();};
 by('devCode').onclick=()=>{if(sql)show(false);};by('devSql').onclick=()=>{if(!sql)show(true);};
 by('devClear').onclick=()=>load({key:lang.value,text:'',name:''},sql);
 by('devExample').onclick=()=>{const k=key()||'python';load({key:k,text:examples[k],name:fileLabel('',k)});};
 by('devSave').onclick=()=>save(source.value,fileLabel(current().name,key()));
 dbButton.onclick=()=>{if(database)downloadLocal(database,'banco.sqlite');};
 by('devLoad').onclick=()=>pick.click();
 pick.onchange=async()=>{
  const file=pick.files[0],id=generation;pick.value='';if(!file)return;
  try{
   const format=sourceFormat(file.name);
   if(file.size>500000||!format)throw Error('Selecione código ou texto de até 500 KB.');
   const text=await file.text();
   if(id===generation)load({key:format.key,text,name:file.name});
  }catch(e){status.textContent=e.message;}
 };
 draft.onclick=()=>{
  if(dom.input.value.trim()||blocked()){status.textContent='Guarde o rascunho e retire os anexos atuais antes de preparar outro pedido.';return;}
  if(!source.value.trim()&&(sql||!goal.value.trim())){status.textContent='Descreva o objetivo ou abra um código primeiro.';return;}
  const description=prompt(),code=source.value,k=key()||'text';
  if(hasCredential(description+'\n'+code)){status.textContent='Substitua a credencial por uma variável antes de enviar.';return;}
  const attach=large();
  const message=description+(attach?'\nUse o arquivo anexado.':code.trim()?'\n\n```'+k+'\n'+code+'\n```':'');
  dialog.close();dom.input.value=message;dom.input.dispatchEvent(new Event('input',{bubbles:true}));dom.input.focus();
  if(attach)void uploadFiles([new File([code],fileLabel(current().name,k),{type:'text/plain'})]);
 };
 reset();
 return {reset,stop:()=>{if(worker){clearResults();refresh();}},edit(data){open();load(data);}};
}
