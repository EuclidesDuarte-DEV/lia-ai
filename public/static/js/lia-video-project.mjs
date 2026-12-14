import {MAX_VIDEO_SECONDS,MIN_VIDEO_SECONDS,SPORTS_VIDEO_SECONDS,SHORT_TEXT_VIDEO_SECONDS,videoDurationRequest} from './lia-video-duration.mjs';
export const MAX_PROJECT_SECONDS=120;
export const MAX_PROJECT_SCENES=Math.ceil(MAX_PROJECT_SECONDS/MAX_VIDEO_SECONDS);
// Recognize a final video deliverable after intermediate research/image steps.
export function stagedVideoRequest(message){
 const s=String(message||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 if(!/^(?:(?:oi|ola|lia|por favor|agora)[,!: ]+)*(?:pesquise|pesquisar|busque|procure|consulte|verifique|use|utilize|considere|primeiro|crie|gere|faca|produza|monte|prepare)\b/.test(s))return false;
 const clauses=s.split(/[.!?;\n]+|,\s+(?=(?:depois|entao|agora|em seguida|anime|transforme|gere|crie)\b)/);
 return clauses.some(raw=>{
  const clause=raw.trim().replace(/^(?:(?:e|depois|entao|agora|em seguida|por fim|finalmente|se estiver corret[ao]|se a cena estiver correta)\s*[,]?\s+)+/,'');
  if(/^(?:nao|nunca|sem|evite|como|explique|analise|resuma|descreva|pesquise)\b/.test(clause))return false;
  return /^(?:anime|animar|transforme|converta|movimente)\s+.{1,130}\bem\s+(?:um[a]?\s+)?(?:video|clipe|animacao)\b/.test(clause)||
   /^(?:crie|criar|gere|gerar|faca|fazer|produza|produzir|monte)\s+(?:um[a]?\s+)?(?:video|clipe|animacao)\b/.test(clause)||
   /^(?:primeiro\s+)?(?:crie|gere|faca|prepare|monte)\b.{1,500}\b(?:e depois|depois|em seguida|e entao)\s+(?:(?:anime|transforme|converta)\s+.{1,130}\bem\s+|(?:crie|gere|faca|produza)\s+)(?:um[a]?\s+)?(?:video|clipe|animacao)\b/.test(clause);
 });
}
export function referenceVideoRequest(message,hasReference=true){
 const s=String(message).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/^(?:(?:oi|ola|lia|por favor|agora)[,!: ]+)+/,'');
 if(!s||/^(?:como|explique|analise|resuma|descreva|leia|qual|por que|o que|ensine|mostre como|nao)\b/.test(s))return false;
 if(/\b(?:codigo|script|algoritmo|python|javascript|pdf|docx|planilha|tutorial|roteiro)\b/.test(s)||/^(?:(?:voce|a lia)\s+)?(?:pode|consegue|sabe)\s+(?:me\s+)?(?:gerar|criar|fazer)\s+(?:um\s+)?(?:video|clipe|animacao)[?!. ]*$/.test(s)&&!hasReference)return false;
 if(stagedVideoRequest(s))return true;
 if(/^(?:crie|cria|gere|gera|faca|faz|quero|preciso|produza|monte|me mande|me envie)\s+(?:(?:um|uma|o|a)\s+)?(?:resumo|analise|descricao|legenda|transcricao|critica|avaliacao|imagem|foto)\b/.test(s))return false;
 if(hasReference&&/^(?:(?:pode|consegue|quero que voce)\s+)?(?:anime|animar|movimente|movimentar|de vida a|dar vida a)\b.{0,80}\b(?:foto|imagem|anexo|pessoa|jogador|retrato)\b/.test(s))return true;
 if(hasReference&&/^(?:transforme|transformar|converta)\b.{0,110}\bem (?:um[a]? )?(?:video|clipe|animacao)\b/.test(s))return true;
 if(hasReference&&/^(?:anime|movimente)(?:[- ](?:a|o|ela|ele|isso))?[.! ]*$/.test(s))return true;
 if(/^(?:um\s+|uma\s+)?(?:video|clipe|animacao)\b/.test(s))return true;
 // Research is a preparation step, not the final action, when an explicit
 // subsequent creation command is present. Keep the original subject text.
 if(/^(?:pesquise|pesquisar|busque|procure|consulte|verifique)\b/.test(s)&&/(?:[.!?;,\n]\s*|\s+(?:e|depois|em seguida|para)\s+)(?:(?:e|depois|entao|agora|em seguida)\s+)*(?:crie|criar|gere|gerar|faca|fazer|produza|produzir|monte|quero)\s+(?:um[a]?\s+)?(?:video|videos|clipe|animacao)\b/.test(s))return true;
 // A reference instruction may precede the actual video request. Match the
 // later explicit creation clause, not questions or requests to analyze video.
 if(/^(?:use|utilize|pegue|considere|preserve|mantenha|com|a partir d[ae])\b/.test(s)&&/\b(?:foto|imagem|fotografia|referencia|anexo)\b/.test(s)&&/(?:[.!?;\n]\s*|,\s*|\s+e\s+|\s+para\s+)(?:(?:depois|entao|agora)\s+)?(?:crie|criar|gere|gerar|faca|fazer|produza|produzir|monte|quero)\s+(?:um[a]?\s+)?(?:video|clipe|animacao)\b/.test(s))return true;
 return /^(?:(?:voce|a lia)\s+)?(?:(?:pode|consegue|poderia|queria|gostaria de|quero que voce|me)\s+)?(?:me\s+)?(?:crie|cria|criar|gere|gera|gerar|faca|faz|fazer|produza|produzir|quero|preciso(?: de)?|monte|montar|mande|envie)\b.{0,85}\b(?:video|videos|clipe|animacao)\b/.test(s);
}
export function projectDuration(prompt,fallback){
 const p=videoDurationRequest(prompt,fallback);
 const value=Math.max(MIN_VIDEO_SECONDS,Math.min(MAX_PROJECT_SECONDS,Math.round(p.requested*10)/10));
 return {seconds:value,limited:p.requested>MAX_PROJECT_SECONDS||p.requested<MIN_VIDEO_SECONDS};
}
export function splitScenes(seconds){
 if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<MIN_VIDEO_SECONDS||seconds>MAX_PROJECT_SECONDS||Math.abs(seconds*10-Math.round(seconds*10))>1e-7)throw Error('Duração total inválida.');
 const ticks=Math.round(seconds*10),count=Math.ceil(ticks/(MAX_VIDEO_SECONDS*10)),base=Math.floor(ticks/count),extra=ticks%count;
 return Array.from({length:count},(_,i)=>(base+(i<extra?1:0))/10);
}
export function scenePrompt(prompt,index,count,style='original'){
 const mode={cinematic:' Cinematic camera and natural lighting, preserving the requested subject and style.',sports:' Sports camera tracking, realistic movement and ball control where relevant.',original:''}[style]||'';
 if(count===1)return (String(prompt)+(style==='sports'?'':mode)).slice(0,1500);
 const stage=index===0?'Begin the requested action naturally.':index===count-1?'Continue and complete the requested action naturally.':'Continue the requested action without restarting it.';
 return String(prompt).slice(0,1120)+'\nScene '+(index+1)+' of '+count+'. '+stage+' Keep the same setting, subject, clothing, camera direction and visual style across scenes.'+mode;
}

