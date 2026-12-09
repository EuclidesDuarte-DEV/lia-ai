import {validVideoDuration,MAX_VIDEO_SECONDS,MIN_VIDEO_SECONDS,videoDurationRequest} from './lia-video-duration.mjs';
export const MAX_PROJECT_SECONDS=60;
export function referenceVideoRequest(message){
 const s=String(message).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 if(/^(?:como|explique|analise|resuma|descreva|leia|qual|por que|o que)\b/.test(s)||/\b(?:codigo|script|algoritmo|python|javascript|pdf|docx|planilha|tutorial|roteiro)\b/.test(s))return false;
 return /^(?:um\s+)?(?:video|clipe|animacao)\b/.test(s)||/\b(?:anime|animar|transforme|transformar|movimente|de vida a)\b.{0,60}\b(?:foto|imagem|anexo|pessoa|jogador)\b/.test(s)||(/\b(?:crie|cria|criar|gere|gera|gerar|faca|faz|fazer|produza|quero|preciso|monte)\b/.test(s)&&/\b(?:video|videos|clipe|animacao)\b/.test(s));
}
export function projectDuration(prompt){
 const p=videoDurationRequest(prompt);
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
 if(count===1)return (String(prompt)+mode).slice(0,1500);
 const stage=index===0?'Begin the requested action naturally.':index===count-1?'Continue and complete the requested action naturally.':'Continue the requested action without restarting it.';
 return String(prompt).slice(0,1120)+'\nScene '+(index+1)+' of '+count+'. '+stage+' Keep the same setting, subject, clothing, camera direction and visual style across scenes.'+mode;
}
