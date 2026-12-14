import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveVideoSubjects} from '../public/static/js/lia-video-project.mjs';
test('uses earlier plural identification, not the last singular image',()=>{
 const history=[{role:'user',content:'esses são os vingadores\n📎 images.jpg'},{role:'assistant',content:'Vingadores'},{role:'user',content:'esse é o doutor destino'}];
 assert.deepEqual(resolveVideoSubjects('agora faça um vídeo deles lutando contra o doutor destino',history),{prompt:'agora faça um vídeo dos vingadores lutando contra o doutor destino',resolved:true});
});
test('does not invent missing subjects or add unrelated history to explicit prompts',()=>{
 assert.equal(resolveVideoSubjects('faça um vídeo deles lutando',[]).resolved,false);
 assert.deepEqual(resolveVideoSubjects('faça um vídeo do Thor correndo',[{role:'user',content:'esses são os vingadores'}]),{prompt:'faça um vídeo do Thor correndo',resolved:true});
});
