// Minimal standards-compatible DOCX (stored ZIP) and PDF (WinAnsi, paginated).
const enc=new TextEncoder();const b=s=>enc.encode(s);const join=xs=>{const out=new Uint8Array(xs.reduce((a,x)=>a+x.length,0));let o=0;for(const x of xs){out.set(x,o);o+=x.length;}return out;};
const bytes=(n,f)=>{const a=new Uint8Array(n);f(new DataView(a.buffer));return a;};
function crc(a){let c=~0;for(const x of a){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return ~c>>>0;}
function zip(files){let off=0;const local=[],central=[];for(const [name,s] of Object.entries(files)){const n=b(name),d=b(s),c=crc(d);const l=bytes(30,v=>{v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,c,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);});const h=bytes(46,v=>{v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint32(16,c,true);v.setUint32(20,d.length,true);v.setUint32(24,d.length,true);v.setUint16(28,n.length,true);v.setUint32(42,off,true);});local.push(l,n,d);central.push(h,n);off+=l.length+n.length+d.length;}const z=join(central);return join([...local,z,bytes(22,v=>{v.setUint32(0,0x06054b50,true);v.setUint16(8,Object.keys(files).length,true);v.setUint16(10,Object.keys(files).length,true);v.setUint32(12,z.length,true);v.setUint32(16,off,true);})]);}
const xml=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const blocks=text=>String(text).replace(/\r/g,'').split('\n').map((raw,i)=>{const l=raw.trim();const h=l.match(/^(#{1,6})\s+(.+)$/);const title=i===0&&(h||l.length<=90&&!/[.!?]$/.test(l)&&!/^[-*•]\s/.test(l));return {kind:title?'title':!l?'blank':h?'heading':/^(?:[-*•]\s+|\d+[.)]\s+)/.test(l)?'list':'body',text:(h?h[2]:l).replace(/\*\*/g,'').replace(/^[-*]\s+/,'• ')};});
export function docx(text){
 const rows=blocks(text);
 const p=rows.map((x,i)=>{
  if(/^\|.*\|$/.test(x.text)){
   if(i&&rows[i-1].text.startsWith('|'))return '';
   const lines=[];
   for(let k=i;k<rows.length&&/^\|.*\|$/.test(rows[k].text);k++)if(!/^[-|: ]+$/.test(rows[k].text))lines.push(rows[k].text.slice(1,-1).split('|'));
   if(!lines.length)return '';
   const width=Math.floor(9200/Math.max(...lines.map(r=>r.length)));
   return '<w:tbl><w:tblPr><w:tblW w:type="pct" w:w="5000"/></w:tblPr><w:tblGrid>'+('<w:gridCol w:w="'+width+'"/>').repeat(Math.max(...lines.map(r=>r.length)))+'</w:tblGrid>'+lines.map((r,j)=>'<w:tr><w:trPr><w:cantSplit/>'+(!j?'<w:tblHeader/>':'')+'</w:trPr>'+r.map(cell=>'<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="'+width+'"/><w:shd w:fill="'+(!j?'363264':j%2?'F3F2FC':'FFFFFF')+'"/></w:tcPr><w:p>'+(!j?'<w:pPr><w:keepNext/></w:pPr>':'')+'<w:r><w:rPr><w:color w:val="'+(j?'25253D':'FFFFFF')+'"/></w:rPr><w:t>'+xml(cell.trim())+'</w:t></w:r></w:p></w:tc>').join('')+'</w:tr>').join('')+'</w:tbl><w:p/>';
  }
  const heading=x.kind==='heading',title=x.kind==='title',blank=x.kind==='blank',list=x.kind==='list';const size=title?40:heading?28:22;return '<w:p><w:pPr><w:spacing w:before="'+(heading?200:title?80:0)+'" w:after="'+(blank?0:heading?100:title?240:120)+'" w:line="276" w:lineRule="auto"/>'+(title||heading?'<w:keepNext/>':'')+(list?'<w:ind w:left="360" w:hanging="180"/>':'')+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="'+size+'"/><w:color w:val="'+(title||heading?'243B53':'263238')+'"/>'+(title||heading?'<w:b/>':'')+'</w:rPr><w:t xml:space="preserve">'+xml(x.text)+'</w:t></w:r></w:p>';}).join('');
 return zip({'[Content_Types].xml':'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>','_rels/.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>','word/_rels/document.xml.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>','word/footer1.xml':'<?xml version="1.0"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:t xml:space="preserve">Página </w:t></w:r><w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>','word/document.xml':'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>'+p+'<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1320" w:bottom="1320" w:left="1320" w:right="1320" w:footer="720"/></w:sectPr></w:body></w:document>'});
}
function pdfString(s){return [...s].map(c=>{let x=c.charCodeAt(0);if(x>255){const t={'“':'"','”':'"','’':"'",'–':'-','—':'-','•':'*'}[c]||'?';x=t.charCodeAt(0);}return x===40||x===41||x===92||x<32||x>126?'\\'+x.toString(8).padStart(3,'0'):String.fromCharCode(x);}).join('');}
export function pdf(text){
 const rows=blocks(text).flatMap(({kind,text:l})=>{let out=[];if(/^[-|: ]+$/.test(l)&&l.includes('|'))return [];
 if(l.startsWith('|'))l=l.slice(1,-1).split('|').map(c=>c.trim()).join('    /    ');
 const max=kind==='title'?40:kind==='heading'?57:78;while(l.length>max){let n=l.lastIndexOf(' ',max);if(n<15)n=max;out.push({kind,text:l.slice(0,n)});l=l.slice(n).trimStart();}return [...out,{kind,text:l}];});
 const pages=[[]];let y=780;
 for(const row of rows){const h=row.kind==='title'?29:row.kind==='heading'?23:row.kind==='blank'?9:16;if(y-h<68){pages.push([]);y=780;}pages.at(-1).push({...row,y});y-=h;}
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];const kids=[];
 for(const [i,p] of pages.entries()){const page=objects.length+1,stream=page+1;kids.push(page+' 0 R');let c='0.34 0.23 0.66 rg 48 807 26 3 re f BT /F2 9 Tf 1 0 0 1 81 805 Tm (LIA AI) Tj ET 0.84 0.88 0.91 RG 48 55 m 547 55 l S\n';
 for(const r of p){if(r.kind==='blank')continue;const emph=['title','heading'].includes(r.kind);const approx=[...r.text].reduce((n,c)=>n+(/[MW@%]/.test(c)?.98:/[A-Z0-9]/.test(c)?.76:/[ .,il:]/.test(c)?.31:.59),0);
 const size=Math.min(r.kind==='title'?20:r.kind==='heading'?14:11,Math.floor(4890/Math.max(1,approx))/10);c+='BT /'+(emph?'F2':'F1')+' '+size+' Tf '+(emph?'0.14 0.23 0.33':'0.15 0.20 0.23')+' rg 1 0 0 1 '+(r.kind==='list'?58:48)+' '+r.y+' Tm ('+pdfString(r.text)+') Tj ET\n';}
 c+='BT /F1 9 Tf 0.36 0.42 0.48 rg 1 0 0 1 48 40 Tm (P'+pdfString('ágina')+' '+(i+1)+' / '+pages.length+') Tj ET\n';
 objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+stream+' 0 R >>','<< /Length '+b(c).length+' >>\nstream\n'+c+'endstream');}
 objects[1]='<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+kids.length+' >>';let out='%PDF-1.4\n',offsets=[0];objects.forEach((s,i)=>{offsets.push(b(out).length);out+=(i+1)+' 0 obj\n'+s+'\nendobj\n';});const start=b(out).length;out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';return b(out);
}

// Native spreadsheet generation: no formula execution and no external service.
export function parseSheet(text){
 let source=String(text).trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
 const d=JSON.parse(source);if(!d||!Array.isArray(d.rows)||d.rows.length<1||d.rows.length>200)throw Error('SHEET_ROWS');
 let width=0;
 const rows=d.rows.map(row=>{if(!Array.isArray(row)||row.length>20)throw Error('SHEET_COLS');width=Math.max(width,row.length);
 return row.map(v=>{if(v===null)return '';if(typeof v==='number'&&Number.isFinite(v))return v;if(typeof v==='boolean')return v;if(typeof v==='string')return v.slice(0,1000);throw Error('SHEET_CELL');});});
 if(!width)throw Error('SHEET_EMPTY');
 const title=typeof d.title==='string'?d.title.trim().slice(0,100)||'Planilha LIA':'Planilha LIA';
 return {title,rows};
}
function colName(i){let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;}
export function xlsx(sheet){
 const rows=sheet.rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{
 const ref=colName(j)+(i+1),style=i===0?' s="1"':i%2===0?' s="2"':'';
 const formula=sheet.formulas?.[ref];
 if(typeof v==='number'&&typeof formula==='string'&&/^(SUM|AVERAGE|MIN|MAX)\([A-T][0-9]{1,3}:[A-T][0-9]{1,3}\)$/.test(formula))return '<c r="'+ref+'"'+style+'><f>'+formula+'</f><v>'+v+'</v></c>';
 if(typeof v==='number')return '<c r="'+ref+'"'+style+'><v>'+v+'</v></c>';
 if(typeof v==='boolean')return '<c r="'+ref+'" t="b"'+style+'><v>'+(v?1:0)+'</v></c>';
 return '<c r="'+ref+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
 }).join('')+'</row>').join('');
 const n='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
 const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const types='http://schemas.openxmlformats.org/package/2006/content-types';
 const declaration='<?xml version="1.0" encoding="UTF-8"?>';
 const width=Math.max(...sheet.rows.map(r=>r.length));
 const columns=Array.from({length:width},(_,i)=>{const max=Math.max(10,...sheet.rows.map(r=>String(r[i]??'').length));return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.min(55,max+3)+'" customWidth="1"/>';}).join('');
 return zip({
 '[Content_Types].xml':declaration+'<Types xmlns="'+types+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
 '_rels/.rels':declaration+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':declaration+'<workbook xmlns="'+n+'" xmlns:r="'+rel.slice(0,-1)+'"><sheets><sheet name="Planilha" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':declaration+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'styles" Target="styles.xml"/></Relationships>',
 'xl/styles.xml':declaration+'<styleSheet xmlns="'+n+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF354477"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F4F8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
 'xl/worksheets/sheet1.xml':declaration+'<worksheet xmlns="'+n+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+columns+'</cols><sheetData>'+rows+'</sheetData><autoFilter ref="A1:'+colName(width-1)+sheet.rows.length+'"/></worksheet>'
 });
}
export function csv(sheet){
 // Neutralize CSV formulas in user/model-controlled strings; numeric cells remain numeric.
 const cell=v=>{let s=String(v??'');if(typeof v==='string'&&/^[\s]*[=+@\-\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 return b('\uFEFF'+sheet.rows.map(r=>r.map(cell).join(';')).join('\r\n')+'\r\n');
}

export {zip,xml};
// Only formulas generated from column coordinates and finite numeric cells.
// A string received from the model or the user is always stored as text.
export function summarizeSheet(sheet,mode='SUM'){
 if(!['SUM','AVERAGE','MAX','MIN'].includes(mode))return sheet;
 const rows=sheet.rows.map(r=>r.slice()),end=rows.length,formulas={};
 if(end<2||end>=200)throw Error('SHEET_RANGE');
 const titles={SUM:'Total',AVERAGE:'Média',MIN:'Mínimo',MAX:'Máximo'};
 const last=Array.from({length:Math.max(...rows.map(r=>r.length))},(_,i)=>{
  const values=rows.slice(1).map(r=>r[i]).filter(Number.isFinite);
  if(!values.length)return i===0?titles[mode]:'';
  const col=colName(i);
  formulas[col+(end+1)]=mode+'('+col+'2:'+col+end+')';
  return mode==='MAX'?Math.max(...values):mode==='MIN'?Math.min(...values):values.reduce((a,b)=>a+b,0)/(mode==='AVERAGE'?values.length:1);
 });
 if(!Object.keys(formulas).length||last.some(v=>typeof v==='number'&&!Number.isFinite(v)))throw Error('SHEET_RANGE');
 rows.push(last);
 return {...sheet,rows,formulas};
}