export function cameraOnlyRequest(prompt){
 const s=String(prompt).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 if(/\b(?:sem|nao|evite|without|no)\b.{0,22}\b(?:zoom|ken burns|movimento de camera)\b/.test(s))return false;
 return /\b(?:apenas|somente|so)\s+(?:um\s+)?(?:zoom|efeito ken burns|movimento de camera)\b/.test(s)||/^(?:(?:faca|crie|gere|quero|aplique|adicione|coloque)\s+(?:um\s+)?(?:video\s+(?:com|de)\s+)?(?:um\s+)?)?(?:zoom|efeito ken burns|movimento de camera sobre (?:uma )?(?:foto|imagem) estatica)\b/.test(s);
}

export function referenceAspect(width,height){
 const ratio=width/height;
 return ratio>1.2?'landscape':ratio<0.83?'portrait':'square';
}
export function automaticVideoOptions(prompt,{hasReference=false}={}){
 const s=String(prompt).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const aspect=/\b(?:vertical|retrato|reels|stories|tiktok|9:16)\b/.test(s)?'portrait':/\b(?:quadrad[oa]|1:1)\b/.test(s)?'square':'landscape';
 const style=/\b(?:dribl\w*|zagueir\w*|futebol|esportiv\w*)\b/.test(s)?'sports':/cinematogr/.test(s)?'cinematic':'original';
 const quality=/\b(?:qualidade rapida|modo rapido|baixa resolucao)\b/.test(s)?'fast':/\b(?:hd|full hd|4k|qualidade maxima|maxima qualidade|alta resolucao|720p|1080p)\b/.test(s)?'hd':/\b(?:qualidade alta|modo padrao)\b/.test(s)?'quality':'quality';
 const plan=projectDuration(prompt,hasReference?SPORTS_VIDEO_SECONDS:style==='sports'?SPORTS_VIDEO_SECONDS:SHORT_TEXT_VIDEO_SECONDS);
 return {...plan,aspect,quality,style,separateScenes:/\b(?:sem continuidade|cenas separadas|cenas independentes)\b/.test(s),continuity:/\b(?:continuidade|continuar a cena|mesma cena)\b/.test(s)&&!/\b(?:sem|nao)\s+continuidade\b/.test(s),textOnly:/\b(?:sem (?:usar )?(?:a )?foto|sem (?:usar )?(?:a )?imagem|apenas (?:pelo |por )?texto|so (?:pelo |por )?texto|ignorar (?:a )?foto)\b/.test(s)};
}

