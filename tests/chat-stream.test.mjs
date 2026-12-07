import test from 'node:test';import assert from 'node:assert/strict';import {chatBudget,streamChat} from '../src/chat-stream.mjs';
test('simple greeting has a smaller generation budget; attached content keeps full budget',()=>{assert.equal(chatBudget('Olá!'),120);assert.equal(chatBudget('Olá!', ['x']),1400);});
test('stream emits first token before the provider finishes and persists complete answer',async()=>{
 let upstream;const source=new ReadableStream({start(c){upstream=c;}});let saved;
 const res=streamChat({model:'mock',run:async()=>source,save:async t=>{saved=t;}});
 const reader=res.body.getReader();const decode=x=>JSON.parse(new TextDecoder().decode(x.value));
 assert.equal(decode(await reader.read()).type,'status');
 upstream.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Olá"}}]}\n\n'));
 assert.equal(decode(await reader.read()).type,'first_token');assert.equal(decode(await reader.read()).text,'Olá');assert.equal(saved,undefined);
 upstream.enqueue(new TextEncoder().encode('data: {"response":" mundo"}\n\ndata: [DONE]\n\n'));upstream.close();
 assert.equal(decode(await reader.read()).text,' mundo');assert.equal(decode(await reader.read()).response,'Olá mundo');assert.equal(saved,'Olá mundo');
});
test('provider errors do not masquerade as completed responses',async()=>{const r=streamChat({model:'mock',run:async()=>{throw Error('provider');},save:async()=>assert.fail()});const events=(await r.text()).trim().split('\n').map(JSON.parse);assert.equal(events.at(-1).type,'error');});
