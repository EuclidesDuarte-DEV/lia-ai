import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {programmingPlan,sourceContext,guardProgramming} from '../src/programming.mjs';
import {chatGuard} from '../src/grounding.mjs';
import {sourceFile,codeIntent,hasCredential,language} from '../public/static/js/lia-code.mjs';
import {diagnose,examples,supported} from '../public/static/js/lia-code-lab.mjs';
import {speechProse} from '../public/static/js/lia-code-ui.mjs';

test('V65 recognizes practical coding tasks and requested technologies in plain language',()=>{
 for(const [text,task,lang] of [
  ['explica essa procedure GeneXus WorkWithPlus','teach','GeneXus'],
  ['me ensina a criar um site em JavaScript','teach','JavaScript'],
  ['arruma o codgo de pyton que nao roda','fix','Python'],
  ['corrige meu código em C++','fix','C++'],['monte uma API em C#','build','C#'],
  ['Crie testes unitários em Java','test','Java'],['otimize meu script em PowerShell','review','PowerShell'],
  ['faz uma função em Go pra mim','build','Go'],['faça um site com HTML e CSS','build','HTML'],
  ['Build a REST API in TypeScript','build','TypeScript'],['me explica a classe Usuario.cs','teach','C#']]){
  const plan=codeIntent(text);assert.equal(plan?.task,task,text);assert.ok(plan.languages.includes(lang),text);
 }
 assert.equal(codeIntent('Corrige isso',['cliente.mjs','api.cs']).task,'fix');
 assert.equal(codeIntent('faça uma API para o envio do código de verificação').task,'build');
 assert.ok(codeIntent('const x = 1;'));
 assert.ok(codeIntent('Traceback (most recent call last):\nNameError: x'));
 assert.ok(!sourceFile('.env')&&!sourceFile('foto.png')&&!sourceFile('programa.exe'));
 assert.ok(['app.kt','demo.cs','t.swift','teste.tsx','f.rs','schema.prisma','server.go','code.gx','Dockerfile'].every(sourceFile));
 assert.equal(language('c#').ext,'cs');
});

test('V65 keeps deliverables, research and verification codes separate',()=>{
 for(const q of ['Crie um vídeo sobre Python','Crie um PDF sobre banco de dados','Faça uma foto de uma cobra python',
  'Crie uma imagem de Java','Qual é o código PIX?', 'Esqueci o código de verificação','código penal brasileiro',
  'me manda num arquivo Python','agora em JSON','pesquise as novidades do JavaScript','banco de imagens',
  'programação da TV','analise esse PDF','Quero abrir uma conta no banco','crie uma planilha de estoque']){
  assert.equal(codeIntent(q),null,q);
 }
 for(const q of ['Faça uma função para gerar PDF','Crie um código Python que converte fotos em vídeo',
  'quero um script que gere uma planilha','Faça um site com uma imagem de fundo','Crie uma API REST que recebe arquivos PDF']){
  assert.ok(codeIntent(q),q);
 }
});

test('V65 SQL dialects, coding follow-ups, mode and effort remain scoped',()=>{
 for(const [name,dialect] of [['postgres','PostgreSQL'],['MSsql','SQL Server'],['mysql','MySQL'],['Oracle','Oracle'],['sqlite3','SQLite'],['MariaDB','MariaDB'],['Cloudflare D1','Cloudflare D1']]){
  const q='Crie um banco de dados de vendas em '+name;
  assert.equal(codeIntent(q)?.dialect,dialect);
  const p=programmingPlan(q,[],[],'auto');
  assert.equal(p.effort,'high');assert.ok(p.instruction.includes('Dialeto reconhecido: '+dialect));
  assert.match(p.instruction,/consultas parametrizadas/);
 }
 assert.ok(codeIntent('crie um banco pra minha loja').db);
 const previous={user:'Monte uma tabela de estoque em MySQL',assistant:'```sql\nCREATE TABLE estoque(id INT);\n```'};
 assert.equal(codeIntent('Agora inclua o preço',[],previous).dialect,'MySQL');
 assert.equal(codeIntent('Agora crie uma imagem de uma praia',[],previous),null);
 assert.equal(codeIntent('Qual é a capital do Brasil?',[],previous),null);
 assert.equal(programmingPlan('Agora inclua o preço',[previous],[],'low').maxTokens,700);
 assert.equal(programmingPlan('Agora inclua o preço',[previous],[],'max').maxTokens,6400);
 assert.equal(programmingPlan('oi',[],[],'auto'),null);
});