export function requiresAttachedPhoto(prompt){
 const s=String(prompt).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(automaticVideoOptions(prompt).textOnly)return false;
 return /\b(?:foto|fotografia|imagem)\s+(?:anexad[ao]|enviad[ao]|acima|que (?:eu )?(?:enviei|mandei|anexei))\b/.test(s)||/\b(?:d[aeo]|ness[ae]|dess[ae]|est[ae])\s+(?:foto|fotografia|imagem)\b/.test(s)||/\b(?:anime|animar|movimente|movimentar)\s+(?:essa|esta|a|minha)\s+(?:foto|imagem|fotografia)\b/.test(s);
}

// Ordinary motion requests use the original photograph. A separate editor is
// necessary only when the user explicitly requests a change to the starting image.
export function needsOpeningFrame(prompt){
 const s=String(prompt).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 // Framing, clothing and location described for the resulting video are not
 // commands to edit the input image. Only an affirmative edit instruction
 // triggers the separate image editor.
 const clauses=s.split(/[.!?;,\n]+|\b(?:mas|porem|contudo|entretanto)\b/);
 const edit=/\b(?:troque|mude|altere|substitua|edite|recomponha|refaca|remova|adicione|recorte|amplie)\b[^.!?;,\n]{0,40}\b(?:fundo|cenario|roupa|uniforme|enquadramento|foto|imagem|quadro inicial)\b/;
 const explicitScene=/\b(?:coloque|insira)\b[^.!?;,\n]{0,50}\b(?:novo cenario|outro cenario|outro lugar|outra roupa|outro uniforme)\b/;
 for(const clause of clauses){
  const match=edit.exec(clause)||explicitScene.exec(clause);
  if(!match)continue;
  if(/\b(?:nao|nunca|sem|evite|dispense|pule)\b[^.!?;,\n]*$/.test(clause.slice(0,match.index)))continue;
  // A direct-reference instruction cannot authorize a preceding optional
  // edit implicitly; the explicit edit verb above is still required.
  return true;
 }
 return false;
}
export function canContinueWithOriginalFrame(code){
 return ['FRAME_PROVIDER_CAPACITY','FRAME_PROVIDER_ERROR','FRAME_PROVIDER_INPUT','FRAME_INVALID','FRAME_TOO_LARGE','FRAME_REFERENCE_DIMENSIONS','FRAME_COMPOSITION','FRAME_QUOTA'].includes(code);
}


// Resolve explicit plural references from the current conversation, not another chat.
// Only user-declared names are carried into the external video prompt, never full history.
export function resolveVideoSubjects(prompt,history=[]){
 const original=String(prompt);
 if(!/\b(?:deles|delas|eles|elas)\b/i.test(original))return {prompt:original,resolved:true};
 // If the current request already names the researched subjects, its
 // plural pronoun is self-contained and must not be overwritten by old history.
 if(/^\s*(?:pesquise|pesquisar|busque|procure|consulte|verifique)\s+[^.!?;\n]{3,300}(?:[.!?;\n]|\s+(?:e|depois|em seguida)\s+)\s*(?:(?:e|depois|ent[aã]o|agora|em seguida)\s+)*(?:crie|gere|fa[cç]a|produza|monte)\s+(?:um[a]?\s+)?(?:v[ií]deo|clipe|anima[cç][aã]o)\b/i.test(original))return {prompt:original,resolved:true};
 const group=history.slice(-24).reverse().filter(t=>t?.role==='user').map(t=>String(t.content||'').split(/\r?\n/)[0].trim()).map(t=>t.match(/^(?:esses|estes|aqueles|essas|estas|aquelas|eles|elas)\s+s[aã]o\s+(?:os|as|uns|umas)\s+([\p{L}\p{N}][\p{L}\p{N} .'-]{0,79})[.!]?$/iu)).find(Boolean);
 if(!group)return {prompt:original,resolved:false};
 const name=group[1].replace(/[. ]+$/,'');
 const expanded=original.replace(/\b(deles|delas|eles|elas)\b/gi,(_,pronoun)=>({deles:'dos ',delas:'das ',eles:'os ',elas:'as '}[pronoun.toLowerCase()]+name));
 return {prompt:expanded,resolved:true};
}
