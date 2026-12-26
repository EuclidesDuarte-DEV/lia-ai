// Read only bounded slide text. Never load macros, links, embedded files or remote resources.
export async function slideText(buffer){
 const a=new Uint8Array(buffer),d=new DataView(buffer),word=i=>d.getUint16(i,true),int=i=>d.getUint32(i,true);
 if(a.length>4000000||a.length<22)throw Error('SIZE');
 let off=a.length-22;
 while(off>0&&off>=a.length-65557&&int(off)!==0x06054b50)off--;
 if(off<1||int(off)!==0x06054b50||word(off+10)>1600)throw Error('ZIP');
 const dec=new TextDecoder('utf-8',{fatal:true}),entries=[];
 let pos=int(off+16),total=0;
 for(let n=0;n<word(off+10);n++){
  if(int(pos)!==0x02014b50)throw Error('DIR');
  const len=word(pos+28),name=dec.decode(a.subarray(pos+46,pos+46+len));
  const match=/^ppt\/slides\/slide([0-9]+)\.xml$/.exec(name);
  if(match){
   const method=word(pos+10),size=int(pos+24),compressed=int(pos+20),p=int(pos+42);
   if(word(pos+8)&1||![0,8].includes(method)||int(p)!==0x04034b50||size>750000||(total+=size)>3000000||entries.length>=80)throw Error('LIMIT');
   const start=p+30+word(p+26)+word(p+28);
   if(start+compressed>off)throw Error('SIZE');
   entries.push({method,size,start,compressed,index:Number(match[1])});
  }
  pos+=46+len+word(pos+30)+word(pos+32);
 }
 const parts=[];
 for(const {method,size,start,compressed,index} of entries.sort((a,b)=>a.index-b.index)){
  let bytes=a.subarray(start,start+compressed);
  if(method===8){
   const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   const out=new Uint8Array(size);let at=0;
   for(;;){const {value,done}=await reader.read();if(done)break;if(at+value.length>size){await reader.cancel();throw Error('SIZE')}out.set(value,at);at+=value.length}
   bytes=out.subarray(0,at);
  }
  if(bytes.length!==size)throw Error('SIZE');
  const text=Array.from(dec.decode(bytes).matchAll(/<a:t(?:\s[^>]*)?>([^<]*)<\/a:t>/gu),m=>m[1]).join('\n').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
  if(text.trim())parts.push('Slide '+index+'\n'+text);
 }
 if(!parts.length||parts.join('').length>60000)throw Error('EMPTY');
 return parts.join('\n\n');
}