test('V65 large source selection prioritizes the exact requested line with indentation',()=>{
 const file={name:'calculos.py',body:Array.from({length:1700},(_,i)=>'    result = preco_'+(i+1)+' * qtd').join('\n')};
 const text=sourceContext(file,'Corrija a linha 1212',3500);
 assert.ok(text.length<=3500);
 assert.match(text,/Arquivo parcial/);assert.match(text,/\n    result = preco_1212 \* qtd\n/);
 assert.equal(sourceContext({name:'ex.py',body:'\tprint("Oi")\n'},'Explique',800),'\tprint("Oi")\n');
});

test('V65 real parsers check Python, JS, TS, JSX, TSX, Java, C++, Rust, PHP, CSS and JSON without execution',async()=>{
 for(const [key,text] of Object.entries({python:examples.python,javascript:examples.javascript,
  typescript:'let x: number = 1;',tsx:'const x: JSX.Element = <div/>;',jsx:'const x = <div/>;',java:'class A {}',
  cpp:'int main() { return 0; }',rust:'fn main() {}',css:'body {color: red}',php:'<?php echo 1;',json:'{"preco":1}'})){
  assert.ok(supported(key));assert.deepEqual(await diagnose(key,text),[],key);
 }
 assert.ok((await diagnose('json','{"id":1,}')).length);
 const bad=await diagnose('python','def soma(x,y)\n    return x+y');
 assert.equal(bad[0].line,1);assert.match(bad[0].hint,/cabeçalho/);
 assert.equal((await diagnose('javascript','function somar(){\nconst a = ;\n}'))[0].line,2);
 assert.deepEqual(await diagnose('javascript','globalThis.liaProbe = true;'),[]);
 assert.equal(globalThis.liaProbe,undefined);
 await assert.rejects(diagnose('genexus','Event Start'),/revisão/);
});

test('V65 example schema enforces constraints and produces the expected join using native SQLite',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec('PRAGMA foreign_keys=ON;');db.exec(examples.sql);
 assert.equal(db.prepare('SELECT count(*) AS n FROM matriculas').get().n,3);
 assert.throws(()=>db.exec('INSERT INTO matriculas VALUES(1,1)'),/UNIQUE/);
 assert.throws(()=>db.exec('INSERT INTO matriculas VALUES(999,1)'),/FOREIGN KEY/);
 assert.throws(()=>db.exec("INSERT INTO alunos VALUES(3,' ')"),/CHECK/);
 db.close();
});

test('V65 code stays literal and separate from prose, fake delivery claims and speech',()=>{
 const block='```python app.py\nprint("Aqui está o arquivo PDF")\n```';
 const raw='Aqui está o arquivo app.py\n'+block+'\nTestei o script com sucesso.\nBaixe aqui https://example.org/lixo.zip';
 const guard=guardProgramming(chatGuard('crie um script para gerar PDF'));
 assert.equal(guard(raw),block);
 assert.equal(speechProse('Confira.\n'+block+'\nPronto.').replace(/\s+/g,' '),'Confira. Pronto.');
 assert.equal(speechProse('```py\nprint("oi")'),'');
 assert.ok(hasCredential('postgresql://user:fake@localhost/store'));
 assert.ok(hasCredential('ghp_'+'A'.repeat(32)));
 assert.ok(!hasCredential('db = os.environ["DATABASE_URL"]'));
});
