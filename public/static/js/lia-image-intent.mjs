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
