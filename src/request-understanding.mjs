import {clean} from './neural.mjs';
import {isPreference} from './adaptation.mjs';

const textOnly={action:'chat'};
const video=/\b(?:videos?|vidios?|clipes?|reels?|filme|animacao|mp4|vdeo)\b/;
const image=/\b(?:imagens|imagem|fotos?|fotografia|retrato|ilustracao|desenho|thumbnail|miniatura|poster|wallpaper|arte|logotipo|logo|banner)\b/;
const doc=/\b(?:arquivos?|documentos?|anexos?|pdf|word|docx?|excel|csv|xlsx|planilha|pptx|apresentacao|slides|relatorio|texto|txt)\b/;
const read=/\b(?:analise|analisa|analisar|explique|explica|explicar|avalie|avaliar?|leia|ler|revise|revisar|resuma|resumir|resumo|descreva|descrever|transcreva|transcrever|descreve|descri[cç]ao|interprete|interpretar|traduza|traduzir|extraia|extrair|o que (?:aparece|esta|tem|diz|mostra|acontece|voce ve|voce viu|ve|da pra ver)|qual (?:e )?a cor|quais sao os erros)\b/;
const gen=/\b(?:cri[ae]|criar|ger[ae]|gerar|produz[ai]r?|fazer|fa[cz]a?|mont[ae]|monte|quero|queria|preciso|manda|mande|me da|desenhe|grave|export[ae]|transform[ae]|converta|salve|edite|prepare|bota)\b/;
const another=/\b(?:e (?:depois )?|depois |em seguida |mas |then |and )(?:me )?(?:cri[ae]|ger[ae]|fa[cz]a?|monte|produza|salve|transform[ae]|anime|export[ae]|converta|coloque|prepare|escreva|make|create)\b/;
const docOut=/\b(?:em|no|num|para|pra|pro|como)\s+(?:(?:o|um|uma|formato|arquivo|documento) )*(?:word|pdf|docx?|xlsx|excel|pptx|slides|csv|power ?point|txt|markdown|json)\b/;
const pointer=/\b(?:esse|essa|desse|dessa|nessa|nesse|neste|nesta|deste|desta|aquele|aquela|meu|minha|esse mesmo|ultima?|anterior|anexad[oa]s?|enviad[oa]s?|que (?:eu )?(?:enviei|mandei|anexei))\b/;
const short=s=>s.replace(/^(?:(?:por favor|pfv|lia|agora|eu|voce|pode|consegue|poderia|conseguiria|me|voce pode|gostaria de|quero que|preciso que|so|apenas)[, ]+)+/,'');
export const question=(question,draft='')=>({action:'clarify',question,...(draft?{draft}:{})});
const askDocument=()=>question('Qual arquivo devo usar? Anexe o documento ou cole o texto aqui.');
const askPhoto=()=>question('Qual foto devo usar? Anexe a imagem ou toque em “Usar esta imagem” no resultado anterior.');
const askVideo=()=>question('Para analisar um vídeo, envie capturas das cenas ou a transcrição. Também pode indicar o trecho que quer entender.');
export function needsSource(text){
 const s=clean(text);
 const specific=/\b(?:(?:a|o|do|da|[dn]?es[st][ea]|meu|minha|ultimo|ultima|aquele|aquela) (?:arquivo|documento|pdf|docx|excel|planilha|relatorio|anexo|word|pptx|csv|xlsx|apresentacao)|(?:pdf|documento|arquivo|planilha|texto|relatorio|word|anexo) (?:anexad[oa]|anterior|acima|que (?:eu )?(?:enviei|mandei)|enviad[oa])|em anexo)\b/.test(s);
 return doc.test(s)&&(
  /\b(?:converta|converte|converter|transforme|transforma|passe|passa) (?:o |a |esse |este |meu |minha )?(?:arquivo|documento|pdf|word|docx?|planilha|xlsx|csv|excel|pptx|txt)\b/.test(s)||
  specific&&(read.test(s)||/\b(?:use|usando|baseado|base|ajuste|corrija|converta|edite|reescreva|melhore|transforme|anexo|anexado|enviado)\b/.test(s))&&
  !/\b(?:este|meu|seu|esse|o|um) (?:texto|documento|arquivo|relatorio)\s*:\s*\S/.test(s)
 );
}
export function outputPart(request){
 const s=clean(request);
 // For a source plus a destination, formats before the transformation are inputs.
 const direct=s.match(/\b(?:analise|leia|resuma|resumo|converta|converte|converter|transforme|transforma|passe|passa|importe|exporte|extraia|corrija|use|usando|traduza|pegue|pegue o|acesse|abra|revise)\b/);
 if(!direct)return '';
 const end=s.slice(direct.index);
 const split=end.search(/\b(?:e (?:depois )?(?:me )?(?:crie|faca|monte|gere|salve|exporte|mande|entregue|transforme|coloque|converta)|para|pra|pro|em|no formato|como)\s+(?:(?:um|uma|o|a|arquivo|documento|resumo|em|no|formato|apresentacao) )*(?:pdf|word|docx?|planilha|excel|xlsx|csv|power ?point|pptx|slides|txt|md|json|html)\b/);
 if(split<0||!doc.test(end.slice(0,split)))return '';
 return end.slice(split);
}
export function directIntent(request,{hasImage=false,hasDocuments=false,prior=null,hasSource=false}={}){
 const s=clean(request).trim().replace(/\s+/g,' '),q=short(s);
 if(isPreference(request))return textOnly;
 const multi=another.test(s);
 const info=/^(?:(?:me )?(?:explicar|explique|explica|ensinar|ensine|ensina|mostrar|mostre|mostra|dizer|diga|diz|ajudar|ajude|ajuda|orientar|orienta|oriente) (?:me )?(?:a |como |o que |qual |por que |sobre |se )|como |por que |porque |qual (?:a |e a )?diferenca|o que e |quero (?:saber|aprender|entender|descobrir)|tem algum programa|how (?:to|can|do) )/.test(q);
 if(!multi&&(/\b(?:queria|quero|gostaria de|preciso) (?:so |apenas )?(?:saber|aprender|entender)\b/.test(q)||/\b(?:como (?:eu |se |posso |faco para )?(?:criar|gerar|editar|fazer|transformar|exportar|converter)|passo a passo para)\b/.test(q)&&!/^(?:crie|gere|faca|faz|quero|monte)\b/.test(q)))return textOnly;
 if(info&&!multi&&!/^(?:explica|explique|me explique|explicar) (?:o que (?:tem|aparece|acontece)|ess[ae]|est[ae]|meu|minha|o arquivo|o documento|a foto|o video)/.test(q))return textOnly;
 if(!multi&&/^(?:eu )?(?:pedi|tinha pedido|falei|queria dizer|era para ser|era pra ser|o que (?:eu )?pedi)\b/.test(q)&&(video.test(s)||image.test(s)||doc.test(s)))
  return question('Entendi que o resultado anterior saiu diferente. O que devo manter e o que precisa mudar?');
 if(/^(?:(?:eu |so |apenas )*)?(?:nao|nunca) (?:quero|preciso|pedi|solicitei|e para|gostaria|autorizei)\b/.test(q)&&
   !/[,;]|\b(?:mas|e sim|em vez)\b/.test(q))return textOnly;
 if(/\b(?:nao (?:gere|crie|faca|produza|quero|pedi)|sem (?:gerar|criar|produzir))\b/.test(s)&&
   /\b(?:so|apenas|somente) (?:quero |o |a |uma? )*(?:explicacao|explique|descreva|descricao|texto|roteiro|ideia|prompt|legenda|resumo|me diga|entender)\b/.test(s))return textOnly;
 if(!multi&&/^(?:a |o |essa |esse |sua |seu )?(?:imagem|foto|video|arquivo|pdf|documento) (?:que .{0,55} )?(?:ficou|veio|saiu|esta|ta|nao|deu|tem)\b/.test(q))return textOnly;
 if(!multi&&/\b(?:escrev[ae]|quero|fac[ao]|faz|gera|gere|crie|mont[ae]|manda|me da|de|um|uma|preciso de)\s+(?:uma? |so |apenas |o |a |algumas? )*(?:prompt|roteiro|legenda|tutorial|texto|ideias?|script|instruc[oae]+s?|descricao|dicas?)\s+(?:de como|para|pra|pro|sobre|de|do|da|que)\b/.test(s)&&!docOut.test(s)){
  if(!read.test(s)||!pointer.test(s))return textOnly;
 }
 const reading=read.test(s)&&!/\b(?:video|imagem|foto|documento|pdf) (?:sobre|de|do|com|para) (?:a |um |uma |o )?(?:analise|resumo|descricao)\b/.test(s);
 const wantVideo=video.test(s),wantImage=image.test(s);
 if(reading&&wantVideo&&!/\b(?:em|para|crie|gere|faca) (?:um )?video\b/.test(s)&&!/\b(?:legenda|roteiro|prompt|ideias?|thumbnail|capa)\b/.test(s)&&!hasImage&&!hasDocuments&&!/\b(?:transcricao|trecho|cena)\s*:/.test(s))
  return askVideo();
 const makesPhoto=/\b(?:crie|cria|faca|faz|gere|gera|produza|monte) (?:uma? )?(?:imagem|foto|arte|ilustracao)\b/.test(s);
 if(!hasImage&&wantImage&&!makesPhoto&&/\b(?:(?:com|usando|use|dessa|desta|nessa|nesta|transforme|transforma|converter|converta|animar|anime|analise|transcreva|leia|descreva|extraia|da|na) (?:a |esta |essa |a mesma |minha |a minha )?(?:foto|imagem|fotografia)|(?:imagem|foto) (?:anexada|enviada|que eu mandei|acima))\b/.test(s)&&(!multi||!/\b(?:depois (?:crie|gere)|e (?:crie|gere) uma (?:imagem|foto))\b/.test(s)))return askPhoto();
 if(!multi&&!hasImage&&wantImage&&(
   reading&&pointer.test(s)&&!makesPhoto||
   /\b(?:recorte|edite|melhore|restaure|retoque|ajuste|anime|movimente)\s+(?:a |essa |esta |minha |uma )?(?:imagem|foto|fotografia)\b/.test(s)||
   /\b(?:remov[ae]|troque|tire|tira|mude|altere|apague|retire|retira|exclua) (?:o |a )?(?:fundo|cenario|roupa|camisa|objeto|texto)\b/.test(s)||
   /\b(?:usando|use|com base|a partir|transforme|converta|transforma|da|dessa|desta|nessa|nesta) (?:na |da |dessa |a |essa |esta |minha |a minha )?(?:foto|imagem) (?:em|que enviei|anexada|enviada|como referencia)\b/.test(s)
 ))return askPhoto();
 if(!hasImage&&!hasDocuments&&!hasSource&&!prior?.format&&needsSource(request)&&!/\b(?:pesquise|busque|procure)\b/.test(s))return askDocument();
 if(!!hasDocuments&&!hasImage&&(wantImage||wantVideo)&&gen.test(s)&&!docOut.test(s)&&!reading&&!multi&&/\b(?:com base|usando|desse|deste|a partir|do pdf|do arquivo|do documento)\b/.test(s))
  return question('Qual trecho do arquivo deve virar a cena? Peça um resumo visual ou cole a descrição que devo usar.');
 if(!multi&&reading&&!docOut.test(s)&&!/\b(?:crie|faca|gere) (?:um |uma )?(?:relatorio|documento|imagem|foto|video|planilha|apresentacao)\b/.test(s)&&!/\b(?:analise|resumo|descricao) (?:em )?(?:pdf|word)\b/.test(s)&&!/\b(?:pesquise|busque|procure)\b/.test(s))return textOnly;
 if(!multi&&/\b(?:qual|quais|sobre o que|quanto custa|quanto tempo|onde esta|cade|como ficou|quando|por que|voce (?:viu|leu|recebeu|analisou|criou|gerou|fez))\b/.test(q)&&!gen.test(s)&&!/\b(?:hoje|atual|pesquise|busque)\b/.test(s))return textOnly;
 if(!multi&&/\b(?:o que acha|me fale|quero (?:saber|entender|aprender)|duvida sobre|para que serve|me explica|me explique|me ensina)\b/.test(s)&&!docOut.test(s))return textOnly;
 if(!multi&&/\b(?:analise|resumo|descricao|relatorio) (?:do|da|deste|desta|desse|dessa|sobre (?:o|a))\s+(?:video|imagem|foto|pdf|word|anexo|arquivo|documento)\b/.test(s)&&!docOut.test(s)&&!/relatorio/.test(s))return textOnly;
 if(!multi&&gen.test(s)&&!hasImage&&!/^(?:nao|sem|nunca)\b/.test(q)&&!/\b(?:nao (?:quero|crie|gere|faca)|sem (?:gerar|criar))\b/.test(s)){
  if(/\b(?:thumbnail|miniatura|capa) (?:de|do|para|pro|pra) (?:um |o |meu )?(?:video|reels?)\b/.test(s)&&!docOut.test(s))return {action:'image',engine:'leve'};
  // Media named as the topic or the intended use is not a second deliverable.
  if(/\b(?:thumbnail|miniatura|capa|imagem|arte|banner|cartaz|poster|foto|ilustracao|logotipo|logo)\b/.test(s)&&
    (/\b(?:thumbnail|miniatura|capa|arte|banner|cartaz|poster|imagem|foto) (?:\S+ ){0,4}(?:para|pra|pro|do|de um|sobre o) (?:o |um |meu |o meu )?(?:video|reel|canal|pdf|relatorio|documento)\b/.test(s)||
     wantImage&&/\b(?:(?:estilo|de|tipo|em) anime|anime (?:de|com|do|da))\b/.test(s)&&!wantVideo||
     /\b(?:thumbnail|banner|logotipo|logo|cartaz)\b/.test(s)&&!wantVideo&&!doc.test(s)))
   return {action:'image',engine:'leve'};
  if(/\b(?:video|clipe|animacao) (?:curto )?(?:sobre|explicando|ensinando|mostrando)\b/.test(s)&&!docOut.test(s))return {action:'video',engine:'leve'};
 }
 return null;
}

