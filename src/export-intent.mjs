// Recognize only a change of representation. A topic, edit or instruction left
// after parsing makes this a new writing task, not a verbatim export.
const normalize=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const formatNames=/\b(?:word|wrod|wrd|docx?|pdf|pfd|pptx?|power ?point|excel|xlsx|csv|txt|md|markdown)\b/g;
export function formatOnly(request){
 let s=normalize(request);
 if(s.length>240||!s.match(formatNames))return false;
 if(/\b(?:faz|faca|gere|gera|crie|cria|gerar|generate|quero|gostaria|preciso)\b/.test(s)&&!/\b(?:agora|tambem|isso|isto|resposta|conteudo|esse|essa|este|esta|anterior|acima|ultimo|ultima|texto)\b/.test(s))return false;
 s=s.replace(formatNames,' ')
  .replace(/\b(?:por favor|sem (?:mudar|alterar|modificar|reescrever)(?: (?:o )?(?:texto|conteudo|nada))?|do jeito que esta|para baixar|pra baixar|que (?:voce )?(?:escreveu|respondeu))\b/g,' ')
  .replace(/\b(?:lia|agora|tambem|so|apenas|pfv|porfavor|e|me|para|pra|pro|em|no|na|num|numa|de|do|da|como|com|o|a|um|uma|in|as|and|please|isso|isto|esse|essa|este|esta|desse|dessa|seu|sua|resposta|texto|conteudo|anterior|ultima|ultimo|acima|formato|formatos|arquivo|arquivos|documento|documentos|manda|mande|envie|envia|coloca|coloque|passa|passe|salva|salve|exporta|exporte|converta|converte|transforma|transforme|quero|preciso|gostaria|pode|poderia|consegue|mandar|enviar|colocar|passar|salvar|exportar|converter|transformar|gerar|generate|faz|faca|gere|gera|crie|cria)\b/g,' ');
 return /^[\s,.!?+&/]*$/.test(s);
}

export function isExportRefusal(text){
 const lead=normalize(text).slice(0,420).replace(/^[#*\s>-]+/,'');
 if(/^(?:desculpe[,.]? |infelizmente[,.]? )?(?:nao posso|nao consigo|i cannot|i can.t)\b/.test(lead))return true;
 const unavailable=/\b(?:nao (?:possuo|tenho|disponho|sou capaz|consigo|posso|e possivel)|sou incapaz|i (?:cannot|can't|am unable|do not have))\b/;
 const exportAction=/\b(?:gerar|criar|exportar|produzir|disponibilizar|crio|enviar|salvar|converter|anexar|generate|create|export|attach|provide)\b/;
 const file=/\b(?:arquivos?|documentos?|word|docx?|pdf|excel|xlsx|pptx|download|anexos?|files?|documents?)\b/;
 const sentence=lead.split(/[!?\n]|\.\s/,1)[0];
 return unavailable.test(sentence)&&exportAction.test(sentence)&&file.test(sentence);
}
