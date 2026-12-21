// One fresh, disposable Worker per explicit check. No connection to the application's D1.
self.onmessage=async({data:{key,text}})=>{
 try{
  if(typeof text!=='string'||text.length>60000||!text.trim())throw Error('Informe até 60 mil caracteres de código.');
  const {diagnose,trySqlite}=await import('./lia-code-lab.mjs?v=65');
  if(key!=='sql'){self.postMessage({issues:await diagnose(key,text)});return;}
  importScripts('../lia-code-65/sql-wasm.js');
  const sql=await self.initSqlJs({locateFile:()=>'/static/lia-code-65/sql-wasm.wasm'});
  const result=trySqlite(sql,text);
  self.postMessage(result,result.bytes?[result.bytes.buffer]:[]);
 }catch(e){self.postMessage({error:String(e?.message||'Falha ao iniciar a ferramenta local.').slice(0,350)});}
};
