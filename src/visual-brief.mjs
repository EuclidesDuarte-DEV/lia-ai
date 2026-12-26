import {foldVisual as fold,simpleScene} from '../public/static/js/lia-natural-media.mjs';
import {question} from './request-understanding.mjs';

const video=/\b(?:videos?|clipes?|reels?|animacao|filmagem|filminho|videozinho|mp4|filme)\b/;
const photo=/\b(?:fotos?|imagem|imagens|retrato|ilustracao|desenho|fotografia|fotinha|poster|figurinhas?|wallpaper|papel de parede|pintura|avatar)\b/;
const command=/^(?:(?:oi|ola|lia|ei|e|ai|eu|agora|entao|depois|voce|pode|podia|consegue|poderia|conseguiria|da pra|tem como|por favor|so|me|pra mim|quero que|queria que|gostaria que|preciso que|tu)[,! ]+)*(?:faz|faca|fazer|crie|cria|criar|gera|gere|gerar|monte|monta|quero|queria|preciso de|gostaria de|manda|mande|me da|produz|produza|desenha|desenhe|pinte|pinta|filma|filme|ilustre|ilustra|transforma|transforme|converte|converta|bota|coloca|coloque|poe|deixa|deixe|mostre|mostra)\b/;
const drawing=/^(?:(?:me|lia|agora|por favor|voce|pode|consegue|quero que|eu)[, ]+)*(?:desenha|desenhe|desenhar|pinte|ilustre|ilustra)\b/;
const contextPointer=/\b(?:ele|ela|dela|dele|nela|nele|isso|disso|essa|esse|nessa|nisso|essa mesma|o mesmo|a mesma|mesmo personagem|mesmo cenario|ultima foto|anterior)\b/;
const newReference=/\b(?:anexad[oa]|enviei|mandei|enviad[oa]|anexei|minha foto|minha imagem|meu rosto|meu retrato|meu video|meu arquivo|da galeria|fotos? originais|foto original)\b/;
const outputText=/\b(?:roteiro|prompt|legenda|tutorial|script|ideias?|instrucoes|codigo|passo a passo|resumo|dicas?|transcricao|resenha|e-mail|email|pesquisa|pesquise|procure|busque|analise|analisa|documento|pdf|word|slides?|planilha|arquivo|pptx|excel|relatorio|artigo|poema|historia|redacao|descreva|explicacao|explique|explica|ensina|ensine|avaliar|avalie|leia|resuma|texto sobre|texto para|texto de|frase para|conselho|informacoes|conversar)\b/;
const privatePrompt=/[@<>]|\d{5}|https?:|(?:\d[ ()+.-]*){8}|\b(?:senha|chave|cpf|cnpj|telefone|rua numero|endereco|cliente|paciente|token|segredo|anex\w*|minha|meu|privad[oa]|enviei|mandei)\b/;
const strip=s=>s.replace(/^(?:(?:oi|ola|lia|ei|agora|e|ai|por favor|depois|entao|eu|so|pra mim|me)[,! ]+)+/,'').replace(/[.! ]+$/,'');
const cleanSubject=request=>request.replace(/^(?:(?:ei|oi|ol[aá]|lia|voc[eê]|tu|me|eu|agora|pode|poderia|consegue|pra mim|queria que|quero que|por favor|faz|fa[cç]a|crie|cria|fazer|criar|gere|gera|quero|queria|mostra|mostre|manda|um[a]? (?:foto|imagem|v[ií]deo) ou (?:uma? )?(?:foto|imagem|v[ií]deo)|de)[,! ]+)+/iu,'').replace(/[ ?!.]+$/,'').trim();
const answer=(kind,prompt,extras={})=>({action:'workflow',version:57,steps:[{kind,prompt,...extras}]});
export function choice(request){
 const subject=cleanSubject(request);
 if(!subject||subject.length>1200||privatePrompt.test(fold(subject)))return null;
 return {...question('Você quer uma foto ou um vídeo dessa cena?'),choice:subject};
}
const ambiguousIntro=/^(?:(?:um|uma|dois|duas|tres|[1-9]) |(?:gat[ao]|gatinh[ao]|cachorr[ao]|cachorrinh[ao]|carro|pessoa|raposa|homem|mulher|leao|panda|passaro|robo|barco|cavalo|menina|menino|dragao|tartaruga|peixe|girafa|golfinho|passarinho) (?:\w+ndo|na|no|de|com|em|sob|ao|fof[ao]|azul|verde|vermelh[oa]|pret[oa]|branc[oa])\b)/;

