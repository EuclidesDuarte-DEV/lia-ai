// Only a Web Worker loads the optional parsers and SQLite. Never run submitted JS or native code.
export const examples={
 python:'def media(notas):\n    if not notas:\n        raise ValueError("Informe ao menos uma nota")\n    return sum(notas) / len(notas)\n\nassert media([6, 8]) == 7\nprint(media([6, 8]))',
 javascript:'function total(itens) {\n  return itens.reduce((soma, item) =>\n    soma + item.preco * item.quantidade, 0);\n}\nconsole.assert(total([{ preco: 10, quantidade: 3 }]) === 30);',
 sql:[
  'CREATE TABLE alunos (',
  '  id INTEGER PRIMARY KEY,',
  '  nome TEXT NOT NULL CHECK(length(trim(nome)) > 0)',
  ');',
  'CREATE TABLE cursos (',
  '  id INTEGER PRIMARY KEY,',
  '  titulo TEXT NOT NULL UNIQUE',
  ');',
  'CREATE TABLE matriculas (',
  '  aluno_id INTEGER NOT NULL REFERENCES alunos(id),',
  '  curso_id INTEGER NOT NULL REFERENCES cursos(id),',
  '  PRIMARY KEY (aluno_id, curso_id)',
  ');',
  'CREATE INDEX por_curso ON matriculas(curso_id);',
  '',
  "INSERT INTO alunos VALUES (1, 'Ana'), (2, 'João');",
  "INSERT INTO cursos VALUES (1, 'Lógica'), (2, 'Python');",
  'INSERT INTO matriculas VALUES (1, 1), (1, 2), (2, 1);',
  '',
  'SELECT c.titulo AS curso, count(m.aluno_id) AS alunos',
  'FROM cursos c LEFT JOIN matriculas m ON c.id = m.curso_id',
  'GROUP BY c.id, c.titulo ORDER BY c.titulo;'
 ].join('\n')
};
const parsers={python:'python',javascript:'javascript',typescript:'javascript',jsx:'javascript',tsx:'javascript',css:'css',java:'java',cpp:'cpp',rust:'rust',php:'php'};
export const supported=key=>key==='json'||key==='sql'||Object.hasOwn(parsers,key);
const clip=value=>String(value).length>220?String(value).slice(0,219)+'…':String(value);
function point(text,offset){
 const before=text.slice(0,offset),line=before.split('\n').length;
 return {line,column:offset-before.lastIndexOf('\n'),offset};
}
export async function diagnose(key,text){
 if(!supported(key)||key==='sql')throw Error('Use a revisão da LIA para esta linguagem.');
 if(key==='json'){
  try{JSON.parse(text);return [];}
  catch(e){const n=/position (\d+)/i.exec(e.message)?.[1];
   return [{...(n?point(text,+n):{}),hint:'JSON inválido. '+clip(e.message)}];}
 }
 const bundle=await import('../lia-code-65/parsers.mjs');
 const dialect={typescript:'ts',tsx:'ts jsx',jsx:'jsx'}[key];
 let parser=bundle[parsers[key]];
 if(dialect)parser=parser.configure({dialect});
 const issues=[],cursor=parser.parse(text).cursor();
 do{
  if(!cursor.type.isError)continue;
  const {from,to}=cursor,loc=point(text,from),row=text.split('\n')[loc.line-1]||'';
  let hint=from===to?'Verifique se falta um símbolo antes deste ponto.':'Confira “'+clip(text.slice(from,to).trim()||row.trim())+'” e a linha anterior.';
  if(key==='python'&&/^\s*(?:async\s+)?(?:if|elif|else|class|def|for|while|try|except|finally|with)\b/.test(row)&&!row.split('#')[0].trim().endsWith(':'))
   hint='Confira se falta “:” ao fim do cabeçalho.';
  if(!issues.some(v=>v.offset===from))issues.push({...loc,hint});
 }while(issues.length<8&&cursor.next());
 return issues;
}

const cell=v=>v===null?'NULL':v instanceof Uint8Array?'BLOB ('+v.byteLength+' bytes)':clip(v);
export function trySqlite(SQL,text){
 if(!text.trim()||text.length>60000||text.includes('\0'))throw Error('Use um script SQL de até 60 mil caracteres.');
 const db=new SQL.Database();
 try{
  db.run('PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF; PRAGMA temp_store=MEMORY; PRAGMA hard_heap_limit=25165824; PRAGMA max_page_count=2048;');
  const iterator=db.iterateStatements(text);
  let n=0,instruction=1,columns=[],values=[],count=0,work=0;
  try{
   for(const stmt of iterator){
    instruction=++n;
    if(n>500)throw Error('Use no máximo 500 instruções.');
    const cols=stmt.getColumnNames();
    if(cols.length>60)throw Error('Escolha até 60 colunas por consulta.');
    if(cols.length){columns=cols.map(clip);values=[];count=0;}
    while(stmt.step()){
     if(++work>50000)throw Error('Use LIMIT ou teste com menos dados.');
     if(++count<=40)values.push(stmt.get(null,{useBigInt:true}).map(cell));
    }
    instruction=n+1;
   }
  }catch(e){
   throw Error('Instrução '+instruction+' · '+clip(e.message));
  }
  if(!n)throw Error('Escreva pelo menos uma instrução SQL.');
  // Export closes the connection. Never offer a file containing a silent rollback.
  try{db.run('BEGIN; ROLLBACK;');}catch{throw Error('Há uma transação em aberto. Finalize com COMMIT ou ROLLBACK e tente de novo.');}
  if(db.exec('SELECT 1 FROM pragma_foreign_key_check LIMIT 1').length)throw Error('Há referências inválidas entre tabelas. Confira as chaves estrangeiras.');
  if(db.exec('PRAGMA quick_check(1)')[0]?.values[0][0]!=='ok')throw Error('A verificação de integridade do SQLite falhou.');
  const tables=(db.exec("SELECT name FROM main.sqlite_schema WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name LIMIT 100")[0]?.values||[]).map(r=>clip(r[0]));
  const bytes=tables.length?db.export():null;
  if(bytes&&bytes.byteLength>8388608)throw Error('Banco maior que 8 MB. Teste com menos dados.');
  return {tables,columns,values,count,n,bytes};
 }finally{db.close();}
}
