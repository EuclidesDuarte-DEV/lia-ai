// Conservative consistency checks for common substitutions in planner output.
// Discard an incompatible translation, retain the user's original description.
import {clean} from './neural.mjs';
const groups=[
 'cachorr[oa]s?|caes|cao|cadela|dogs?|pupp(?:y|ies)|canines?',
 'gat[oa]s?|cats?|kittens?|felines?', 'cavalos?|horses?|pony',
 'passaros?|aves?|birds?', 'peixes?|fish', 'coelhos?|rabbits?|bunnies',
 'barcos?|navios?|veleiros?|botes?|boats?|ships?|sailboats?',
 'raposas?|fox(?:es)?', 'lobos?|wolf|wolves', 'ondas?|waves?',
 'automoveis|automovel|cupes?|coupes?|carros?|veiculos?|cars?|vehicles?|automobiles?', 'bicicletas?|bikes?|bicycles?',
 'motos?|motocicletas?|motorcycles?', 'avioes|aviao|airplanes?|planes?',
 'robos?|robots?', 'bolas?|esferas?|balls?|spheres?',
 'pessoas?|human[oa]s?|homens|homem|mulheres|mulher|criancas?|meninos?|meninas?|jogador(?:a|es)?|person|people|humans?|men|women|man|woman|children|child|girls?|boys?|players?|runners?'
];
const names=groups.map(words=>new RegExp('\\b(?:'+words+')\\b'));
const excluded=groups.map(words=>new RegExp('\\b(?:sem|nenhum[a]?|nao (?:incluir|coloque|inclua|adicione|quero|mostrar|mostre)|without|no|exclude) (?:(?:um|uma|nenhum|nenhuma|qualquer|a|any|an|the|outr[oa]s?) )?(?:'+words+')\\b'));
const counts={dois:2,duas:2,two:2,tres:3,three:3,quatro:4,four:4,cinco:5,five:5};
const quantities=groups.map(words=>new RegExp('\\b('+Object.keys(counts).join('|')+'|[2-9]) (?:'+words+')\\b'));
export function compatibleScene(prompt,description,{reference=false}={}){
 const s=clean(prompt),proposed=clean(description);
 const present=names.map((re,i)=>re.test(s)&&!excluded[i].test(s));
 const seen=names.map((re,i)=>re.test(proposed)&&!excluded[i].test(proposed));
 if(seen.some((yes,i)=>yes&&excluded[i].test(s)))return false;
 if(!reference&&present.some(Boolean)&&seen.some(Boolean)&&!present.some((yes,i)=>yes&&seen[i]))return false;
 for(const [i,re] of quantities.entries()){
  const a=re.exec(s)?.[1],b=re.exec(proposed)?.[1];
  if(a&&b&&(counts[a]||Number(a))!==(counts[b]||Number(b)))return false;
  if(a&&new RegExp('\\b(?:one|single|apenas um|only one) (?:'+groups[i]+')\\b').test(proposed))return false;
 }
 return true;
}
export function checkVisualDetails(request,result){
 const failures={subjects:'Os elementos principais estão diferentes.',count:'A quantidade de elementos está incorreta.',exclusions:'A cena inclui algo que foi excluído do pedido.',geometry:'Há objetos deformados ou fundidos.',continuity:'Elementos surgem ou desaparecem sem explicação.',anatomy:'Anatomia inconsistente.',framing:'Enquadramento incompleto.',setting:'O cenário está diferente.',action:'A ação solicitada não foi identificada.'};
 const missing=Object.keys(failures).filter(k=>result?.[k]==='mismatch');
 if(missing.length)return {verdict:'mismatch',reason:missing.map(k=>failures[k]).join(' ').slice(0,240)};
 if(result?.verdict!=='match')return null;
 const s=clean(request);
 if(quantities.some(re=>re.test(s))&&result.count!=='match')
  return {verdict:'unknown',reason:'Não consegui conferir a quantidade pedida.'};
 if(excluded.some(re=>re.test(s))&&result.exclusions!=='match')
  return {verdict:'unknown',reason:'Não consegui confirmar se todos os elementos excluídos ficaram fora da cena.'};
 if(result.geometry==='unknown'||result.continuity==='unknown'||result.subjects==='unknown')
  return {verdict:'unknown',reason:'A cena não tem evidências visuais suficientes para confirmar o resultado.'};
 return null;
}