function previousVideo(request,prior,asPhoto){
 const prev=prior.video;
 if(!prev||prev.length>1400||privatePrompt.test(fold(prev))||/\b(?:foto|imagem|referencia|pesquis\w+|procure|consulte|ignore|anterior|senha)\b/.test(fold(prev)))
  return question('Qual era a cena? Descreva só o que deve aparecer agora.');
 const scene=prev.replace(/^(?:crie|fa[cç]a|faz|gere|gera|cria|quero|queria)?\s*(?:um )?(?:v[ií]deo|clipe|reels?)\s*(?:de |com |do |da )?/i,'')
  .replace(/\b(?:de )?\d+(?:[.,]\d+)?\s*(?:segundos?|s|minutos?)\b/gi,'')
  .replace(/\b(?:vertical|horizontal|quadrad[oa]|9:16|16:9|1:1)\b/gi,'').trim().replace(/^de\s+/i,'');
 if(!scene)return question('Qual cena você quer usar como base?');
 return answer(asPhoto?'image':'video',(asPhoto?'Crie uma imagem de ':'Crie um vídeo de ')+scene+'\nAlteração atual: '+request,{continuation:!asPhoto,fromDescription:true});
}

// Never take a file identifier or previously generated prompt from an LLM.
// Only use the account's current conversation and a specific reference.
export function visualBrief(request,{hasImage,hasDocuments,prior,history=[],guard}){
 const intent=request.replace(/"[^"]*"|“[^”]*”|'[^'\n]+'|\x60[^\x60]*\x60/g,'literal');
 const s=fold(intent).replace(/\s+/g,' '),q=strip(s);
 if(!hasDocuments&&(video.test(s)||photo.test(s))&&!/\b(?:e (?:depois )?|depois |em seguida )(?:faca|faz|crie|gere|monte|transforme|converta)\b/.test(q)){
  if(/^(?:(?:me|voce|pode|eu|so|quero|da pra|sabe|preciso|queria) )*(?:qual|quais|por que|por qual|onde|quando|quanto|quem|como|sera que|o que|pra que|para que|porque|saber|aprender)\b/.test(q)&&!guard&&!/\b(?:analisa|analise|descreva|transcreva|resuma|em pdf|em word|pesquise|hoje|agora mesmo)\b/.test(q))return {action:'chat'};
  if(/\b(?:frase|legendas?|lenda|texto curto|comentario|roteiro|prompt|script|tutorial|musica|titulo|resumo|ideias?|dicas?) (?:pra|para|pro|sobre|de|do|da) (?:a |o |minha |meu |essa |esse |uma? )?(?:foto|imagem|video|reel)/.test(q)&&!/\b(?:em|no) (?:pdf|word)\b/.test(q)&&!guard)return {action:'chat'};
  if(video.test(s)&&photo.test(s)&&/\bou\b/.test(s)&&/\b(?:ou (?:uma? )?(?:foto|imagem|video)|(?:foto|imagem|video) ou)\b/.test(q)){
   if(/\?$/.test(q)&&!command.test(s))return {action:'chat'};
   return choice(request.replace(/^(?:um |uma )?(?:v[ií]deo|foto|imagem) (?:de |do |da )/iu,'').replace(/ (?:ou (?:uma? )?(?:foto|imagem|v[ií]deo))\s*$/iu,''))||question('Você prefere uma foto ou um vídeo? Descreva a cena.');
  }
 }
 if(!q||hasDocuments||s.length>1800||guard?.action==='chat'||outputText.test(q))return null;
 if(/^(?:nao|sem|nunca|evite|como |por que |qual |quem |onde |quando |o que |quanto |quanto custa |da para aprender|prefiro|se eu|queria saber|quero saber|me ensina|me explica|eu pedi|pedi |tem um|existe |ja fez|voce viu)/.test(q)||
  /\b(?:nao (?:faz|faca|quero|crie|cri[ae]|ger[ae]|gere|mande|anime)|sem (?:gerar|fazer|criar)|ficou|deu erro|saiu errado|voce criou|na verdade eu pedi)\b/.test(q))return null;
 if(/^(?:(?:voce|tu|a lia) )?(?:faz|cria|gera|sabe fazer|consegue fazer|pode fazer) (?:uma? )?(?:fotos?|imagem|imagens|videos?|clipes?)(?: (?:e|ou) (?:imagens|fotos?|videos?))?[ ?!]*$/.test(q)&&/\?$/.test(q)&&!hasImage)return {action:'capabilities'};
 const wantsVideo=video.test(q),wantsImage=photo.test(q);
 if((wantsImage||wantsVideo)&&!hasImage&&/^(?:queria |quero |pode |poderia |consegue |voce |me |eu |da pra |saber |tem como )*(?:ajuda|ajude|ajudar|ver|dizer|saber|ensinar|entender|aprender|contar|explicar|comprar|vender|baixar|assistir|abrir|encontrar)\b/.test(q)&&!/\b(?:crie|gere|produza|faca)\b/.test(q))return {action:'chat'};
 const dual=wantsImage&&wantsVideo;
 const shared=request.match(/^(?:(?:lia|me|faz|fa[cç]a|pode|crie|cria|gere|gera|quero|queria|fazer|criar|uma?|1)[\s,!]+)*(foto|imagem|v[ií]deo)\s+e\s+(?:uma? |1 )?(foto|imagem|v[ií]deo)\s+((?:de|da|do|com|mostrando|sobre)\s+.+)$/iu);
 if(shared&&!hasImage&&video.test(fold(shared[1]))!==video.test(fold(shared[2]))&&shared[3].length<=1500&&!/\b(?:depois|em seguida|e crie|e gere|e faz|transforme|essa|desse|anexo|anexada)\b/.test(q)){
  const steps=[shared[1],shared[2]].map(part=>video.test(fold(part))?
    {kind:'video',prompt:'Crie um vídeo '+shared[3]}:{kind:'image',prompt:'Crie uma foto '+shared[3]});
  return {action:'workflow',version:57,steps};
 }
 if(!hasImage&&command.test(s)&&/\b(?:foto|imagem|ilustracao|desenho|retrato)\b.*\b(?:em estilo|estilo|estetica de|tipo) (?:uma? )?(?:filme|animacao)\b/.test(q)&&!/\be (?:um |uma )?(?:crie |gere |faca )?video\b/.test(q))return answer('image',request);
 if(intent!==request&&command.test(s)&&!dual&&(wantsImage||wantsVideo)&&!hasImage&&/\b(?:escrit[ao]|frase|placa|letras|texto|nome|dizeres|titulo)\b/.test(q))
  return answer(wantsImage?'image':'video',request);
 const split=/\b(?:e|depois|entao|em seguida|tambem) (?:depois )?(?:um |uma )?(?:video|foto|imagem|cri[ae]|ger[ae]|fa[cz]a?|transform\w*|anim\w*|converta|monte)\b/.test(q);
 if(split||/\b(?:capa|thumbnail|miniatura|banner|logotipo|logo|cartaz|poster) (?:de|para|pra|do|pro)\b/.test(q))return null;
 const source=/\b(?:[dn]?ess[ae]|[dn]?est[ae]|mesma|a|da|na) (?:foto|imagem|fotografia)\b/.test(q);
 const animate=/\b(?:ele|ela|rosto|olhos|foto|pessoa) (?:a |pra |para )?(?:piscar|piscando|mexer|se mexendo|falar|se mover|dar tchau)\b/.test(q)||/^(?:(?:quero |voce |pode |consegue |queria |por favor |que |me )*)(?:de|da|dar) vida\b/.test(q)||/\b(?:movimenta|movimente|animar|faz(?:er)? (?:a |essa |esta )?(?:foto|imagem|ela|ele|isso) (?:se )?(?:mexer|mover)|se (?:mexer|mover)|(?:coloca|bota|poe|coloque|quero|com|em|dar) (?:em |um |mais )?movimento)\b/.test(q)||/^anime\b/.test(q)&&!/\banime (?:de|japones|com|favorito)\b/.test(q);
 const change=/^(?:refaz|refaca|muda|mude|troca|troque|edite|edita|recorta|recorte|tira|tire|remova|remove|deixa|deixe|adiciona|adicione|ajusta|melhora|melhore|coloca|coloque|bota|poe|arruma|clareia|escurece|aumente|diminua)\b/.test(q);
 const visualChange=change&&/\b(?:fundo|cor|ceu|cenario|roupa|rosto|olhos|cabelo|nitidez|luz|iluminacao|foto|imagem|video|estilo|camisa|barba|chapeu|oculos|sorriso|realist[ao]|vegetacao|paisagem|qualidade|resolucao|brilho|em pe|mais perto|longe|vertical|horizontal|azul|vermelh[oa]|verde|noite|dia)\b/.test(q);
 const detail=/^(?:(?:so |mais |menos |em |uma |um |na |no |de |bem |com |sem |ele |ela |a mesma |do mesmo jeito |mas |faz |deixa |deixe |quero |o mesmo )*)(?:mais real|realist[ao]|natural|devagar|rapido|lento|noite|dia|praia|chuva|neve|vertical|horizontal|quadrad[oa]|9:16|16:9|4k|hd|preto e branco|3d|estilo \w+|camera lenta|fundo \w+|corpo inteiro|de costas|frente|lado|sorrindo|andando|correndo|pulando|voando|sentad[ao]|dancando|nadando|brincando|jogando|olhando|caminhando|girando|rindo|[0-9]+ (?:segundos?|s))\b/.test(q);
 const pronoun=contextPointer.test(q);
 const action=command.test(s)||/^(?:video|clipe|foto|imagem|reels|uma? (?:imagem|foto|video)|em video|em foto|em imagem|vira|transformar|trocar|refaz|converte)\b/.test(q);
 const toVideo=wantsVideo&&(pronoun||source||/^(?:transform[ae]|converta|converte|vira|passe?|faz|coloca) (?:isso )?(?:em |pra |num |para )(?:um )?video\b/.test(q)||/^(?:em |vira |transforma em |faz (?:um |em )?)?video$/.test(q)&&/\bagora\b/.test(s));
 const fromImage=hasImage||(!newReference.test(q)&&/^[a-f0-9]{32}$/.test(prior?.image||'')&&
  (source||prior.lastVisual!=='video'&&(!history.length||history.at(-1).user===prior.imageRequest||history.at(-1).assistant?.startsWith('Imagem gerada com IA.'))));
 const reference=hasImage?{reference:true}:{reference:true,generatedSource:prior?.image};
 const skipPhoto=/\b(?:sem (?:usar )?(?:a |essa |esta )?(?:imagem|foto)|ignor\w* (?:a |essa |esta )?(?:imagem|foto)|(?:so|apenas) (?:por |pelo )?texto)\b/.test(s);
 if(skipPhoto&&pronoun&&!/\b(?:esse|essa|esta|este) (?:imagem|foto)\b/.test(s)&&/\b(?:ele|ela|dele|dela)\b/.test(s)&&(wantsImage||wantsVideo)&&!guard)
  return question('Como é a cena? Descreva a aparência que você quer criar só pelo texto.');
 if(!hasImage&&!skipPhoto&&!guard&&command.test(s)&&!/\b(?:pelo curto|olhos|cabelo|coleira|cor de|caramelo|cabelos|vestindo|com roupa|descrito|aparencia)\b/.test(q)&&
    /\b(?:(?:(?:foto|imagem|video|desenho|retrato) (?:d[aeo] |com )?|faz |faca |crie |desenha )(?:mim|minha mae|meu pai|meu rosto|minha namorada|meu namorado|minha filha|meu filho|meu gato|minha gata|meu cachorro|minha cachorra)|(?:eu|me) (?:aparecendo|usando|correndo|voando|sorrindo))\b/.test(q)&&!/\b(?:parecid\w*|imagine|fictici\w*|gen[eé]ric\w*)\b/.test(q))
   return wantsImage||wantsVideo?{...question('Anexe uma foto para manter a aparência. Para criar uma cena imaginada, responda “só pelo texto”.'),personal:request}:question('Você quer uma foto ou um vídeo? Anexe uma imagem de referência para manter a aparência.');
 if(!hasImage&&!skipPhoto&&!fromImage&&!guard&&(source&&(toVideo||animate||change)||newReference.test(q)&&wantsImage&&(change||wantsVideo||animate)))
  return question('Anexe a foto que quer usar para eu trabalhar com a imagem certa.');
 if(!skipPhoto&&fromImage&&!(guard?.action==='clarify'&&!source&&newReference.test(q))){
  if(animate&&(!wantsImage||source||!wantsVideo&&/^(?:anime|movimente|da vida|de vida)/.test(q))&&!/\b(?:estilo|tipo|em) anime\b/.test(q)||toVideo&&action||hasImage&&wantsVideo&&action&&!wantsImage)
   return answer('video',wantsVideo?request:'Anime a imagem. '+request,reference);
  if(!wantsVideo&&(visualChange||detail||change&&/\b(?:sorrindo|rindo|olhando|correndo|andando|voando|sentad[oa])\b/.test(q)||hasImage&&/^(?:melhora|melhore|edite|edita|arruma|corrige|deixa mais bonita)(?: pra mim)?$/.test(q)||pronoun&&action&&(wantsImage||simpleScene(s)||change)&&!newReference.test(q)&&!/\b(?:nova|outra)\b/.test(q))){
   if(/\b(?:referencia|inspirad[oa]|basead[oa])\b/.test(s))return null;
   return answer('edit',request,reference);
  }
 }
 const videoFollow=!hasImage&&prior?.lastVisual==='video'&&(prior.visualTurn===(history.at(-1)?.id||0)||prior.visualTurn==null||/\b(?:video anterior|ultima cena|desse video|esse video)\b/.test(s))&&prior.video&&!source&&!newReference.test(q);
 if(videoFollow&&!skipPhoto&&(detail||visualChange||action&&pronoun||/^em (?:foto|imagem|video)$/.test(q)))
  return previousVideo(request,prior,wantsImage&&!wantsVideo);
 if(!hasImage&&!fromImage&&!skipPhoto&&(animate&&!wantsVideo&&(!wantsImage||source)||(action||detail)&&pronoun&&/^(?:faz|cria|faca|bota|poe|coloca|gera|quero|mostra|deixa)?\s*(?:ele|ela|isso|um video del[ae]|uma foto del[ae])\b/.test(q)))
  return question('Quem ou o que deve aparecer? Você pode descrever a cena ou anexar uma foto.');
 if(guard)return null;
 if(!hasImage&&wantsImage&&!wantsVideo&&/^(?:foto|imagem|retrato) (?:de|do|da) (?:quem|que|qual|onde)\b/.test(q))return {action:'chat'};
 if(!hasImage&&wantsVideo&&wantsImage&&/\b(?:faz|gere|cria|crie) (?:uma )?(?:foto|imagem) e (?:um )?video\b/.test(q))return null;
 if(!hasImage&&!fromImage&&/\b(?:video|foto|imagem|clipe) (?:assim|igual|parecid[oa]|desse jeito|desse tipo|como ess[ae]|igual a ess[ae]|del[ae])$/.test(q))return question('Qual referência devo seguir? Envie uma foto ou descreva a cena.');
 if(!hasImage&&!fromImage&&(/^(?:transform[ae]|converta|converte|vira|passe?|faz|coloca) (?:isso )?(?:em |pra |num |para )(?:uma? )?(?:video|foto|imagem)$/.test(q)||/^faz (?:igual|o mesmo) (?:o que|ao que) (?:te )?(?:mandei|enviei)$/.test(q)))
  return question('O que devo usar como base? Envie a imagem ou descreva a cena.');
 if(!hasImage&&!wantsVideo&&!wantsImage&&/^faz (?:um|uma) (?:igual|desse jeito)$/.test(q)&&!fromImage)
  return question('De qual cena você está falando? Pode mandar uma referência ou descrever a ideia.');
 if(drawing.test(s)&&!wantsVideo&&!wantsImage&&!hasImage&&q.split(' ').length>1&&!/\b(?:site|logica|arquitetura|fluxo|algoritmo|esquema eletrico)\b/.test(q))
  return answer('image','Crie uma imagem. '+request);
 if(!hasImage&&/^(?:filma|filmagem de|faz um filminho|um videozinho de)\b/.test(q)&&simpleScene(s))
  return answer('video','Crie um vídeo. '+request);
 if(!hasImage&&(wantsVideo||wantsImage)&&!dual){
  if(/\b(?:video|foto|imagem|animacao) (?:so |apenas )?com texto$/.test(q))
   return question('Qual texto deve aparecer? Coloque a frase entre aspas para manter a escrita.');

  const brief=q.replace(/^(?:(?:pra mim|para mim|faz|me|faca|fazer|cria|crie|gerar|gere|gera|pode|queria|quero|manda|mande|monta|produza|preciso de|de|1|um|uma|em|a|o) )+/,'')
    .replace(/^(?:video|foto|imagem|fotinha|videozinho|animacao|clipe|reels?|filminho|desenho|figurinha)\b/,'');
  if(brief!==q&&!brief.replace(/\b(?:tipo|de|em|na|um|uma|no|sem|texto|pessoas|marca|dagua|mais|muito|bem|curto|curtinho|rapido|bonit[oa]|legal|lind[ao]|realista|profissional|top|perfeit[oa]|massa|pra|para|mim|por|favor|vertical|horizontal|quadrad[oa]|4k|hd|qualidade|alta|cinematografico|cinema|reels?|tiktok|instagram|stories|story|status|zap|whatsapp|pra|pro|para|pe|deitad[ao]|[0-9]+s?|segundos?|s)\b|[ .,!]/g,'')&&(/\b(?:video|foto|imagem|clipe|fotinha|animacao|videozinho|desenho|reels?|filminho|figurinha)\b/.test(q))){
   const draft=request.trim().replace(/[\s.!,?]+$/,'').replace(/\s+(?:por favor|pra mim|para mim)$/i,'').replace(/\s+(?:de|do|da)$/i,'')+' de ';
   return {...question(wantsVideo?'O que deve aparecer no vídeo e o que acontece na cena?':'O que deve aparecer na imagem?',draft),visualDraft:true};
  }
  if(/^(?:voce |tu )?(?:da pra|da para|tem como|consegue|pode|poderia|manda|me manda) (?:me )?(?:(?:fazer|criar|gerar|mandar|faz|cria|gera) )?(?:uma? |1 )?(?:foto|video|imagem|clipe|desenho) (?:de|do|da|com|mostrando|sobre)\s+\S/.test(q))return answer(wantsVideo?'video':'image',request);
  if(/^(?:uma? )?(?:foto|imagem|video|reels?|clipe|desenho|fotinha|figurinha|videozinho|filminho) (?:de|do|da|com|mostrando|sobre)\s+\S/.test(q)&&!/\?/.test(q))
   return answer(wantsVideo?'video':'image','Crie '+request);
 }
 if(!hasImage&&!wantsVideo&&!wantsImage&&!/\b(?:arte|apresentacao|pesquis\w+|anima\w*|jogo|poesia|receita|mensagem|plano|noticia|musica|som|audio|artigo|programa|site|app|lista|mapa|calculo|projeto|explica\w*|tabela)\b/.test(s)&&simpleScene(request)&&(command.test(s)||ambiguousIntro.test(q)))
  return choice(request);
 return null;
}
