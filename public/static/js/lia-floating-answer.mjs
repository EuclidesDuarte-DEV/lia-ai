// Render model output as text nodes only, preserving basic Markdown structure.
export function answerBlocks(value){
 const blocks=[];let paragraph=[],code=null;
 const flush=()=>{if(paragraph.length)blocks.push({kind:'p',text:paragraph.join('\n')});paragraph=[];};
 for(const line of String(value??'').replace(/\r\n?/g,'\n').split('\n')){
  if(/^\s*\x60{3}/.test(line)){if(code!==null){blocks.push({kind:'pre',text:code.join('\n')});code=null;}else{flush();code=[];}continue;}
  if(code!==null){code.push(line);continue;}
  if(!line.trim()){flush();continue;}
  const h=line.match(/^\s*#{1,6}\s+(.+)$/),bullet=line.match(/^\s*[-*+]\s+(.+)$/),number=line.match(/^\s*(\d+)[.)]\s+(.+)$/);
  if(h||bullet||number){flush();blocks.push(h?{kind:'h',text:h[1]}:bullet?{kind:'li',text:bullet[1]}:{kind:'ol',text:number[2],number:number[1]});}else paragraph.push(line);
 }
 if(code!==null)blocks.push({kind:'pre',text:code.join('\n')});flush();return blocks;
}
function inline(doc,node,text){
 for(const part of text.split(/(\*\*[^*\n]+\*\*|\x60[^\x60\n]+\x60)/g)){
  if(!part)continue;
  if(part.startsWith('**')&&part.endsWith('**')){const el=doc.createElement('strong');el.textContent=part.slice(2,-2);node.append(el);}
  else if(part.startsWith('\x60')&&part.endsWith('\x60')){const el=doc.createElement('code');el.textContent=part.slice(1,-1);node.append(el);}
  else node.append(doc.createTextNode(part));
 }
}
export function renderAnswer(doc,target,text){
 const fragment=doc.createDocumentFragment();let list=null,kind='';
 for(const block of answerBlocks(text)){
  if(block.kind==='li'||block.kind==='ol'){
   if(kind!==block.kind){list=doc.createElement(block.kind==='li'?'ul':'ol');if(block.kind==='ol')list.start=Number(block.number);fragment.append(list);kind=block.kind;}
   const li=doc.createElement('li');if(block.kind==='ol')li.value=Number(block.number);inline(doc,li,block.text);list.append(li);continue;
  }
  kind='';list=null;const node=doc.createElement(block.kind==='h'?'h3':block.kind);
  if(block.kind==='pre')node.textContent=block.text;else inline(doc,node,block.text);
  fragment.append(node);
 }
 target.replaceChildren(fragment);
}
export function latestAnswer(chat){
 if(!chat?.querySelectorAll)return null;
 const messages=chat.querySelectorAll('.message.assistant .content');
 const source=messages[messages.length-1];
 return source?{source,text:source.innerText||source.textContent||''}:null;
}
