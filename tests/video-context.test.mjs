import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveVideoSubjects,referenceVideoRequest} from '../public/static/js/lia-video-project.mjs';
test('uses earlier plural identification, not the last singular image',()=>{
 const history=[{role:'user',content:'esses são os vingadores\n📎 images.jpg'},{role:'assistant',content:'Vingadores'},{role:'user',content:'esse é o doutor destino'}];
 assert.deepEqual(resolveVideoSubjects('agora faça um vídeo deles lutando contra o doutor destino',history),{prompt:'agora faça um vídeo dos vingadores lutando contra o doutor destino',resolved:true});
});
test('does not invent missing subjects or add unrelated history to explicit prompts',()=>{
 assert.equal(resolveVideoSubjects('faça um vídeo deles lutando',[]).resolved,false);
 assert.deepEqual(resolveVideoSubjects('faça um vídeo do Thor correndo',[{role:'user',content:'esses são os vingadores'}]),{prompt:'faça um vídeo do Thor correndo',resolved:true});
});

test('research followed by video creation routes to video and retains explicit subjects',()=>{
 const prompt='Pesquise os Vingadores originais da Marvel e o Doutor Destino. Crie um vídeo cinematográfico realista deles lutando entre si, preservando as características dos personagens, seus uniformes, armaduras e poderes. Mostre movimentos naturais e uma batalha dinâmica, sem substituir a ação por movimentos de câmera.';
 assert.equal(referenceVideoRequest(prompt,false),true);
 assert.deepEqual(resolveVideoSubjects(prompt,[]),{prompt,resolved:true});
 assert.deepEqual(resolveVideoSubjects(prompt,[{role:'user',content:'esses são os jogadores'}]),{prompt,resolved:true});
 assert.equal(referenceVideoRequest('Pesquise sobre a Marvel e depois gere um vídeo de batalha',false),true);
 assert.equal(referenceVideoRequest('Pesquise sobre como criar um vídeo',false),false);
 assert.equal(referenceVideoRequest('Pesquise sobre os Vingadores',false),false);
 assert.equal(referenceVideoRequest('Pesquise sobre os Vingadores. Não crie um vídeo.',false),false);
});
test('search strips generation clause before calling public providers',async()=>{
 const {researchSubject}=await import('../src/image-references.mjs');
 assert.equal(researchSubject('Pesquise os Vingadores e o Doutor Destino. Crie um vídeo deles lutando.'),'os Vingadores e o Doutor Destino');
});