// This runs with the current thread, before spending a generation or classifier call.
export function missingBrief(request,{hasImage,hasDocuments,prior,history}){
 const s=short(clean(request).trim().replace(/\s+/g,' ')).replace(/[.!?, ]+$/,'');
 const subject=s.replace(/^(?:(?:faz|faca|crie|cria|gerar|gere|gera|monte|quero|queria|preciso de|mande|manda|produza|pode criar|criar|fazer|um|uma|em|no|pra mim|para mim|de|o|a) )+/,'')
   .replace(/(?: pra mim| para mim| por favor| pfv)$/,'');
 if(!hasImage&&!hasDocuments){
  const original=request.trim().replace(/[.!?]+$/,'').replace(/\s+(?:por favor|pfv)$/i,'');

  if(/^(?:video|vidio|clipe|animacao|reels?|imagem|foto|arte|desenho|ilustracao)(?: (?:realista|bonit[oa]|legal|curto|vertical|horizontal|de \d+ (?:segundos|s)|em hd|4k|em 4k|e (?:um |uma )?(?:video|imagem|foto)))*$/.test(subject)){
   if(video.test(subject))return question('O que deve aparecer no vídeo e o que acontece na cena?',original+' de ');
   return question('O que deve aparecer na imagem? Você também pode indicar o estilo.',original+' de ');
  }
  if(!history.length&&!prior?.format&&/^(?:documento|arquivo|relatorio|planilha|pdf|pfd|word|wrod|docx|excel|pptx|power ?point|slides|apresentacao)(?: (?:em|no|e|word|pdf|excel|docx|powerpoint))*$/.test(subject))
   return question('Que conteúdo devo colocar no arquivo? Escreva o tema ou anexe o original.',original+' sobre ');
 }
 return null;
}
