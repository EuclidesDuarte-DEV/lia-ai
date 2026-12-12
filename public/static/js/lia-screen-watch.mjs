// Region coordinates are relative to the captured surface and remain local.
const regions = {
  center: ['Centro', .2, .25, .6, .5],
  upper: ['Metade superior', .04, .05, .92, .4],
  lower: ['Metade inferior', .04, .54, .92, .4]
};
export async function cropScreen(frame, region) {
 const img = new Image(); img.src = frame; await img.decode();
 const [,x,y,w,h] = regions[region];
 const canvas = document.createElement('canvas');
 const sw = img.width*w, sh = img.height*h, scale = Math.min(1,960/sw,960/sh);
 canvas.width = Math.max(1,Math.round(sw*scale)); canvas.height = Math.max(1,Math.round(sh*scale));
 canvas.getContext('2d',{alpha:false}).drawImage(img,img.width*x,img.height*y,sw,sh,0,0,canvas.width,canvas.height);
 const jpeg = canvas.toDataURL('image/jpeg',.68);
 if(jpeg.length>380000)throw Error('Escolha uma área menor.');
 return {jpeg,shape:img.width+'x'+img.height};
}
export function screenWatch(parent, share, request) {
 const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
 const box=el('details'),title=el('summary','Análise periódica de uma área');
 const select=el('select');select.setAttribute('aria-label','Área da tela');
 for(const [id,[name]] of Object.entries(regions)){const opt=el('option',name);opt.value=id;select.append(opt);}
 const preview=el('button','Ver área no aparelho'),confirm=el('button','Autorizar análise a cada 30 s'),stop=el('button','Parar análise periódica');
 const badge=el('button','Análise periódica ativa · Parar'),image=el('img'),result=el('p');
 result.setAttribute('role','status');image.alt='Área que poderá ser enviada à LIA';image.style.maxWidth='100%';
 for(const button of [preview,confirm,stop,badge])button.type='button';
 box.append(title,el('p','Confira a região antes de autorizar. Enquanto ativo, mudanças nessa região poderão ser enviadas à LIA, inclusive ao trocar de aplicativo. Pare antes de abrir senhas ou dados bancários.'),select,preview,image,confirm,stop,result);
 parent.append(box,badge);let epoch=0,timer,controller,shape,previous,granted=false;
 function reset(message=''){
  ++epoch;clearTimeout(timer);controller?.abort();controller=null;granted=false;previous=null;shape=null;
  confirm.hidden=stop.hidden=badge.hidden=image.hidden=true;image.removeAttribute('src');select.disabled=false;preview.disabled=false;
  result.textContent=message;
 }
 async function tick(id){
  try{
   const sample=await cropScreen(await share.freshFrame(),select.value);
   if(id!==epoch||!granted)return;
   if(sample.shape!==shape)throw Error('Dimensões da tela alteradas. Revise a área novamente.');
   if(previous!==sample.jpeg){
    controller=new AbortController();
    const response=await request('/api/workspace/screen/ask',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'Explique brevemente o que está visível nesta região da tela e omita informações pessoais e financeiras.',frame:sample.jpeg,confirm_screen:true,monitor_region:true})});
    const data=await response.json();
    if(id!==epoch)return;
    if(!data.screen_analyzed)throw Error('Análise indisponível.');
    previous=sample.jpeg;result.textContent=data.response;
   }
   if(id===epoch)timer=setTimeout(()=>void tick(id),30000);
  }catch(error){if(id===epoch)reset('Análise periódica encerrada. '+error.message);}
 }
 preview.onclick=async()=>{
  reset();const id=epoch;preview.disabled=true;
  try{const sample=await cropScreen(await share.freshFrame(),select.value);
   if(id!==epoch)return;shape=sample.shape;image.src=sample.jpeg;image.hidden=false;confirm.hidden=false;
  }catch(error){if(id===epoch)reset(error.message);}
  finally{if(id===epoch)preview.disabled=false;}
 };
 confirm.onclick=()=>{
  if(!shape||granted||!share.active())return;
  granted=true;confirm.hidden=image.hidden=true;image.removeAttribute('src');select.disabled=preview.disabled=true;
  badge.hidden=stop.hidden=false;result.textContent='Analisando a região autorizada…';void tick(epoch);
 };
 stop.onclick=badge.onclick=()=>reset('Análise periódica encerrada.');select.onchange=()=>reset();
 reset();box.hidden=true;
 return status=>{box.hidden=!status.active;if(!status.active||status.paused)reset();};
}
