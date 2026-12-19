// Conservative Portuguese repairs for the tool path only. Keep the transcript,
// literal lettering, file names, identifiers and names as supplied by the user.
export const foldVisual=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const media=new Map();
for(const [word,variants] of Object.entries({
 vídeo:'videozinho vidiozinho filminho vd vdo vid vddo vdio vdeo videoo videu vidio vidiu vidyo vido vedeo vedeio viedeo videio vdieo videeo viedio vidoe vidieo',
 vídeos:'vds vdos vids vidios vdeos',foto:'fotinha fotin ft fto fota fotoo fotu footo ftoo phoro fottu ftw',fotos:'fts ftos fotus',
 imagem:'imagenzinha img imgn imajem imagm imagi imaje imagn imagiim imagemm imajm imagen imgen imaegm imgaem',
 imagens:'imgs imajens imagenes',animação:'animassao animasao animacaoo animacão animasão',
 clipe:'clipi klipe',desenho:'dezenho desenhu',retrato:'retarto',figurinha:'figuinha'
}))for(const variant of variants.split(' '))media.set(foldVisual(variant),word);
const verbs=new Map(Object.entries({
 fzr:'fazer',faze:'fazer',fassaum:'faça um',fassauma:'faça uma',fz:'faz',fassa:'faça',fasa:'faça',faça:'faça',fas:'faz',fais:'faz',faiz:'faz',faiss:'faz',fs:'faz',fasaum:'faça um',faizum:'faz um',faizuma:'faz uma',fazr:'fazer',fazum:'faz um',fazuma:'faz uma',
 criaum:'cria um',criauma:'cria uma',cri:'crie',faser:'fazer',criaa:'cria',criee:'crie',criarum:'criar um',gerea:'gere',
 qro:'quero',qero:'quero',kero:'quero',keria:'queria',qria:'queria',qriaa:'queria',kri:'crie',cria:'cria',
 vc:'você',vce:'você',vcs:'vocês',csg:'consegue',consege:'consegue',conssegue:'consegue',pod:'pode',
 cm:'como',cmo:'como',como:'como',pq:'por que',oq:'o que',agr:'agora',dnv:'de novo',tbm:'também',
 pf:'por favor',pfv:'por favor',pfvr:'por favor',plmds:'por favor',aii:'aí',mimfaz:'me faz',
 nao:'não',nau:'não',naum:'não',numquero:'não quero',ngera:'não gera',n:'não',
 trasforma:'transforma',tranforma:'transforma',transformah:'transforma',anima:'anime',animaa:'anime',
 disenha:'desenha',dezenha:'desenha',deseinha:'desenha',edta:'edita',editae:'edite',melhoraa:'melhora',
 msm:'mesma',msma:'mesma',esssa:'essa',esa:'essa',nessa:'nessa',mnh:'minha',uma:'uma',humm:'um'
}));
const movement=new Map(Object.entries({
 corendo:'correndo',coreendo:'correndo',correndoe:'correndo',correndoo:'correndo',corrndo:'correndo',correndu:'correndo',
 andano:'andando',andandu:'andando',caminhano:'caminhando',voano:'voando',voandu:'voando',dançano:'dançando',dancano:'dançando',dansando:'dançando',
 sorrino:'sorrindo',sorindo:'sorrindo',rino:'rindo',pulano:'pulando',pulandu:'pulando',brincano:'brincando',jogano:'jogando',
 mechendo:'mexendo',mecher:'mexer',movimeto:'movimento',movimeno:'movimento',movimentu:'movimento',realistah:'realista',realita:'realista',rialista:'realista',
 vertcal:'vertical',vertikal:'vertical',horizotal:'horizontal',segunds:'segundos',segndos:'segundos',seg:'segundos',segs:'segundos',
 cachoro:'cachorro',cachoru:'cachorro',caxorro:'cachorro',cachoroa:'cachorra',gatim:'gatinho',caru:'carro',paizagem:'paisagem'
}));
// Only long tool names participate. Never fuzzy-match "vida", "vidro",
// "fato", "visto", "fogo" or an arbitrary subject into an action.
const tools=['imagem','imagens','animacao','fotografia','ilustracao','filmagem','retrato','desenho'];
function oneEdit(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length));
 return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
