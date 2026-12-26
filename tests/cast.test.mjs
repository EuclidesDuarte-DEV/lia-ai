import test from 'node:test';
import assert from 'node:assert/strict';
import {castSize,readCast,castDecision} from '../public/static/js/lia-cast.mjs';
import {planTools} from '../src/orchestrator.mjs';
const names=t=>readCast(t).cast.map(a=>a.name);
test('V62 resolves ordered aliases across sports, games and music, without duplicate people',()=>{
 assert.ok(castSize>=250);
 for(const [q,a] of [
  ['me fas um vd d cr7 e do messi e ney jogando',['Cristiano Ronaldo','Lionel Messi','Neymar Jr.']],
  ['faz o vd do neimar e neymar jr com o cj do gta',['Neymar Jr.','Carl Johnson']],
  ['vídeo do Homem Aranha e do Sonic com Mario',['Homem-Aranha','Sonic','Mario']],
  ['vídeo da Anitta com Taylor Swift e Billie Eilish',['Anitta','Taylor Swift','Billie Eilish']],
  ['Kratos contra Sub Zero e o Scorpion',['Kratos','Sub-Zero','Scorpion']],
  ['faz um vídeo do picachu com o goku',['Pikachu','Goku']],
  ['clipe do Link do Zelda e Steve do Minecraft',['Link de Zelda','Steve de Minecraft']],
  ['Alok do Free Fire e o DJ Alok',['Alok de Free Fire','Alok']],
  ['vídeo do personagem Ildor do jogo Farol com a atriz Paula Costa',['Ildor','Paula Costa']],
  ['Neymar Jr., Messi, Messi e CR7',['Neymar Jr.','Lionel Messi','Cristiano Ronaldo']]
 ])assert.deepEqual(names(q),a,q);
});
test('V62 avoids duplicates, clarifies ambiguous names, and never assumes an unknown role',()=>{
 for(const q of ['faz um vd do ronaldo','quem é MJ?','um vídeo do Roberto Carlos','vídeo do mario','vídeo do ghost']){
  const d=castDecision(q);assert.equal(d.action,'clarify',q);assert.ok(d.options.length);
  for(const option of d.options)assert.ok(['cast','cast-info'].includes(castDecision(option.draft)?.action),option.draft);
 }
 assert.equal(castDecision('faz um vídeo dos personagens de jogos').action,'clarify');
 assert.equal(castDecision('faz um vídeo do personagem do Fortnite').action,'clarify');
 assert.match(castDecision('vídeo de Kratos, Goku, Naruto e Pikachu').question,/três/);
 assert.equal(castDecision('quem é o personagem Xaldor?'),null);
 assert.equal(castDecision('vídeo do CJ sem foto').action,'clarify');
 assert.equal(castDecision('vídeo da Anitta e do CR7 dançando na praia').original,'Crie um vídeo de dois personagens originais dançando na praia');
});
test('V62 the cast panel never opens for a script, a caption, a negation, or lettering',()=>{
 for(const q of ['nao quero video do cr7','crie uma foto do Neymar','faz uma legenda para o vídeo do Kratos','me explique como fazer um vídeo do Messi','faz um roteiro de vídeo sobre Messi','vídeo de um cachorro correndo','um vídeo de uma placa escrito “Neymar”','faz um vídeo de uma mão escrevendo "Messi"','vídeo de uma pessoa com pele clara','um vídeo de um personagem original andando na praia','vídeo de um carro no estilo de Sonic','faz um vídeo de um jogador driblando um zagueiro','manda um link do vídeo do Messi','quem é o melhor jogador do mundo?','crie uma apresentação de slides sobre Neymar'])assert.notEqual(castDecision(q)?.action,'cast',q);
 assert.deepEqual(names('vídeo de Mario e Sonic sem o Neymar'),['Mario','Sonic']);
});
test('V62 incoming chat carries roles in order, protects consent and answers direct identification questions',async()=>{
 const e={DB:{prepare:()=>{throw Error('no retrieval needed');}}};
 for(const q of ['me fas um vd do cr7 e messi jogando','vídeo de CJ e Sonic correndo','coloca o cr7 e o messi em um vídeo','vídeo da Taylor Swift e Anitta']){
  const result=await planTools(e,{message:q,has_image:true,extra_photos:1},null,()=>false);
  assert.equal(result.action,'cast',q);assert.equal(result.cast.length,2);assert.equal(result.confirm_external,undefined);
 }
 const answer=await planTools(e,{message:'quem é o CJ do gta?'},null,()=>false);
 assert.equal(answer.action,'cast-info');assert.match(answer.answer,/Carl Johnson.*GTA San Andreas/);
 assert.equal(castDecision('faz o Messi e o CJ jogando').action,'clarify');
});

test('V62 the very next reply can refer to the two named subjects without carrying consent',async()=>{
 const {continueCast}=await import('../public/static/js/lia-cast.mjs');
 const info=castDecision('quem são o CJ e o CR7?');
 const reply=continueCast(info.cast,'me faz um vd dos dois jogando bola');
 assert.deepEqual(reply.cast,info.cast);
 assert.equal(reply.confirm_sources,undefined);
 assert.equal(continueCast(info.cast,'faz os dois jogando bola').action,'clarify');
 for(const q of ['faz um vídeo do Neymar','não faça vídeo deles','faz um vídeo de um lobo','onde eu vejo o vídeo deles?','me explica como fazer um vídeo deles','faz os dois em PDF','faz um vídeo dela cantando'])assert.equal(continueCast(info.cast,q),null,q);
});
