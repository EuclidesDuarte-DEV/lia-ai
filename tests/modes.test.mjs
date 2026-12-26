import test from 'node:test';
import assert from 'node:assert/strict';
import {guideSession} from '../public/static/js/lia-guide-session.mjs';
import {guidanceLevel,guidePrompt,gamePlan,shotPlan} from '../public/static/js/lia-guidance.mjs';
import {organize,prettyJson,copyLocally,organizedZip} from '../public/static/js/lia-local.mjs';
import {route} from '../src/worker.mjs';
import {setImmediate as flush} from 'node:timers/promises';

test('adaptive cues stay with the current difficulty and respect opt out',()=>{
 const history=[{user:'Como eu uso o editor?'},{user:'não entendi'}];
 assert.equal(guidanceLevel('Lia, n entendi'), 'example');
 assert.equal(guidanceLevel('ainda não consegui',history),'step');
 assert.equal(guidanceLevel('Feito!',history),'step');
 assert.equal(guidanceLevel('Agora entendi',history),'off');
 assert.equal(guidanceLevel('Fale sobre música',history),'off');
 assert.equal(guidanceLevel('Isso está escrito como "não entendi"'), 'off');
 assert.equal(guidanceLevel('Não entendi',[...history,{user:'agora entendi'}]),'example');
 assert.equal(guidanceLevel('tá difícil',history,'off'),'off');
 assert.equal(guidanceLevel('tá difícil',history,'example'),'example');
 assert.equal(guidanceLevel('Olá',history,'__proto__'),'off');
 assert.equal(route('Não entendi. Pode explicar de outro jeito?').action,'chat');
});
test('Studio retains explicit aspect, routes photos correctly and never makes up a subject',()=>{
 const {base,shots}=shotPlan('Um barco no mar, vertical','cinema','landscape');
 assert.equal(shots.length,3);
 for(const shot of shots){assert.ok(shot.startsWith(base));assert.doesNotMatch(shot,/horizontal/i);}
 assert.equal(route('Crie uma foto. '+base).action,'image');
 assert.throws(()=>shotPlan('...'));
});
test('game strategy and hardware carry over to Vision without triggering media generation',()=>{
 const {tip,prompt,goal}=gamePlan('REMATCH','fps','GTX 1650','Quedas de quadros');
 assert.match(tip,/30 segundos/);assert.match(goal,/GTX 1650/);
 assert.match(guidePrompt(goal,'step'),/uma única ação/);
 assert.equal(route(prompt).action,'chat');
 assert.match(gamePlan('MTA San Andreas','tactics').tip,/servidor/);
 assert.match(gamePlan('REMATCH','tactics').tip,/diagonal/);
 assert.throws(()=>gamePlan('','fps'));
});
test('JSON formatter retains number tokens, duplicate keys, spaces in strings and escapes',()=>{
 const raw=String.raw`{"key":"a  b","key":12345678901234567890,"data":[[],{},[1,2]],"odd":"a\"b\\c"}`;
 const formatted=prettyJson(raw);
 assert.match(formatted,/12345678901234567890/);
 assert.equal(formatted.match(/"key"/g).length,2);
 assert.deepEqual(JSON.parse(formatted),JSON.parse(raw));
 assert.throws(()=>prettyJson('{"a":1,'),/inválido/);
});
test('local organizer handles name collisions and rejects traversal, invalid types and oversized selections',async()=>{
 const files=['Anotação.txt','ANOTAÇÃO.txt','Foto.png'].map(name=>new File(['a'],name));
 assert.deepEqual(organize(files).map(x=>x.path),['Documentos/Anotação.txt','Documentos/ANOTAÇÃO (2).txt','Imagens/Foto.png']);
 for(const name of ['.env','../x.txt','..\\ok.png','a.cmd','CON.txt','a\u202E.txt','test:2.json'])assert.throws(()=>organize([new File([],name)]));
 assert.throws(()=>organize([{size:65*1024*1024}]));
 assert.throws(()=>organize(Array(121).fill(files[0])));
 const signal=AbortSignal.abort();
 await assert.rejects(organizedZip(files,signal),{name:'AbortError'});
});
test('native copy uses a unique folder and refuses existing destinations',async()=>{
 const data=[],folders=[];
 const file=new File(['one'],'one.md');
 let exists=false;
 const directory={
  async getDirectoryHandle(name){folders.push(name);return this;},
  async getFileHandle(name,options){
   if(!options&&!exists)throw new DOMException('new','NotFoundError');
   return {createWritable:async()=>({write:async f=>data.push(await f.text()),close:async()=>{}})};
  }
 };
 const signal=new AbortController().signal;
 const name=await copyLocally([file],directory,signal);
 assert.match(name,/^LIA-/);assert.deepEqual(folders,[name,'Documentos']);
 assert.deepEqual(data,['one']);
 exists=true;
 await assert.rejects(copyLocally([file],directory,signal),/já existe/);
 assert.equal(data.length,1);
 await assert.rejects(copyLocally([file],directory,AbortSignal.abort()),{name:'AbortError'});
});
function harness({active=false,request}={}){
 const events=[],bodies=[];
 let user='a',frame=1,stops=0;
 const share={active:()=>active,start:async()=>{active=true;return true;},stop:()=>{stops++;active=false;},freshFrame:async()=>frame};
 const session=guideSession({
  share,status:()=>({surface:'window',active}),notify:event=>events.push(event),
  thread:()=>user,level:()=> 'auto',
  request:async(url,options)=>{
   assert.equal(url,'/api/workspace/screen/ask');bodies.push(JSON.parse(options.body));
   if(request)return request(options);
   return {json:async()=>({screen_analyzed:true,response:'Passo '+bodies.length})};
  },
  sample:async n=>({shape:'32x32',jpeg:'jpeg'+n,signature:[n,n,n,255]})
 });
 return {session,events,bodies,stops:()=>stops,change:n=>{frame=n;},switchChat:()=>{user='b';}};
}
test('Vision only sends the preview after approval and does not close a pre-existing capture',async()=>{
 const {session,stops,bodies}=harness({active:true});
 await session.preview({goal:'testar'});
 assert.equal(bodies.length,0);
 await session.authorize(false);await session.authorize(true);
 assert.equal(bodies.length,1);assert.equal(bodies[0].frame,'jpeg1');assert.ok(bodies[0].monitor_region);
 assert.equal(session.busy(),false);assert.equal(stops(),0);
});
test('Vision discards preview after a thread change and always stops its own stream',async()=>{
 const {session,bodies,switchChat,stops}=harness();
 await session.preview({goal:'testar'});
 switchChat();await session.authorize(true);
 assert.equal(stops(),1);assert.equal(bodies.length,0);
});
test('Vision ignores a response arriving after cancellation and aborts the fetch',async()=>{
 let release,signal;
 const {session,bodies,events,stops}=harness({request:opts=>{
  signal=opts.signal;
  return new Promise(resolve=>{release=()=>resolve({json:async()=>({screen_analyzed:true,response:'late'})});});
 }});
 await session.preview({goal:'testar'});
 const pending=session.authorize(true);
 await session.authorize(true);
 session.stop();release();await pending;
 assert.equal(bodies.length,1);assert.equal(stops(),1);assert.ok(signal.aborted);
 assert.ok(!events.some(e=>e.answer==='late'));
});
test('guide suppresses identical frames, passes previous observation and stops at 3 images',async t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:10000});
 const {session,bodies,change,stops}=harness();
 await session.preview({goal:'testar'});
 await session.authorize(true);
 t.mock.timers.tick(15000);await flush();
 assert.equal(bodies.length,1);
 change(160);t.mock.timers.tick(5000);await flush();
 assert.equal(bodies.length,2);assert.equal(bodies[1].previous_observation,'Passo 1');
 change(20);t.mock.timers.tick(15000);await flush();
 assert.equal(bodies.length,3);assert.equal(stops(),1);assert.equal(session.busy(),false);
});
test('guide ends on quota error, never silently restarts or retries',async()=>{
 const {session,events,bodies,stops}=harness({request:async()=>{throw Error('Limite diário');}});
 await session.preview({goal:'testar'});await session.authorize(true);
 assert.equal(bodies.length,1);assert.equal(stops(),1);
 assert.match(events.at(-1).message,/Limite diário/);
});
