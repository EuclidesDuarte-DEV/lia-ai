// Lossless text/table conversions do not ask an LLM to transcribe data.
import {parseSheet,summarizeSheet} from './documents.mjs';
const fold=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
export function parseCsv(text){
 const source=text.replace(/^\uFEFF/,'').trimEnd();
 const line=source.split(/\r?\n/,1)[0].replace(/"(?:[^"]|"")*"/g,'');
 const delimiter=[';',',','\t'].sort((a,b)=>line.split(b).length-line.split(a).length)[0];
 const rows=[];let row=[],field='',quoted=false,ended=false;
 for(let i=0;i<=source.length;i++){
  const c=source[i]??'\n';
  if(quoted){
   if(c!=='"')field+=c;
   else if(source[i+1]==='"'){field+='"';i++;}
   else {quoted=false;ended=true;}
   continue;
  }
  if(c==='"'&&!field&&!ended){quoted=true;continue;}
  if(c===delimiter||c==='\r'||c==='\n'){
   if(field.length>1000)throw Error('CELL_LIMIT');
   const raw=field.trim(),s=delimiter===';'?raw.replace(',','.'):raw;
   const numeric=rows.length>0&&/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s)&&s.length<=15;
   row.push(numeric?Number(s):field);field='';ended=false;
   if(c===delimiter)continue;
   if(c==='\r'&&source[i+1]==='\n')i++;
   if(row.some(x=>x!==''))rows.push(row);row=[];continue;
  }
  if(ended||c==='"')throw Error('CSV_FORMAT');
  field+=c;
 }
 if(quoted||rows.length<2||rows[0].length<2||rows.some(r=>r.length!==rows[0].length))throw Error('CSV_ROWS');
 return parseSheet(JSON.stringify({rows}));
}
export function directConversion(file,request,format,mode){
 const q=fold(request);
 if(!file||!/\b(?:convert\w*|export\w*|transform\w*|salv[ae]|passe|passa|sem (?:alterar|mudar)|preserve o texto)\b/.test(q))return null;
 if(/\b(?:resum\w*|reescrev\w*|analise|traduz\w*|explique|melhor\w*|corrig\w*|corrij\w*|edite|acrescente|mude|compar\w*|pesquis\w*)\b/.test(q))return null;
 const title=file.name.replace(/\.[^.]+$/,'').slice(0,100);
 if(/\.csv$/i.test(file.name)&&['xlsx','csv'].includes(format)){
  const sheet=parseCsv(file.body);
  sheet.title=title;
  if(mode){summarizeSheet(sheet,mode);sheet.summary=mode;}
  return {stored:JSON.stringify(sheet),title};
 }
 if(/\.md$/i.test(file.name)&&format==='pptx'&&/^##\s+\S/m.test(file.body))return {stored:file.body,title};
 if(['txt','md','docx','pdf'].includes(format))return {stored:file.body,title};
 if(format==='json'&&/\.json$/i.test(file.name))return {stored:JSON.stringify(JSON.parse(file.body),null,2),title};
 return null;
}
