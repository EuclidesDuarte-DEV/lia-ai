import {readFileSync,writeFileSync} from 'node:fs';
import {ideas} from '../public/static/js/lia-cinema.mjs';
const page='public/assistente.html',portal='public/portal-assets/index.html',app='public/static/js/app.js';
const read=path=>readFileSync(path,'utf8');
function swap(source,hook,value){
 const replaced=source.replace(hook,()=>value);
 if(source===replaced)throw Error('Missing studio hook '+hook);
 return replaced;
}
const css='<link rel="stylesheet" href="/static/css/lia-cinema.css?v=61"></head>';
const svg=body=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>';
const film=svg('<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M6 4v16M18 4v16M2 9h4m-4 6h4m12-6h4m-4 6h4"/><path d="m10.5 9 4 3-4 3z" fill="currentColor" stroke="none"/>');
const arrow=svg('<path d="M5 19 19 5M5 5h14v14"/>');
const mark='<svg class="cin-mark" viewBox="0 0 74 65" fill="none" aria-hidden="true"><defs><linearGradient id="cinInk" x1="5" y1="3" x2="66" y2="57" gradientUnits="userSpaceOnUse"><stop stop-color="#83cbff"/><stop offset=".48" stop-color="#7351ef"/><stop offset="1" stop-color="#d895fa"/></linearGradient></defs><g stroke="url(#cinInk)" stroke-width="5" stroke-linecap="round"><path d="M4 42C15 42 21 7 34 7S42 45 55 45Q63 45 69 28"/><path d="M5 52C21 52 26 16 35 16S42 55 55 55Q64 55 69 44"/><path d="M16 58C26 53 30 29 35 29S40 57 50 62"/></g></svg>';
const group=(name,label,items,initial)=>'<fieldset data-control="'+name+'"><legend>'+label+'</legend><div>'+Object.entries(items).map(([value,text])=>'<label><input type="radio" name="'+name+'" value="'+value+'" '+(value===initial?'checked':'')+'><span>'+text+'</span></label>').join('')+'</div></fieldset>';
const thumbs=ideas.map(x=>'<button type="button" data-idea="'+x.id+'" aria-pressed="false"><i class="cin-still" data-poster="'+x.id+'"></i>'+x.short+'</button>').join('');
const dialog=[
 '<dialog id="liaCinema" aria-labelledby="cinTitle"><div class="cin-top"><h2 id="cinTitle">'+film+'Estúdio de vídeo</h2><button type="button" data-dismiss aria-label="Fechar estúdio" autofocus>'+svg('<path d="M5 5l14 14M5 19 19 5"/>')+'</button></div>',
 '<div class="cin-body"><section class="cin-gallery" aria-label="Ideias de cena">',
 '<div class="cin-still cin-cover" data-poster="floresta"><span>INSPIRAÇÃO</span><strong data-title>Na floresta</strong></div>',
 '<h3>Comece com uma ideia</h3><div class="cin-thumbs">'+thumbs+'</div>',
 '<p>Toque em uma imagem para usar o texto de exemplo. A cena gerada pode ser diferente da ilustração.</p></section>',
 '<form><div class="cin-label"><label for="cinScene">Descrição da cena</label><output for="cinScene">0 / 1200</output></div>',
 '<textarea id="cinScene" name="scene" rows="4" maxlength="1200" required placeholder="Descreva quem aparece, a ação e a luz da cena…"></textarea>',
 group('aspect','Formato',{landscape:'Horizontal',portrait:'Vertical',square:'Quadrado'},'landscape'),
 group('camera','Câmera',{auto:'Auto',fixed:'Fixa',follow:'Seguir',push:'Aproximar'},'auto'),
 '<small data-camera-note hidden>A descrição já define a câmera.</small>',
 group('duration','Duração',{2:'2 s',3:'3 s',4:'4 s',5:'5 s'},'4'),
 group('quality','Qualidade',{fast:'Rápida',quality:'Cinema',hd:'Detalhada'},'quality'),
 '<p class="cin-info">Ao gerar, você autoriza o envio do texto ao Hugging Face. O serviço gratuito tem fila e cota. Evite dados pessoais.</p>',
 '<p role="status"></p><button type="submit">'+film+' Gerar vídeo</button>',
 '</form></div></dialog>'
].join('');
let html=swap(read(page),'creative59','creative61-1');
html=swap(html,'</head>',css);
html=swap(html,'<nav class="lia-nav">','<nav class="lia-nav"><button type="button" data-open-cinema aria-haspopup="dialog">'+film+'<span>Estúdio de vídeo</span></button>');
html=swap(html,'<span class="sparkle">✧</span>',mark);
html=swap(html,/<button type="button" data-chat-example="Crie um vídeo curto[^<]+<\/button>/,
 '<a class="cin-invite" href="#estudio" data-open-cinema aria-haspopup="dialog"><i class="cin-still" data-poster="floresta"></i><span>'+film+' Estúdio de vídeo</span><small>Escolha a cena e dirija a câmera</small><b>'+arrow+'</b></a>');
