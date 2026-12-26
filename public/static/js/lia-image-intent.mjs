// Narrow Portuguese image request detection, also used by the browser.
const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export function isImageRequest(message){
 const t=normalize(message).replace(/^(?:por favor[, ]+|ola[, ]+|oi[, ]+)/,'');
 if(!t||/^(?:o que|como|qual|quais|por que|porque|explique|defina|analise|descreva|leia|resuma|mostre o significado)\b/.test(t))return false;
 if(/\b(?:pdf|docx|word|planilha|excel|xlsx|csv|relatorio|documento|video|animacao|clipe)\b/.test(t))return false;
 if(/^(?:(?:voce|lia|a lia)\s+)?(?:consegue|pode|sabe)\s+(?:gerar|criar|fazer)\s+(?:uma?\s+)?(?:imagem|foto|ilustracao|desenho|retrato)[?.! ]*$/.test(t))return false;
 if(/^(?:(?:quero|preciso de|me mande|me envie|me mostre|me de|me gera|me gere|me cria|me crie|gera|gere|crie|cria|criar|gerar|faca|fazer|produza|monte|elabore|desenhe|pode criar|pode gerar|consegue criar|consegue gerar)\s+)?(?:uma?\s+)?(?:imagem|foto|ilustracao|desenho|retrato)\s+(?:de|do|da|dos|das|com|mostrando|representando|sobre|em)\s+\S/.test(t))return true;
 return /^(?:crie|cria|gere|gera|desenhe|ilustre)\s+(?:uma?\s+)(?:mulher|homem|pessoa|menina|menino|cachorro|gato|paisagem|flor|personagem|logo|logotipo|cenario|avatar|imagem|foto|ilustracao|desenho|retrato)\b/.test(t);
}
export function expandImageFollowup(message,previous){
 const t=normalize(message);
 if(!previous||!t||t.length>100||!(/^(?:(?:agora|coloque|deixe|faca|faz|quero|com|mais|menos)\s+)*(?:correndo|sorrindo|andando|sentado|sentada|em pe|pulando|dancando|de lado|de frente|de costas|realista|cartoon|preto e branco|em 3d|estilo anime|fundo [a-z ]+)(?:[.!]?)$/.test(t)))return null;
 return ('Crie uma imagem com base nesta descrição: '+previous.replace(/^(?:Crie uma imagem com base nesta descrição: )/i,'')+'. Alteração solicitada: '+String(message).trim()).slice(0,1800);
}

// Explicit photo edits also work when the user doesn't say "gere uma imagem".
export function referenceEditRequest(message){
 const t=normalize(message).replace(/^(?:(?:por favor|agora|depois|pode|consegue|quero que voce)[, ]+)+/,'');
 if(/\b(?:video|clipe|animacao|pdf|documento|planilha|tutorial)\b/.test(t))return false;
 return isImageRequest(t)||/^(?:edite|editar|retoque|retocar|recrie|colora|colorir|restaure|restaurar|transforme|transformar|estilize|recorte|recortar|melhore|melhorar|remova|remover|troque|trocar|mude|mudar|substitua|altere|coloque|adicione|deixe|aplique)\b/.test(t)||/^(?:use|utilize|usando|com base|a partir)\b.{0,180}\b(?:crie|criar|gere|gerar|faca|fazer)\b.{0,30}\b(?:foto|imagem|retrato|ilustracao)\b/.test(t);
}
export function usesPreviousPhoto(message){
 const t=normalize(message);
 if(/\b(?:sem (?:usar )?(?:a |essa |esta )?(?:foto|imagem|referencia)|(?:apenas|so) (?:pelo |por )?texto|ignor(?:e|ar) (?:a |essa |esta )?(?:foto|imagem))\b/.test(t))return false;
 return /\b(?:(?:essa|esta|nessa|nesta|dessa|desta|naquela|daquela|mesma|minha|ultima) (?:foto|imagem|pessoa|roupa|personagem|aparencia)|(?:foto|imagem|fotografia) (?:anexada|enviada|anterior|original|acima|que (?:eu )?(?:enviei|mandei))|mesmo (?:rosto|objeto|personagem|animal)|(?:com|usando|anime|movimente|faca) (?:ela|ele)|del[ae]|nel[ae])\b/.test(t)||
 /^(?:e |agora )?(?:a cor|o fundo|a roupa|qual (?:a |e a )?cor|anime(?:-a|-o)?|anime isso)[?!. ]*$/.test(t)||/^(?:e |agora )?(?:o que (?:ela|ele) (?:usa|veste)|mostre (?:ela|ele))\b/.test(t)||
 (!isImageRequest(t)&&referenceEditRequest(t)&&/\b(?:fundo|cenario|roupa|rosto|cabelo|estilo|foto|retrato|imagem|iluminacao|cor|nitidez|resolucao|preto e branco)\b/.test(t));
}
