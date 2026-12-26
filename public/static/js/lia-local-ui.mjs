import {organize,organizedZip,copyLocally,prettyJson} from './lia-local.mjs?v=63';

export function downloadLocal(blob,name){
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const starter=()=>[
 new File(['<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Meu projeto</title><link rel="stylesheet" href="style.css"></head><body><main><h1>Meu projeto</h1><p id="status">Pronto para começar?</p><button>Testar interação</button></main><script src="app.js"></script></body></html>'],'index.html'),
 new File(['body{font:1.1rem system-ui;background:#f5f3ff;color:#292044;display:grid;place-items:center;min-height:95vh;margin:0}main{width:min(80vw,32rem);background:white;border-radius:24px;padding:2rem}button{background:#593cb7;color:white;border:0;padding:1rem;border-radius:1rem;cursor:pointer}'],'style.css'),
 new File(["document.querySelector('button').onclick = () => {\n  document.querySelector('#status').textContent = 'Funcionou! Edite app.js para continuar.';\n};\n"],'app.js')
];
export function setupLocal(by){
 let selection=[],job=null;
 const task=by('localTask'),input=by('localSelection'),list=by('localList'),copy=by('localCopy'),state=by('localState');
 const supported=typeof window.showDirectoryPicker==='function';
 function clear(){
  job?.abort();job=null;
  selection=[];input.value='';list.replaceChildren();state.textContent='';
  by('localFormatted').textContent='';by('localFormatted').hidden=by('localReview').hidden=true;
  for(const id of ['localZip','localCopy','localPick','localFormat'])by(id).disabled=false;
 }
 function review(files){
  let rows;
  try{rows=organize(files);}catch(error){state.textContent=error.message;return;}
  selection=files;
  for(const row of rows){
   const li=document.createElement('li');li.textContent=row.path;list.append(li);
  }
  by('localReview').hidden=false;copy.hidden=!supported;
  by('localCount').textContent='Prévia · '+rows.length+(rows.length===1?' arquivo':' arquivos');
  by('localNotice').textContent=supported?'Ao escolher o destino, você autoriza a criação de uma nova pasta LIA com estas cópias. Se interromper, as cópias já feitas permanecem.':'Baixe o ZIP e extraia no seu dispositivo para acessar as pastas.';
 }
 function select(){
  clear();by('localCode').value='';
  by('localFiles').hidden=task.value!=='files';by('localProject').hidden=task.value!=='project';by('localJson').hidden=task.value!=='json';
  if(task.value==='project')review(starter());
 }
 by('localPick').onclick=()=>{clear();input.click();};
 input.onchange=()=>{const files=Array.from(input.files);clear();if(files.length)review(files);};
 task.onchange=select;
 by('localCode').oninput=clear;
 by('localFormat').onclick=()=>{
  clear();
  try{
   const formatted=prettyJson(by('localCode').value);
   by('localFormatted').textContent=formatted;by('localFormatted').hidden=false;
   review([new File([formatted+'\n'],'dados.json')]);
   state.textContent='JSON válido. Confira a prévia antes de salvar.';
  }catch(error){state.textContent=error.message;}
 };
 by('localDiscard').onclick=()=>{clear();by('localCode').value='';task.value='files';select();};
 async function run(native){
  if(job||!selection.length)return;
  const controller=job=new AbortController(),files=selection;
  let progress='';
  for(const id of ['localZip','localCopy','localPick','localFormat'])by(id).disabled=true;
  state.textContent=native?'Escolha a pasta de destino.':'Preparando cópias…';
  try{
   if(native){
    const directory=await window.showDirectoryPicker({mode:'readwrite'});
    controller.signal.throwIfAborted();
    const name=await copyLocally(files,directory,controller.signal,(folder,count)=>{
     progress=count+' de '+files.length+' em '+folder;
     if(job===controller)state.textContent=progress;
    });
    if(job===controller)state.textContent='Cópias salvas em '+name;
   }else{
    const blob=await organizedZip(files,controller.signal);
    if(job===controller){downloadLocal(blob,'LIA-'+task.value+'.zip');state.textContent='ZIP preparado. Confira os downloads do navegador.';}
   }
  }catch(e){
   if(job===controller)state.textContent=(e.name==='AbortError'?'Operação cancelada.':'Não foi possível concluir. '+e.message)+' '+progress;
  }finally{
   if(job===controller){
    job=null;
    for(const id of ['localZip','localCopy','localPick','localFormat'])by(id).disabled=false;
   }
  }
 }
 copy.onclick=()=>void run(true);by('localZip').onclick=()=>void run(false);
 return ()=>{task.value='files';select();};
}
