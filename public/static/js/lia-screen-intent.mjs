// This is a local routing decision. A shared display alone is not permission
// to attach a screenshot to every message.
function words(text){
 return String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,' ').trim().replace(/\bvc\b/g,'voce').replace(/\bq\b/g,'que')
  .replace(/\b(?:to|tou|toh)\b/g,'estou').replace(/\bta\b/g,'esta').replace(/\bpag\b/g,'pagina')
  .replace(/(?: (?:lia|por favor|pra mim))+$/,'');
}
function declined(s){
 return /\b(?:nao|nunca|sem) (?:(?:quero|precisa|preciso|pode|deve|deixe|de|que|voce|me) ){0,5}(?:olh[ae]r?|vej[ao]|ver|analis[ae]r?|ler|lei[ao]|observ[ae]r?|us[ae]r?|compartilh[ae]r?|captur[ae]r?|mand[ae]r?|envi[ae]r?|grav[ae]r?|acess[ae]r?|mostr[ae]r? (?:a |minha |a minha )?tela)\b/.test(s)
  || /\b(?:sem (?:a |o )?(?:captura|print|compartilhamento)|(?:so|apenas) (?:por |em )?texto)\b/.test(s);
}
export function declinesScreen(text){return declined(words(text));}

const target='(?:pagina|site|aba|guia|janela|aplicativo|app|programa|plataforma|portal|tela|url|dominio|navegador)';
const identify=new RegExp('\\b(?:qual|que) (?:e )?(?:[oa] )?(?:(?:nome|titulo|url|dominio|endereco) d[oa] )?'+target+'\\b(.*)$');
const pointAt=new RegExp('\\b(?:identifica|identifique|reconhece|qual(?: e)?|diga|mostr[ae]|leia)(?: [oa])? (?:nome |titulo |url |endereco |dominio )?(?:dess[ae]|dest[ae]|ess[ae]|est[ae]) '+target+'\\b');
const viewing=new RegExp('\\b(?:ver|vendo|identificar|entender|reconhecer|sabe|saber) (?:[oa] )?'+target+' (?:em )?que (?:eu )?estou\\b');
const inverted=new RegExp('\\b(?:estou|estamos|entrei) (?:agora )?em (?:que|qual) '+target+'(?: agora)?$');

function unrelated(s){
 if(/\b(?:(?:minha|essa|esta|nesta|nessa|na) (?:tela|aba|janela)|(?:tela|aba|janela) (?:compartilhada|autorizada))\b/.test(s))return false;
 return /\b(?:livro|apostila|capitulo|revista|pdf)\b/.test(s)&&!/\b(?:tela|aba|janela)\b/.test(s)
  || /\b(?:traduza|traduzir|exemplo de pergunta|como (?:saber|descobrir|detectar|verificar) (?:em )?(?:que|qual)|estou (?:criando|desenvolvendo|programando|construindo)|(?:crie|escreva|faca) (?:um )?(?:codigo|script|programa))\b/.test(s);
}

// Require a browser target and a current-view reference. "Qual site você
// recomenda?" and "Onde estou?" have no reason to transmit screen pixels.
function currentView(s){
 const query=identify.exec(s);
 if(query){
  const tail=query[1].trim();
  if(/^(?:voce acha que |em que |que |na qual |no qual |onde )?(?:eu |a gente )?(?:estou|estamos|me encontro|abri|acessei|entrei|tenho abert[oa])\b/.test(tail))return true;
  if(/^(?:que )?(?:voce )?(?:consegue ver|pode ver|esta vendo|ve|enxerga)\b/.test(tail))return true;
  if(/^(?:e |seria |e que e )?(?:esse|essa|este|esta|isso|aqui|agora|atual|ativ[oa]|abert[oa])(?: (?:ai|aqui|agora|mesmo|na tela|no navegador|no chrome))*$/.test(tail))return true;
  if(/^(?:que )?(?:(?:esta|ficou|tenho) )?(?:abert[oa]|ativ[oa]|visivel|aparece|aparecendo|apareceu|sendo exibid[oa]|na (?:minha )?tela|no (?:meu )?navegador|em uso|em primeiro plano)\b/.test(tail))return true;
 }
 return inverted.test(s)||pointAt.test(s)||viewing.test(s)
  || /\b(?:onde|aonde) (?:eu )?(?:estou|estamos) (?:agora )?(?:no (?:navegador|chrome|site)|na (?:web|internet|pagina)|navegando)\b/.test(s)
  || /\b(?:ver|vendo|enxerga) (?:a |o )?(?:minha pagina|meu navegador|site atual)\b/.test(s)
  || (/\b(?:mudei|troquei) de (?:pagina|site|aba|guia|janela|app|aplicativo)\b/.test(s)&&/\b(?:viu|percebeu|qual|agora|ve|identificar)\b/.test(s));
}
export function currentPageQuestion(text){
 const s=words(text);
 return !declined(s)&&!unrelated(s)&&currentView(s);
}

export function screenQuestion(text,{sharing=true}={}){
 const s=words(text);
 if(declined(s)||unrelated(s))return false;
 if(currentView(s))return true;
 if(/^(?:lia[, ]+)?(?:(?:voce )?(?:conseguiu )?(?:perceber|percebeu|viu) que (?:eu )?(?:mudei|troquei) de (?:aba|app|aplicativo|janela)|o que (?:voce )?esta vendo agora)\b/.test(s))return true;
 if(sharing&&/^(?:lia[, ]+)?(?:o que significa (?:esse|este) erro|(?:me )?ajud[ae] (?:a )?preencher (?:esse|este) formulario|(?:me )?explique (?:essa|esta) pagina)\b/.test(s))return true;
 if(sharing&&/^(?:lia[, ]+)?(?:onde (?:eu )?preciso clicar|o que (?:eu )?estou vendo agora|(?:me )?ajud[ae] (?:a |aqui )?preencher (?:este|esse) formulario|(?:me )?(?:explic[aer]+|analis[aer]+) (?:esse|este) (?:erro|codigo))\b/.test(s))return true;
 if(/^(?:lia[, ]+)?(?:onde (?:eu )?clic[oar]|o que (?:voce )?(?:esta vendo|ve|aparece|apareceu)|o que (?:eu )?faco agora|qual (?:e )?o proximo passo)\b/.test(s))return true;
 return /\b(?:tela|aba|janela|pagina)\b/.test(s)&&/\b(?:minha|essa|esta|nessa|nesta|aqui|outra|compartilhad[ao]|na tela|da tela|na aba|da aba)\b/.test(s)&&/\b(?:olh\w*|vej\w*|ver|analis\w*|lei[ao]|leia|observ\w*|mostr\w*|ajud\w*|explic\w*|o que|qual|como|onde|consegue|esta|tem)\b/.test(s);
}
