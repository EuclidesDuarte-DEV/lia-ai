import test from 'node:test';
import assert from 'node:assert/strict';
import {visualEntries,selectCreativeReferences,publicSearchTerms,reviewCreative,reviewVerdict,automaticCreativeResearch,describeCreativeReferences} from '../src/creative-intelligence.mjs';
const a='a'.repeat(32),b='b'.repeat(32),c='c'.repeat(32);
test('selects both requested visual subjects without carrying unrelated reference',()=>{
 const entries=visualEntries(JSON.stringify([{id:a,label:'esses são os vingadores'},{id:b,label:'esse é o doutor destino'},{id:c,label:'minha casa'}]));
 assert.deepEqual(selectCreativeReferences('vídeo dos Vingadores lutando contra o Doutor Destino',entries).map(x=>x.id),[a,b]);
 assert.deepEqual(selectCreativeReferences('Vingadores sem usar a foto',entries),[]);
});
test('public research only uses exact request terms and respects private/opt-out requests',()=>{
 assert.deepEqual(publicSearchTerms('Vingadores contra Doutor Destino',['Vingadores','Doutor Destino','Batman']),['Vingadores','Doutor Destino']);
 assert.deepEqual(publicSearchTerms('minha foto com Vingadores',['Vingadores']),[]);
 assert.deepEqual(publicSearchTerms('Vingadores sem pesquisa',['Vingadores']),[]);
});
test('ambiguous and malformed review results cannot become verified success',async()=>{
 assert.equal(reviewVerdict(null).verdict,'unknown');
 assert.equal(reviewVerdict({verdict:'ok',reason:'yes'}).verdict,'unknown');
 const frames=['data:image/jpeg;base64,YQ==','data:image/jpeg;base64,Yg=='];
 const ai={run:async()=>({response:JSON.stringify({verdict:'mismatch',reason:'Um homem sozinho, personagens ausentes.'})})};
 assert.equal((await reviewCreative(ai,'Vingadores contra Doutor Destino',frames,'video')).verdict,'mismatch');
 assert.equal((await reviewCreative(ai,'pedido',['invalid'],'image')).verdict,'unknown');
});
test('multiple images are inspected in one scoped request',async()=>{
 const ai={run:async(_,args)=>{assert.equal(args.messages[1].content.filter(x=>x.type==='image_url').length,2);return {response:'{"scene":"Distinct characters in a cinematic scene."}'};}};
 assert.equal(await describeCreativeReferences(ai,'cena',[{label:'A',photo:'data:image/jpeg;base64,YQ=='},{label:'B',photo:'data:image/jpeg;base64,Yg=='}]),'Distinct characters in a cinematic scene.');
});
test('research respects authorization before fetching',async()=>{
 const e={AI:{run:async()=>({response:'{"subjects":["Vingadores"]}'})}};
 let calls=0;
 const result=await automaticCreativeResearch(e,'Crie Vingadores',async()=>{calls++;throw Error('unexpected');},{authorize:async()=>false});
 assert.equal(result.status,'disabled');assert.equal(calls,0);
});

test('scene composition sends both actual reference images to FLUX, not just their labels',async()=>{
 const {composeOpeningFrame}=await import('../src/media-quality.mjs');
 const inputs=[{bytes:new Uint8Array([1,2,3]),mime:'image/png',label:'Vingadores'},{bytes:new Uint8Array([4,5,6]),mime:'image/jpeg',label:'Doutor Destino'}];
 const ai={run:async(_,args)=>{
  const form=await new Response(args.multipart.body,{headers:{'content-type':args.multipart.contentType}}).formData();
  assert.match(form.get('prompt'),/Image 0 is a visual reference for Vingadores/);
  assert.match(form.get('prompt'),/Image 1 is a visual reference for Doutor Destino/);
  assert.deepEqual([...new Uint8Array(await form.get('input_image_0').arrayBuffer())],[1,2,3]);
  assert.deepEqual([...new Uint8Array(await form.get('input_image_1').arrayBuffer())],[4,5,6]);
  assert.equal(form.has('input_image_2'),false);
  return {image:'YWJj'};
 }};
 assert.equal(await composeOpeningFrame(ai,'Vingadores contra Doutor Destino',inputs,'landscape','',undefined,'text-image'),'YWJj');
});

test('original still brief preserves subjects, visual constraints and bounded context',async()=>{
 const {originalScenePrompt}=await import('../src/media-quality.mjs');
 const request='Crie uma cena com Homem de Ferro e Doutor Destino, em cores, sem sangue.\n\nPreserve as armaduras e a capa verde.\n\nAntes de entregar o vídeo, analise se está correto.';
 const brief=originalScenePrompt(request,'Red armor and green cloak.');
 assert.match(brief,/Homem de Ferro e Doutor Destino/);
 assert.match(brief,/sem sangue/);assert.match(brief,/capa verde/);
 assert.match(brief,/Red armor and green cloak/);
 assert.doesNotMatch(brief,/Antes de entregar/);
 assert.ok(originalScenePrompt('X'.repeat(1500),'Y'.repeat(1500)).length<=2048);
});
