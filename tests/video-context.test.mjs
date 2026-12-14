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

test('full multi-paragraph scene-first request is a video, not a standalone search',async()=>{
 const prompt='Pesquise na internet os Vingadores originais da Marvel e o Doutor Destino.\n\nUse as duas imagens que enviei anteriormente apenas como referências visuais para analisar a aparência, os uniformes, as armaduras, as capas, os acessórios e as características individuais dos personagens.\n\nNão edite diretamente essas imagens e não use os cartazes como cena final.\n\nPrimeiro, crie uma cena original e cinematográfica mostrando Homem de Ferro, Capitão América, Thor, Hulk, Viúva Negra e Gavião Arqueiro enfrentando o Doutor Destino.\n\nPreserve as características visuais de cada personagem:\n- Homem de Ferro com armadura vermelha e dourada\n- Capitão América com uniforme azul e escudo\n- Thor com capa vermelha e martelo\n- Hulk grande, musculoso e verde\n- Viúva Negra com traje preto tático\n- Gavião Arqueiro com arco e aparência de combate\n- Doutor Destino com armadura metálica, máscara e capa verde\n\nMonte uma composição coerente, com todos os personagens visíveis em uma mesma cena, sem texto, sem pôster, sem colagem e sem pessoas aleatórias.\n\nVerifique se a cena inicial está correta. Se estiver correta, anime essa cena em um vídeo cinematográfico realista de 8 segundos, com luta dinâmica, movimentos corporais naturais, poderes, impacto visual e ação real entre os personagens.\n\nAntes de entregar o vídeo, analise se os personagens, a cena e a ação correspondem ao pedido. Se estiver incompatível, corrija antes de finalizar.';
 assert.ok(prompt.length>400);
 assert.equal(referenceVideoRequest(prompt,false),true);
 const {route}=await import('../src/worker.mjs');
 assert.equal(route(prompt).action,'video');
 const {explicitResearchSubject}=await import('../src/image-references.mjs');
 assert.equal(explicitResearchSubject(prompt),'os Vingadores originais da Marvel e o Doutor Destino');
});
test('staged routing distinguishes image-only, negated or informational requests',()=>{
 assert.equal(referenceVideoRequest('Crie uma imagem. Depois anime essa cena em um vídeo.',false),true);
 assert.equal(referenceVideoRequest('Pesquise sobre arte. Crie uma imagem. Não anime essa cena em um vídeo.',false),false);
 assert.equal(referenceVideoRequest('Pesquise como animar essa cena em um vídeo.',false),false);
 assert.equal(referenceVideoRequest('Pesquise sobre arte. Explique como criar um vídeo.',false),false);
 assert.equal(referenceVideoRequest('Pesquise sobre arte. Crie uma imagem.',false),false);
});
