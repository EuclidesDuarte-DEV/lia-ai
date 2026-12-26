import {sourceAccept} from './lia-code.mjs?v=65';
// Local-only tasks. Never evaluate user code, traverse the disk or send file data.
const groups={
 Imagens:'jpg jpeg png gif webp heic heif avif bmp tiff',
 Videos:'mp4 mov mkv avi webm m4v',
 Audio:'mp3 m4a aac ogg wav flac',
 Documentos:'pdf doc docx odt txt rtf md ppt pptx odp',
 Planilhas:'csv xls xlsx ods tsv',
 Codigo:'js ts jsx tsx mjs py java sql css json xml yaml yml c cpp rs go php html'
};
const folders=new Map(Object.entries(groups).flatMap(([key,s])=>s.split(' ').map(ext=>[ext,key])));
for(const suffix of sourceAccept.split(','))if(!folders.has(suffix.slice(1)))folders.set(suffix.slice(1),'Codigo');
export function organize(selection){
 const files=Array.from(selection),used=new Set();
 if(!files.length||files.length>120||files.reduce((n,f)=>n+f.size,0)>64*1024*1024)
  throw Error('Escolha de 1 a 120 arquivos, até 64 MB no total.');
 return files.map(file=>{
  const name=file.name.normalize('NFC'),ext=name.split('.').pop().toLowerCase();
  if(!name.includes('.')||!folders.has(ext)||/^[. ]|[\\/:*?"<>|\x00-\x1f\u202a-\u202e\u2066-\u2069]|^(?:con|prn|aux|nul|com\d|lpt\d) *\./i.test(name)||new TextEncoder().encode(name).length>180)
   throw Error('Seleção contém nome ou tipo incompatível. Escolha fotos, vídeos, áudio, documentos, planilhas ou código com nomes simples.');
  const stem=name.slice(0,name.lastIndexOf('.')),folder=folders.get(ext);
  let target=name,i=1;
  while(used.has(target.toLowerCase()))target=stem+' ('+(++i)+').'+ext;
  used.add(target.toLowerCase());
  return {file,folder,target,path:folder+'/'+target};
 });
}
// Store without compression so a local ZIP can be saved in mobile browsers too.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 let n=i;
 for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0);
 return n>>>0;
});
export async function organizedZip(files,signal){
 const rows=organize(files),data=[],entries=[];
 let offset=0;
 for(const {file,path} of rows){
  signal?.throwIfAborted();
  const name=new TextEncoder().encode(path),bytes=new Uint8Array(await file.arrayBuffer());
  let crc=~0;
  for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);
  const header=new DataView(new ArrayBuffer(30)),entry=new DataView(new ArrayBuffer(46));
  header.setUint32(0,0x04034b50,true);header.setUint16(4,20,true);
  header.setUint16(6,0x800,true);header.setUint16(12,33,true);
  header.setUint32(14,~crc,true);header.setUint32(18,bytes.length,true);header.setUint32(22,bytes.length,true);
  header.setUint16(26,name.length,true);
  entry.setUint32(0,0x02014b50,true);entry.setUint16(4,20,true);
  new Uint8Array(entry.buffer).set(new Uint8Array(header.buffer,4),6);
  entry.setUint32(42,offset,true);
  data.push(header,name,bytes);entries.push(entry,name);
  offset+=30+name.length+bytes.length;
 }
 const end=new DataView(new ArrayBuffer(22));
 end.setUint32(0,0x06054b50,true);end.setUint16(8,rows.length,true);end.setUint16(10,rows.length,true);
 end.setUint32(12,entries.reduce((sum,part)=>sum+part.byteLength,0),true);end.setUint32(16,offset,true);
 signal?.throwIfAborted();
 return new Blob([...data,...entries,end],{type:'application/zip'});
}
async function unused(directory,name){
 try{await directory.getFileHandle(name);}
 catch(e){if(e.name==='NotFoundError')return;throw e;}
 throw Error('O destino já existe. Nenhum arquivo existente foi substituído.');
}
export async function copyLocally(files,directory,signal,progress=()=>{}){
 const rows=organize(files),name='LIA-'+crypto.randomUUID();
 signal.throwIfAborted();
 await unused(directory,name);
 signal.throwIfAborted();
 const root=await directory.getDirectoryHandle(name,{create:true});
 let count=0;
 progress(name,count);
 for(const {file,folder,target} of rows){
  signal.throwIfAborted();
  const category=await root.getDirectoryHandle(folder,{create:true});
  await unused(category,target);
  signal.throwIfAborted();
  const dest=await category.getFileHandle(target,{create:true});
  const write=await dest.createWritable();
  try{
   signal.throwIfAborted();await write.write(file);signal.throwIfAborted();await write.close();
  }catch(error){await write.abort().catch(()=>{});throw error;}
  progress(name,++count);
 }
 return name;
}
export function prettyJson(input){
 if(!input.trim()||input.length>80000)throw Error('Cole um JSON de até 80 mil caracteres.');
 try{JSON.parse(input);}catch(e){throw Error('JSON inválido. '+e.message.slice(0,170));}
 // Reindent the original tokens. Re-serializing could lose duplicate keys or round large IDs.
 let out='',depth=0,quoted=false,escaped=false,previous='';
 const line=()=>'\n'+'  '.repeat(depth);
 for(const ch of input){
  if(quoted){
   out+=ch;
   if(!escaped&&ch==='"')quoted=false;
   escaped=!escaped&&ch==='\\';
   continue;
  }
  if(/\s/.test(ch))continue;
  const closing=ch==='}'||ch===']';
  if(closing)--depth;
  if(previous==='['||previous==='{'){if(!closing)out+=line();}
  else if(closing||previous===',')out+=line();
  if(ch==='['||ch==='{'){if(++depth>80)throw Error('JSON muito profundo para exibir.');}
  if(ch==='"')quoted=true;
  out+=ch===':'?': ':ch;
  previous=ch;
 }
 return out;
}
