import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const required = [
 'public/static/js/lia-gestures.mjs','public/static/css/lia-gestures.css','public/static/LIA-Gestos-Windows.zip',
 'public/static/js/lia-screen.mjs','public/static/js/lia-screen-intent.mjs',
 'public/static/js/lia-voice-guide.mjs','public/static/js/lia-character.mjs','public/static/js/lia-companion.mjs','public/static/css/lia-companion.css',
 'public/static/js/lia-modes.mjs','public/static/js/lia-guidance.mjs','public/static/js/lia-guide-session.mjs',
 'public/static/js/lia-local-ui.mjs','public/static/js/lia-local.mjs','public/static/css/lia-modes.css',
 'public/assistente.html','public/neural.html','public/portal-assets/index.html',
 'public/static/js/lia-cast.mjs','public/static/js/lia-natural-media.mjs','public/static/js/lia-cinema.mjs','public/static/css/lia-cinema.css','public/static/img/lia-cinema.webp',
 'public/portal-assets/contato.html','public/portal-assets/projetos.html','public/portal-assets/servicos.html',
 'public/portal-assets/app.js','public/portal-assets/styles.css','public/portal-assets/lia-access.css','public/portal-assets/lia-access.js',
 'public/static/GUIA_VIDEO_LOCAL.html','public/static/css/app.css','public/static/css/chat-responsivo.css','public/static/css/lia-v19.css',
 'public/static/js/app.js','public/static/js/mouth-sync.mjs','public/static/js/voice-sync.mjs','public/static/js/neural-panel.mjs',
 'src/worker.mjs','src/neural.mjs','src/documents.mjs','migrations/0001_v2.sql','migrations/0002_reviewed_seed.sql'
];
const hashes = {
 'public/static/videos/lia-pensando-mudo.mp4':'75c21a97efdd8a9d251d33b1f10f28e4cb5b53d61272464707d3fc583aa44b00',
 'public/static/videos/lia-pensando-v2.mp4':'24f5b9bbc2fb6354bfdca718663563d1f85c84d02c4092bda96d6d86e9c0600c',
 'public/static/videos/lia-parada.mp4':'af0010695ad041e5c3a1fa64c78c6ef58dfc854778257cef80fd2546a699524b',
 'public/static/videos/lia-falando.mp4':'54be98d8d7ff8e4a24fe727b8fce2da342a75bb19a5ebff903508c5f710f2b76',

 'public/static/videos/lia-conversando-a.mp4':'7be15b8d09ca2bb471f1f0e2d73173ea7e890ed61cf72ac7da5718afd3ea97ae',
 'public/static/videos/lia-conversando-b.mp4':'6a193cdb76d927544cb3663b804b0fff65cce9572ee76fb8e51807f06a9f296c',
 'public/static/videos/lia-conversando-c.mp4':'cc0df91c0408cd3668ba6d608f5411786357ccd95dda0a75d65ae9f92d386bb0',
 'public/static/videos/lia-lovable-referencia.mp4':'e18122af1b8d8901b4f7e84446ac032b1e22bffdde768f0935fde7e1f1ba0a5b',
 'public/static/videos/lia-ouvindo-b.mp4':'a8604d92dd52c3ff1095b9c592e1975c4f78c70ea531afff1c77ee820fdf9a24',
 'public/static/videos/lia-ouvindo-c.mp4':'e42253f26383db687ff5cb1672f814c2a1cdf6ef8abe99094eafa4857a9a73c7',
 'public/static/videos/lia-ouvindo.mp4':'4087a3881aacc073f472abe34ae07c99122ac9ac28a83d862d61fe33fb68d24d',
 'public/static/img/avatar-lia-v110.webp':'0d3cd1e1751c7bbc8af7e258bccae668cd0d44e4f364aab92a6c608956199b3d',
 'public/static/img/lia-lovable-poster.jpg':'cccd8bf09ffcdf685c839d7d1d0d4b6c7e120ab59aec3434dc1d6e6d860d4b17'
};
const root = new URL('../',import.meta.url);
const failures=[];
for(const path of [...required,...Object.keys(hashes)]){
 try {
  const f=fileURLToPath(new URL(path,root));
  const s=statSync(f);
  if(!s.isFile()||s.size===0) throw new Error('arquivo vazio ou inválido');
  if(hashes[path] && createHash('sha256').update(readFileSync(f)).digest('hex')!==hashes[path]) throw new Error('SHA-256 divergente do avatar original');
 } catch(e){failures.push(path+': '+(e.code==='ENOENT'?'ausente':e.message));}
}
if(failures.length){console.error('Publicação bloqueada: pacote incompleto ou alterado.\n'+failures.join('\n'));process.exitCode=1;}
else console.log('Integridade OK: '+(required.length+Object.keys(hashes).length)+' arquivos; 9 mídias originais e 4 clipes de estado verificados.');
