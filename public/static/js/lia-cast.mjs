// Shared by the Worker, composer and studio. Resolve text only, never faces.
// Rows contain a display name, a broad context, and optional alternate spellings.
import {foldVisual,normalizeVisualRequest} from './lia-natural-media.mjs';
const key=text=>foldVisual(text).replace(/[^a-z0-9]+/g,' ').trim();
const catalog=[];
function add(context,rows){
 for(const group of rows.split(';')){
  const [name,...variants]=group.trim().split('|');
  if(!name)continue;
  catalog.push({name,context,aliases:[...new Set([name,...variants].map(key))]});
 }
}
add('Futebol','Cristiano Ronaldo|cr7|cr 7|cristiano ronaldu|cristano ronaldo|cristiano ronado|crisitiano ronaldo;Lionel Messi|messi|leo messi|mesi|lionel mesi|leonel messi;Neymar Jr.|neymar|neymar junior|neimar|ney mar|neymar jr|neymarjr|neymar júnior|neyma;Ronaldinho Gaúcho|ronaldinho|r10;Ronaldo Fenômeno|ronaldo nazario|r9|fenomeno ronaldo;Pelé;Kylian Mbappé|mbappe|mbape;Vinícius Júnior|vinicius jr|vini jr|vinijr|vini junior;Erling Haaland|haaland;Jude Bellingham|bellingham;Diego Maradona|maradona;Zinédine Zidane|zidane;David Beckham|beckham;Marta Vieira da Silva|marta da selecao;Mohamed Salah|salah;Roberto Carlos do futebol|lateral roberto carlos');
add('Basquete','Michael Jordan|mj23;LeBron James|lebron;Kobe Bryant|kobe;Stephen Curry|steph curry');
add('Esporte','Ayrton Senna|senna;Lewis Hamilton;Max Verstappen|verstappen;Usain Bolt;Mike Tyson;Anderson Silva;Muhammad Ali;Simone Biles;Serena Williams');
add('Música','Michael Jackson|michael jakson|maicon jackson|michael jacksom;Taylor Swift|taylor swif;Beyoncé;Rihanna;Lady Gaga;Bruno Mars;Justin Bieber;Ariana Grande;Billie Eilish;Selena Gomez;Shakira;Eminem;Elvis Presley|elvis;Freddie Mercury;The Weeknd;Snoop Dogg;Ed Sheeran;Travis Scott;Kendrick Lamar;Dua Lipa;Anitta;Ludmilla;Ivete Sangalo;Marília Mendonça;Gusttavo Lima|gustavo lima;Luan Santana;Pabllo Vittar;MC Kevin;MC Ryan SP;MC Cabelinho;Alok;Seu Jorge;Raul Seixas;Roberto Carlos cantor|cantor roberto carlos');
add('Cinema e TV','Dwayne Johnson|the rock|dwayne the rock johnson;Keanu Reeves|keanu reaves;Will Smith;Tom Cruise;Tom Holland;Robert Downey Jr.|robert downey junior|robert downey;Johnny Depp;Jackie Chan;Adam Sandler;Jim Carrey;Leonardo DiCaprio|leonardo di caprio;Zendaya;Margot Robbie;Angelina Jolie;Scarlett Johansson;Pedro Pascal;Vin Diesel;Jason Statham;Arnold Schwarzenegger;Silvio Santos;Chaves|el chavo;Chapolin Colorado|chapolin');
add('Internet','MrBeast|mr beast;IShowSpeed|i show speed;Felipe Neto;Whindersson Nunes|whindersson;Casimiro Miguel|cazé tv;Nobru;Cerol');
add('Figura pública','Elon Musk;Bill Gates;Steve Jobs;Barack Obama|obama;Donald Trump|trump;Joe Biden;Luiz Inácio Lula da Silva|presidente lula;Jair Bolsonaro|bolsonaro;Albert Einstein|einstein;Nikola Tesla;Elizabeth II|rainha elizabeth|rainha elizabeth ii;Papa Francisco;Martin Luther King Jr.|martin luther king');
add('God of War','Kratos|krattos|cratos|kra tos|kratus;Atreus|atreu;Freya de God of War|freya do god of war');
add('Sonic','Sonic|sonic the hedgehog|sonick|sonik;Shadow the Hedgehog|shadow do sonic;Tails|miles tails prower;Knuckles;Dr. Eggman|eggman|dr robotnik');
add('Super Mario','Mario|super mario|mario bros|super mario bros;Luigi;Princesa Peach|princess peach;Bowser;Yoshi;Wario;Waluigi');
add('Nintendo','Donkey Kong;Kirby;Samus Aran|samus');
add('The Legend of Zelda','Princesa Zelda|zelda;Link de Zelda|link do zelda|link de the legend of zelda;Ganondorf');
add('Pokémon','Pikachu|picachu|pikaxu;Charizard;Ash Ketchum;Mewtwo;Squirtle;Bulbasaur;Charmander;Eevee;Lucario;Gengar');
add('GTA San Andreas','Carl Johnson|cj|c j do gta|carl johnson do gta;Big Smoke;Ryder do GTA|ryder do gta san andreas;Sweet do GTA');
add('GTA V','Trevor Philips|trevor phillips|trevor do gta;Franklin Clinton|franklin do gta;Michael De Santa|michael do gta');
add('GTA IV','Niko Bellic|nico bellic');
add('Red Dead Redemption','Arthur Morgan;John Marston;Dutch van der Linde');
add('Minecraft','Steve de Minecraft|steve do minecraft|steve do mine;Alex de Minecraft|alex do minecraft;Creeper;Enderman;Ender Dragon');
add('Fortnite','Jonesy|agente jones;Peely;Midas do Fortnite');
add('Free Fire','Alok de Free Fire|alok do free fire|alok do ff;Chrono de Free Fire|chrono do ff|chrono do free fire;Kelly de Free Fire|kelly do ff|kelly do free fire;Hayato de Free Fire|hayato do ff|hayato do free fire');
add('Mortal Kombat','Scorpion|escorpion;Sub-Zero|subzero|sub zero;Liu Kang;Raiden de Mortal Kombat|raiden do mortal kombat;Kitana;Mileena;Johnny Cage;Kung Lao;Shao Kahn');
add('Street Fighter','Ryu;Chun-Li|chunli;Ken Masters|ken do street fighter;Akuma;Blanka;Guile;Cammy');
add('League of Legends','Ahri;Yasuo;Jinx;Yone;Lux do LoL;Lee Sin;Teemo;Ezreal;Katarina do LoL;Vi de Arcane;Ekko');
add('Valorant','Jett;Reyna;Raze;Omen do Valorant;Phoenix do Valorant;Sage do Valorant');
add('Tomb Raider','Lara Croft|lara croft do tomb raider');
add('The Last of Us','Joel Miller|joel do the last of us;Ellie Williams|ellie do the last of us');
add('The Witcher','Geralt de Rívia|geralt|geralt of rivia;Ciri;Yennefer');
add('Resident Evil','Leon S. Kennedy|leon kennedy|leon do resident evil;Jill Valentine;Ada Wong;Chris Redfield;Claire Redfield;Albert Wesker|wesker');
add('Assassin’s Creed','Ezio Auditore|ezio;Altaïr Ibn-LaʼAhad|altair do assassins creed');
add('Call of Duty','Simon Riley|ghost do cod|ghost do call of duty;Capitão Price|captain price;Soap MacTavish');
add('Halo','Master Chief');
add('Metal Gear','Solid Snake;Big Boss');
add('Final Fantasy','Cloud Strife;Sephiroth;Tifa Lockhart');
add('Devil May Cry','Dante de Devil May Cry|dante do dmc;Vergil');
add('Roblox','Noob do Roblox;Bacon do Roblox');
add('Five Nights at Freddy’s','Freddy Fazbear;Bonnie do FNAF;Foxy do FNAF');
add('Marvel','Homem-Aranha|spider man|spiderman|homemaranha|peter parker;Miles Morales;Homem de Ferro|iron man|ironman|tony stark;Capitão América|captain america;Hulk;Wolverine;Deadpool;Doutor Estranho|doctor strange;Pantera Negra|black panther;Doutor Destino|dr doom|doctor doom;Thanos;Venom;Thor da Marvel;Vingadores|avengers');
add('DC','Batman|bruce wayne;Superman|super homem|clark kent;Mulher-Maravilha|wonder woman;Coringa|joker;Arlequina|harley quinn;Flash da DC|barry allen;Aquaman');
add('Dragon Ball','Goku|goku ssj|son goku|kakaroto|gokun;Vegeta;Gohan;Piccolo;Freeza|frieza;Majin Boo;Trunks');
add('Naruto','Naruto Uzumaki|naruto;Sasuke Uchiha|sasuke;Kakashi Hatake|kakashi;Itachi Uchiha|itachi;Madara Uchiha|madara');
add('One Piece','Monkey D. Luffy|luffy;Roronoa Zoro|zoro;Sanji');
add('Star Wars','Darth Vader;Mestre Yoda|yoda;Luke Skywalker');
add('Automobilismo','Rubens Barrichello|rubinho|barrichello;Michael Schumacher|schumacher');
add('Animação','Scooby-Doo|scooby doo;Bob Esponja|spongebob;Shrek;Mickey Mouse|mickey;Pato Donald;Pernalonga|bugs bunny;Pica-Pau do desenho;Garfield;Ben 10|ben dez;Homer Simpson;Bart Simpson');
add('GTA Vice City','Tommy Vercetti');
add('GTA VI','Lucia de GTA VI|lucia do gta 6;Jason de GTA VI|jason do gta 6');
add('Uncharted','Nathan Drake');
add('Red Dead Redemption','Sadie Adler');
add('Genshin Impact','Raiden Shogun;Paimon;Zhongli;Hu Tao');
add('Overwatch','Tracer;D.Va|dva do overwatch;Genji;Mercy do Overwatch');
add('Brawl Stars','Shelly do Brawl Stars;Colt do Brawl Stars;Spike do Brawl Stars');
add('The King of Fighters','Iori Yagami;Kyo Kusanagi;Terry Bogard;Mai Shiranui');
add('Tekken','Jin Kazama;Kazuya Mishima;Heihachi Mishima');
add('Doom','Doom Slayer|doomguy');
add('Metal Gear','Raiden de Metal Gear');
add('Dragon Ball','Broly;Bills de Dragon Ball;Goten');
add('Anime','Saitama;Gojo Satoru|satoru gojo|gojo;Sukuna;Eren Yeager;Tanjiro Kamado|tanjiro;Nezuko Kamado|nezuko;Ichigo Kurosaki;Monkey D Dragon');
export const castSize=catalog.length;
const ambiguous=[
 ['ronaldo',['Cristiano Ronaldo','Ronaldo Fenômeno']],['roberto carlos',['Roberto Carlos cantor','Roberto Carlos do futebol']],
 ['mj',['Michael Jackson','Michael Jordan']],['jordan',['Michael Jordan']],['michael',['Michael Jackson','Michael Jordan','Michael De Santa']],
 ['mario',['Mario']],['steve',['Steve de Minecraft']],['alex',['Alex de Minecraft']],['link',['Link de Zelda']],['ghost',['Simon Riley']],
 ['franklin',['Franklin Clinton']],['trevor',['Trevor Philips']],['shadow',['Shadow the Hedgehog']],['thor',['Thor da Marvel']],
 ['lula',['Luiz Inácio Lula da Silva']],['flash',['Flash da DC']],['leon',['Leon S. Kennedy']],['ney',['Neymar Jr.']]
];
const literal=/"[^"]*"|“[^”]*”|'[^'\n]+'|https?:\/\/\S+|(?:@|#)[\w.]+/g;
const blank=s=>' '.repeat(s.length);
const words=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,' ');
const aliases=catalog.flatMap(actor=>actor.aliases.map(alias=>({alias,actor}))).sort((a,b)=>b.alias.length-a.alias.length);
const video=/\b(?:videos?|clipes?|reels?|animacao|filmagem|filme|mp4|animar|anime a|anime o|movimente|dar vida|se mexer)\b/;
const info=/^(?:lia |me diga |me diz |voce sabe |sabe |me fala |fala |voce |diga |explica |me explica |vc |quem voce acha que )*(?:quem (?:e|eh|sao|foi|era)|conhece|conhecer|qual (?:jogo|game)|de (?:onde|qual jogo|que jogo|qual game) (?:e|eh|sao|veio)|qual o nome (?:do|da)|quem seria)\b/;
const textOnly=/\b(?:link do video|link de video|roteiro|legenda|prompt|explica|explique|instrucoes|tutorial|ideias|assistir|onde vejo|baixar|procure videos|pesquise videos|video aula|nao (?:crie|faz|faca|gere|quero|anime)|como (?:criar|fazer|faco|animar)|nao e para|capa para|thumbnail|escreva|resuma)\b/;
const generic=/^(?:de|da|do|dos|das|a|o|uma?|eu|ele|ela|meu|minha|meus|minhas|esse|essa|isso|este|esta|outra?|mesmo|cenario|mar|oceano|sol|por|parque|campo|cidade|ceu|praia|rio|lago|noite|dia|amanhecer|futebol|foto|personagem|jogo|game|video|cachorr\w*|gat\w*|carro|pessoa|mulher|rapaz|homem|menino|menina|jogador|jogadora|goleiro|heroi|vila[o]|zagueiro|robo|atacante|herois|jovem|cavalo|passaro|animal|brasil|mundo|terra|camera|luz|nel[ae]|del[ae]|tempo|origina\w*|texto|realista|anime|tela|ia|pra|para|crianc\w*|adulto|anterior|rosto|esquerda|direita|frente|lado|camera|corpo|segundos|imagem|chuva|vento|barco|espaco|agua|musica|floresta|atleta|bola|super|foto|pessoas|mulheres|homens|dois|duas|tres|junto\w*|primeiro|segundo|qualidade|cri[ae]|faca|faz|gere|gerar|sobre|com|filme|batalha|estilo|em|um|uma|voce|gente|algo|salto|pokemon)$/;
function ignored(text,index,match){
 const before=text.slice(0,index).trimEnd();
 if(/\b(?:sem|exclua|exceto|menos|nao inclua|nao quero|retire|remova|sem o|sem a|em vez de|no lugar de|nao use|nao mostre|evite|sem mostrar|sem incluir|sem usar|sem a presenca de|sem usar o|sem que apareca|sem imagens de|sem imagens do|sem imagens da|no estilo de|no estilo do|inspirado no estilo de|inspirado na estetica de|escrito|placa com|com a frase|nome escrito|camisa do)\s*$/.test(before))return true;
 if(match==='pele'&&(/\b(?:cor de|tom de|textura de|a|minha|da|sua|na|com|de|uma|tipo de)\s*$/.test(before)&&!/\b(?:futebol|jogador|rei pele)\b/.test(text)))return true;
 if(match==='sonic'&&/\b(?:carro|chevrolet)\s*$/.test(before))return true;
 if(match==='link'&&/\b(?:manda|mande|envia|envie|acesse|clique|por|um|no|o link do|com|pelo|pelo o)\s*$/.test(before))return true;
 if(match==='flash'&&/\b(?:luz|camera|com|de|sem|um)\s*$/.test(before))return true;
 return false;
}
const knownContext={ney:/\b(?:messi|cr7|futebol|driblando|jogador)\b/,mario:/\b(?:luigi|sonic|bowser|super mario|yoshi|kratos|mario bros|nintendo|cogumelo|peach|kart|pixel art|personagem)\b/,steve:/\bminecraft\b/,alex:/\bminecraft\b/,link:/\bzelda\b/,shadow:/\bsonic\b/,michael:/\bgta\b/,trevor:/\bgta\b/,franklin:/\bgta\b/,ghost:/\b(?:cod|call of duty)\b/,leon:/\bresident evil\b/,lula:/\b(?:presidente|politico)\b/,thor:/\bmarvel\b/,flash:/\bdc\b/};
function find(text,alias,claim){
 let start=0,index;
 while((index=text.indexOf(alias,start))!==-1){
  start=index+alias.length;
  if((!index||text[index-1]===' ')&&(!text[start]||text[start]===' '))claim(index,start);
 }
}
export function readCast(input){
 const request=normalizeVisualRequest(input);
 const masked=request.replace(literal,(s,i)=>/^(?:https?:|#|@)/.test(s)||/\b(?:escrit[oa]|escrevendo|escreve|texto|frase|letras|placa|nome|titulo|dizeres)\s*[:=]?\s*$/i.test(key(request.slice(0,i)))?blank(s):s);
 const text=words(masked),taken=new Uint8Array(text.length);
 const hits=[],questions=[];
 const claim=(start,end,actor,amb=false)=>{
  if(taken.slice(start,end).some(Boolean))return;
  taken.fill(1,start,end);
  const term=text.slice(start,end);
  if(ignored(text,start,term))return;
  const options=amb?actor:ambiguous.find(([name])=>name===term)?.[1];
  if(options&&!knownContext[term]?.test(text)){
   if(!questions.some(q=>q.term===term))questions.push({term,options,start,end});
   return;
  }
  const person=options?catalog.find(row=>row.name===(term==='michael'?'Michael De Santa':options[0])):actor;
  if(person)hits.push({start,end,name:person.name,context:person.context});
 };
 for(const {actor,alias} of aliases)find(text,alias,(start,end)=>claim(start,end,actor));
 for(const [alias,options] of ambiguous)find(text,alias,(start,end)=>claim(start,end,options,true));
 // Unlisted names can be assigned explicitly. A context is a label, never proof of identity.
 for(const match of masked.matchAll(/\b(?:personagem|celebridade|artista|cantor[a]?|ator|atriz|streamer|influenciador[a]?|jogador|youtuber|famos[oa])\s+(?=([\p{L}\d][\p{L}\d-]*(?: [A-ZÁÉÍÓÚ][\p{L}\d-]*){0,3}))/giu)){
  const raw=match[1].split(/\s+(?:(?:e|do|de|da|no|para|com|contra|versus|em|na|ao|vs|que|num|numa|se|mais|realista|uniformizado|brasileiro|famoso|depois|junto|original|ficticio|novo|desconhecido|usando|\w+ndo)\b)/iu)[0];
  const start=match.index+match[0].length,end=start+raw.length;
  if(!raw||generic.test(key(raw))||/\b(?:original|inventad[oa]|fictici[oa]|desconhecid[oa]|propri[oa]|novo|nova|anonim[oa]|generico|qualquer|profissional|brasileir[oa]|de|do|da|em|sem|com|\w+ndo)\b/.test(key(raw)))continue;
  claim(start,end,{name:raw,context:'Nome informado'});
 }
 // Treat a name with no local entry as a user-specified label. Never invent a franchise.
 for(const m of masked.matchAll(/(?:^|\s)(?:d[oa]|d[e]|com|versus|contra|vs\.?|e|video|vídeo|clipe|reel|animação|anime|animar)\s+(?:(?:o|a|do|da) )?([\p{Lu}][\p{L}\d-]{2,}(?: [\p{Lu}][\p{L}\d-]{1,}){0,2})/gu)){
  const start=m.index+m[0].length-m[1].length,term=key(m[1]);
  if(generic.test(term.split(' ')[0])||/\b(?:luz|praia|sol|dia|noite|cidade|gta|mortal kombat|street fighter|god of war|playstation|zelda|super mario|minecraft|valorant|free fire|league of legends|fortnite|anime|dc|disney|marvel|estilo|cuiaba|rio de janeiro|sao paulo|londres|paris|nova york|parque|cristo redentor|youtube|tiktok|instagram|reels|cinema|auto|cinematografico|efeito|imagens|fim|janela|hd|vertical|horizontal|cena|minuto|cores|ai|depois|entao|de|da|do|sem|um|uma|deus|pessoas|apenas|clipe|criar|crie|voz|mostre|mostrando|azul|vermelho|bola|natal|referencia|ia|ceu|camisa|universo|por|cabelo|duelo|texto|estadio|fundo|fazer|anime|uso|segundos|alta|campeonato|som|meu|minha)\b/.test(term))continue;
  if(/\b(?:estilo|cenario|texto|escrito|como|paisagem|rua|torre|time|camisa|jogo|game|mapa|praia|cidade|uniforme|trilha|musica|filme|imagem|imagem da cidade)\s+(?:de|do|da)$/.test(key(masked.slice(0,start))))continue;
  claim(start,start+m[1].length,{name:m[1],context:'Nome informado'});
 }
 hits.sort((a,b)=>a.start-b.start);
 const cast=[...new Map(hits.map(({name,context})=>[key(name),{name,context}])).values()];
 return {cast,hits,questions:questions.sort((a,b)=>a.start-b.start),request};
}
const people=cast=>cast.map(a=>a.name+' ('+a.context+')').join(' · ');
const ask=question=>({action:'clarify',question});
export function castDecision(input,{forceVideo=false}={}){
 const {cast,hits,questions,request}=readCast(input);
 const s=key(request),query=info.test(s);
 const wantsVideo=forceVideo||video.test(s)||/^anime\b/.test(s);
 if(!forceVideo&&(textOnly.test(s)||/^anime de\b/.test(s)))return null;
 const explicit=/\b(?:crie|cria|faca|faz|gere|gera|monte|quero|preciso|animar|anime|filma|filme|transforma|transforme|fazendo um video|mostre|coloca|coloque|colocar|bota|poe|junta|junte|produz|produza|fazer|gerar|criar|manda)\b/.test(s);
 if(!forceVideo&&query&&!(wantsVideo&&explicit)&&!questions.length&&cast.length){
  if(cast.some(a=>a.context==='Nome informado'))return null;
  if(/\b(?:idade|onde nasceu|mais|qual o|atual|ano|historia|quantos|por que|como|porque|onde joga|qual time|salario|quando|carreira)\b/.test(s))return null;
  return {action:'cast-info',answer:people(cast)+'.',cast};
 }
 if(!forceVideo&&!query&&(!wantsVideo&&!explicit||/\b(?:imagem|foto|retrato|ilustracao|desenho|capa|poster|arte|papel de parede|pdf|word|texto)\b/.test(s)&&!wantsVideo||
  /\b(?:como|quanto|onde|por que|qual|quando|quem|o que|explicar|fiz|pedi|deu erro|queria saber|assistir)\b/.test(s)&&!explicit||
  !explicit&&!/^(?:um |uma |o |a |me |por favor |lia )*(?:video|clipe|reel|animacao|filmagem|filme)\b/.test(s)))return null;
 if(questions.length){
  const q=questions[0];
  return {...ask('Quando você diz “'+request.slice(q.start,q.end)+'”, quem tem em mente? Escolha um nome ou escreva o nome completo e o jogo, se houver.'),options:q.options.map(name=>({name,draft:request.slice(0,q.start)+(name==="Mario"?"Super Mario":name)+request.slice(q.end)})),draft:request};
 }
 if(query&&!forceVideo&&!explicit)return null;
 if(!cast.length){
  if(wantsVideo&&/\b(?:esses personagens|varios personagens|estas celebridades|esses famosos|celebridades?|famosos|famoso|famosa|(?:personagem|personagens) (?:do|de|dos) (?:jogo|jogos|game|games|gta|lol|valorant|free fire|fortnite|minecraft|mortal kombat)|personagem (?:do|de|da) jogo|personagem famoso|famosas|jogadores famosos|personagens? conhecidos)\b/.test(s))
   return ask('Quem deve aparecer? Diga os nomes e, para personagens, de qual jogo são. Você pode escolher até três por cena.');
  return null;
 }
 if(!wantsVideo){
  if(!/\b(?:andando|lutando|juntos|correndo|dan[cç]ando|brigando|driblando|jogando|duelando|sorrindo|pulando|acenando|voando)\b/.test(s))return null;
  const subject=request.replace(/^(?:(?:me|faz|faça|crie|cria|gere|gera|quero|mostra|mostre|o|a) )+/iu,'');
  return {...ask('Você quer uma foto ou um vídeo dessa cena?'),choice:subject};
 }
 if(cast.length>3)return ask('Encontrei '+cast.length+' nomes. Escolha até três por cena para associar cada um à sua referência.');
 if(/\b(?:(?:so|apenas) (?:por |pelo )?texto|ignorar (?:a )?foto|sem (?:anexar|usar|enviar)? ?(?:a |as |uma )?(?:foto|imagem|referencia))\b/.test(s))
  return ask('Para animar '+cast.map(a=>a.name).join(', ')+', preciso das imagens que você enviar. Para seguir sem fotos, descreva participantes originais.');
 if(request.length>1800)return ask('Resuma a cena em até 1.800 caracteres, mantendo os nomes e a ação de cada participante.');
 const action=s.match(/\b(?:jogando futebol|jogando bola|correndo|conversando|andando|lutando|caminhando|dancando|driblando|pulando|voando|acenando|sorrindo|cantando|nadando|jogando|treinando|competindo|se cumprimentando)\b/)?.[0]?.replace('dancando','dançando');
 const place=s.match(/\b(?:no parque|na praia|no estadio|na rua|na escola|na floresta|na cidade|no palco|em campo|no campo|na arena|em uma arena|na neve|no deserto|no espaco|no mar)\b/)?.[0]?.replace('espaco','espaço').replace('estadio','estádio');
 const count=['','um personagem original','dois personagens originais','três personagens originais'][cast.length];
 const original='Crie um vídeo de '+[count,action,place].filter(Boolean).join(' ')+(action?'':' em uma cena de ');
 return {action:'cast',prompt:request,cast,original};
}

// Only carry confirmed, non-ambiguous catalog names across one adjacent reply.
// A follow-up prepares a new panel. No authorization or prior photo is carried over.
export function continueCast(previous,input){
 if(!Array.isArray(previous)||!previous.length||previous.length>3||previous.some(p=>!catalog.some(x=>x.name===p.name)))return null;
 const q=normalizeVisualRequest(input),s=key(q);
 if(textOnly.test(s)||/^(?:onde|quando|como|por que|quem|qual|quanto|nao|sem)\b/.test(s)||readCast(q).cast.length)return null;
 const group=previous.length===1?/\b(?:ele|ela|dele|dela)\b/:/\b(?:os dois|dos dois|das duas|as duas|eles|elas|deles|delas|os tres|as tres|ambos|juntos)\b/;
 if(!group.test(s)||previous.length===3&&/\b(?:os dois|as duas|ambos)\b/.test(s)||previous.length===2&&/\b(?:os tres|as tres)\b/.test(s))return null;
 if(!video.test(s)&&!(/^(?:agora |e |me )*(?:faz|faca|coloca|bota|mostra|quero|cria)\b/.test(s)&&/\b\w+ndo\b/.test(s)))return null;
 const names=previous.map(x=>x.name==='Mario'?'Super Mario':x.name).join(' e ');
 const plan=castDecision(q+' ('+names+')',{forceVideo:true});
 if(plan?.action!=='cast'||plan.cast.length!==previous.length)return null;
 return video.test(s)?plan:{action:'clarify',question:'Você quer uma foto ou um vídeo dessa cena?',choice:names+' '+q.replace(/^.*?\b(?:os dois|as duas|ele|ela|eles|elas|os tr[eê]s|as tr[eê]s|ambos)\s+/iu,'')};
}
