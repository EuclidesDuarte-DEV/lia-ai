// Only a real tool response may announce successful creation or offer a file.
// The chat endpoint has no file creation tools, even if an earlier turn did.
import {clean} from './neural.mjs';
const media=/\b(?:videos?|clipes?|imagem|imagens|fotos?|documentos?|arquivos?|anexos?|planilhas?|apresenta[çc][aã]o|word|pdf|docx?|xlsx|csv|pptx|slides?|downloads?|baixar|png|jpe?g|mp4|zip|attachments?|files?|images?)\b/i;
const fakePath=/(?:sandbox:|file:\/\/|(?:^|[\s("'=])\/(?:mnt\/data|api\/workspace\/(?:output|image|video))\/)/im;
const download=/\b(?:baixe|download|baixar|acesse|clique aqui|link para|segue o link)\b[^\n]{0,150}(?:https?:\/\/|www\.|[a-z0-9_-]+\.(?:pdf|docx?|xlsx|csv|pptx|mp4|jpg|png)\b)|https?:\/\/[^\s<>"()]+\.(?:pdf|docx?|xlsx|pptx|mp4|jpg|png|zip)(?:\b|$)/i;
export function claimedDelivery(text){
 const s=clean(text).replace(/[*_#~]/g,'');
 if(fakePath.test(text))return true;
 return s.split(/\r?\n|[.!?]\s+/).some(line=>{
  if(!media.test(line)||/\b(?:nao (?:foi |esta |consegui |posso )?|nunca |ainda nao |sem )(?:cri|ger|prepar|export|anex|envi|salv|pront|disponivel)/.test(line))return false;
  return /\b(?:criei|gerei|exportei|preparei|enviei|salvei|anexei|renderizei|finalizei|created|generated|attached)\b.{0,100}\b(?:video|imagem|foto|arquivo|documento|pdf|word|planilha|apresentacao|pptx|xlsx|docx|mp4|file|image)\b/.test(line)&&!/\b(?:roteiro|legenda|prompt|ideias?|descricao|instrucoes|texto|codigo|exemplo)\b.{0,55}\b(?:para|pra|sobre|do|da)\b/.test(line)||
   /^(?:pronto[,! ]+)?(?:aqui (?:esta|vai)|segue|em anexo|eis) (?:em anexo )?(?:o |a |seu |sua |teu |tua )*(?:arquivo|documento|pdf|word|imagem|foto|video|planilha|apresentacao|anexo)\b/.test(line.trim())||
   /\b(?:arquivo|imagem|foto|video|documento|pdf|planilha|apresentacao) (?:foi |esta |ja |esta sendo |foi gerad[oa] e )*(?:pront[oa]|anexad[oa]|salv[oa]|disponivel para download|gerad[oa] com sucesso|criad[oa] com sucesso)\b/.test(line);
 });
}
export function unsupportedDownload(text){
 return fakePath.test(text)||download.test(clean(text));
}
export function chatGuard(query){
 // Prose about uploads or delivery is checked as a whole, before streaming or TTS.
 if(!media.test(clean(query))&&!/\b(?:gere|crie|salve|exporte|mande|envie|anexe|converta|ficou pronto|cad[eê]|download|link|baixar)\b/i.test(query))return null;
 return reply=>{
  if(claimedDelivery(reply)||unsupportedDownload(reply)&&!query.includes(reply.trim()))
   return 'Não há uma nova entrega confirmada nesta resposta. Para criar algo, indique o conteúdo e o formato. Para analisar um arquivo, anexe o original.';
  return reply;
 };
}