const reserved=/^(?:viagem|imagina|imagine|imagino|imagens|animado|desenhe|desenha|desenho|retrato|contrato|relato|retirar|desenhar|filmagem|fotografia|animacao|ilustracao|imagem)$/;
const protectedPart=/https?:\/\/\S+|[\w.+-]+@[\w.-]+|(?:[@#][\p{L}\d_.-]+)|[\p{L}\d_-]+\.[a-z0-9]{2,6}\b|"(?:[^"\\]|\\.)*"|“[^”]*”|‘[^’]*’|'[^'\n]*'|\x60[^\x60]*\x60|(?:\b(?:escrito|escrita|escrito assim|frase|nome|chamado|chamada|placa|dizeres|com o texto|as palavras|as letras)\s*(?:[:=]\s*|\s+))[^\n]*|[\p{L}\p{M}\d]+/giu;
const visual=/\b(?:imagens?|imagem|fotos?|videos?|reels?|animacao|animar|anime|clipes?|fotografia|filme|filmagem|arte|retrato|desenh\w+|ilustr\w+|wallpaper|poster|logotipo|avatar|capa|thumbnail|figurinhas?|papel de parede|fundo|movimento|mexer|mecher|movimente|de vida|realista|vertical|horizontal|correndo|andando|voando|sorrindo|dancando|pulando)\b/;
const intro=/^(?:(?:lia|oi|ola|e|ei|me|eu|tu|que|q|vc|voce|pode|poderia|consegue|tem como|por favor|pfv|pf|quero|qro|keria|queria|faca|faz|fas|fassa|crie|cria|gere|gera|preciso|manda|monte|uma?|pra|para|mim|de|em|agora|agr|so|nao|n|como|cm|sabe|da|fazer|gerar|criar|mais|a|essa|minha|nessa|dessa|um|tipo)\b[ ,!?.]*)*$/;
export function normalizeVisualRequest(value,{scene=false,attached=false}={}){
 const input=String(value??'').trim();
 if(!input||input.length>6000)return input;
 let found=scene||attached,leading=false;
 const first=input.replace(protectedPart,(token,pos)=>{
  if(!/^[\p{L}\p{M}]+$/u.test(token))return token;
  const word=foldVisual(token);
  if(visual.test(word))found=true;
  let output=media.get(word);
  if(!output&&word.length>=5&&word.length<=11&&!reserved.test(word)&&!scene&&pos<85&&intro.test(foldVisual(input.slice(0,pos)))){
   output=tools.find(x=>x.slice(0,2)===word.slice(0,2)&&oneEdit(word,x));
  }
  if(output&&!scene){
   const before=foldVisual(input.slice(0,pos));
   if(/\d/.test(input[pos+token.length]||''))return token;
   if(word==='ft'&&/\d$/.test(before)&&(!/\b1$/.test(before)||/\b(?:cm|metros?|pes|polegadas?|altura|unidade|medida|equivale)\b/.test(foldVisual(input))))return token;
   if(/^(?:ft|vd|img|vid)$/.test(word)&&token===token.toUpperCase()&&found&&before&&!/\b(?:ou|e|em|para|pra|uma?|1|nova|novo|essa|esse|dessa|desse|vira|faz|gera|cria)$/.test(before))return token;
   found=true;return output;
  }
  if(movement.has(word))leading=true;
  return token;
 });
 if(!found&&!leading&&!/\b(?:agr|dnv|fazum|fazuma|dezenha|fassa|fas|qro|qria|edta)\b/.test(foldVisual(first)))return input;
 const fixed=first.replace(protectedPart,(token,pos)=>{
  if(!/^[\p{L}\p{M}]+$/u.test(token))return token;
  const w=foldVisual(token),before=first.slice(0,pos),after=foldVisual(first.slice(pos+token.length,pos+token.length+38));
  if(w==='seg'&&!/\d+\s*$/.test(before))return token;
  if(!scene&&w==='d'&&/^(?:[0-9]|uma?|o|a|dois|duas|[a-z]{3,})\b/.test(after)&&!/\d\s*$/.test(before))return 'de';
  if(!scene&&w==='q'&&/^(?:tu|vc|ele|ela|eu|voce|se|ta|esta|pareca|parece)\b/.test(after))return 'que';
  if(!scene&&w==='msm'&&/^(?:video|clipe|retrato|desenho)\b/.test(after))return 'mesmo';
  if(!scene&&w==='mim'&&/^(?:faz|fas|cria|gera|manda)/.test(after))return 'me';
  if(!scene&&w==='p'&&/^(?:mim|story|stories|reels|tiktok)\b/.test(after))return 'para';
  if(w==='n'&&!/^(?:quero|qro|faz|faca|fas|cria|crie|gere|gera|precisa|mande|use|pedi|coloc\w+)\b/.test(after))return token;
  if(w==='cm'&&/\d\s*$/.test(before))return token;
  if(!scene&&pos<95&&verbs.has(w)&&!(/^[A-Z]{2,}$/.test(token)&&pos>14))return verbs.get(w)===w?token:verbs.get(w);
  if(token===token.toLowerCase()&&movement.has(w))return movement.get(w);
  return token;
 });
 return fixed.length<=6000?fixed:input;
}
export const simpleScene=value=>{
 const s=foldVisual(value);
 return !!s&&s.length<=320&&!/[?@:\n]|https?|\d{5}/.test(s)&&
  !/\b(?:nao|cancel\w*|para de|chega|esquece|pare|desist\w*|deixa pra la|explic\w+|como|porque|por que|qual|onde|quem|quanto|o que|diga|ajud\w+|quero saber|dinheiro|senha|codigo|anexo|arquivo|conversa|meu|minha|pdf|word|roteiro|legenda|prompt|tutorial|pesquis\w*|texto|conta|problema|custa|compr\w+|vend\w+|alug\w+|preco|pagar|viajar|cuidar|adotar|consertar|construir|doente|morreu|quebrou|sumiu|perdi|erro|obrigad[ao])\b/.test(s)&&
  /\b(?:cachorr\w*|cao|caes|caeszinhos|gat[ao]s?|gatinhos?|gatinhas?|passaro\w*|passarinhos?|girafas?|lontras?|elefantes?|macacos?|galinhas?|patos?|golfinhos?|capivaras?|arara[s]?|tucanos?|cavalo\w*|leao|lobo|raposa|animais|coelho|panda|tigre|jacare|aguia|peixe\w*|borboleta|pessoa\w*|homem|mulher|menina|menino|garot[ao]|jogador|bebe|crianca|robo|dragao|astronauta|dinossauro|baleia|urso|tartaruga|personagem|castelo|nave|flor\w*|arvore\w*|casa|paisagem|praia|mar|onda\w*|ceu|lua|sol|rio|neve|chuva|montanha\w*|floresta|lago|parque|campo|cidade|rua|carro\w*|moto|bicicleta|aviao|barco|trem|bola|correndo|voando|andando|dancando|pulando|sorrindo|caminhando|navegando|brincando|jogando|dirigindo|nadando|girando|saltando|cavalgando|comendo|bebendo|tocando|olhando|usando|vestindo|sentad[ao]|corrida|por do sol|ao amanhecer)\b/.test(s);
};
// One turn only, in memory. An unrelated reply discards the prompt.
export function finishVisualQuestion(pending,reply){
 if(!pending)return reply;
 const text=normalizeVisualRequest(reply);
 const s=foldVisual(text).replace(/[!. ]+$/,'');
 if(pending.personal&&/^(?:so|apenas) (?:por |pelo )?texto$/.test(s))return pending.personal+' só pelo texto';
 if(pending.choice&&/^(?:(?:quero|em|uma?|pode ser|a|o|prefiro|so) )*(?:video|foto|imagem|clipe)(?: por favor)?$/.test(s))
  return (/\b(?:video|clipe)\b/.test(s)?'Crie um vídeo de ':'Crie uma foto de ')+pending.choice;
 if(pending.draft&&/^[a-z]+$/.test(s)&&simpleScene(text)&&!/(?:ndo|ada|ado)$/.test(s))return pending.draft+text;
 if(pending.draft&&/^(?:uma?|dois|duas|[1-9]|o|a|de|da|do|gato|cachorro|girafa|leaozinho|golfinho|elefante|tucano|passarinho|cavalo|barco|raposa|panda|robo|homem|mulher|carro|menino|menina|lobo|dragao|leao|passaro|cachorrinho|gatinho|coelho|tigre|urso|baleia|astronauta|nave|flor|bola|onda|moto|aves?|cidade|praia)\s/.test(s)&&simpleScene(text)&&!visual.test(s.replace(/\b(?:correndo|sorrindo|pulando|andando|voando|dancando)\b/g,''))&&!/\b(?:preciso|faca|quero|tinha|esta|foi|era|morreu|sumiu|ajuda|quebrou|fui|tenho|tem|pode|seria)\b/.test(s))
  return pending.draft+text.replace(/^de\s+/i,'');
 return reply;
}