html=swap(html,'</body>',dialog+'</body>');
writeFileSync(page,html);
const setup=[
 "import {setupCinema} from './lia-cinema.mjs?v=61';",
 "setupCinema(async(prompt,options)=>{",
 " const message='Crie um vídeo de '+options.duration+' s. '+prompt;",
 " makeSentMessage(message);",
 " const node=makeMessage('assistant','Preparando a cena…');",
 " try{",
 "  const response=await createRequestedVideo(prompt,node,null,false,options);",
 "  if(node.isConnected)state.history.push({role:'user',content:message},{role:'assistant',content:response});",
 " }catch(error){smartText(node,'Não consegui concluir o vídeo. '+error.message);}",
 "});"
].join('\n');
let js=swap(read(app),'lia-video-motion.mjs?v=45','lia-video-motion.mjs?v=60');
js=swap(js,'confirm_context_reference:contextConsent,allow_text_only:', 'confirm_context_reference:contextConsent,studio_text_only:overrides.studioTextOnly===true,allow_text_only:');
// Retain orientation and text-only consent even when the user explicitly retries.
js=swap(js,"{quality:value==='stable'","{...overrides,aspect,quality:value==='stable'");
js=swap(js,'{duration,quality,semanticRetry:true','{...overrides,aspect,duration,quality,semanticRetry:true');
js=swap(js,'duration,quality,hfToken,allowTextOnly:', '...overrides,aspect,duration,quality,hfToken,allowTextOnly:');
writeFileSync(app,js+'\n'+setup+'\n');
let home=swap(read(portal),'</head>',css);
home=swap(home,'<body>','<body class="cin-home">');
home=swap(home,/<span class="mark">.*?<\/span>/,mark);
home=swap(home,'<small>INTELIGÊNCIA APLICADA</small>','');
home=swap(home,/<main>[\s\S]*?<\/main>/,[
 '<main class="shell"><section class="cin-hero"><div class="cin-still" data-poster="floresta"></div>',
 '<div class="cin-hero-copy"><span class="cin-eyebrow">LIA AI &nbsp; / &nbsp; ESTÚDIO DE VÍDEO</span>',
 '<h1>Da ideia <br>à <em>cena.</em></h1>',
 '<p>Converse com a LIA, crie imagens e documentos ou dê movimento a uma história.</p>',
 '<div class="cin-actions"><a href="/conversar#estudio">'+film+' Criar vídeo</a><a href="/conversar">Abrir chat '+arrow+'</a></div></div></section>',
 '<section class="cin-collection"><div><h2>Ideias para começar</h2><p>Escolha uma ilustração para abrir a descrição no Estúdio.</p></div>',
 '<div class="cin-grid">'+[ideas[1],ideas[2],ideas[0]].map((x,i)=>'<a href="/conversar#estudio-'+x.id+'"><i class="cin-still" data-poster="'+x.id+'"></i><span><small>0'+(i+1)+'</small>'+x.title+arrow+'</span></a>').join('')+'</div></section>',
 '</main>'
].join(''));
writeFileSync(portal,home);
