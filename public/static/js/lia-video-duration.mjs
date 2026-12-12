// Shared limits from the public LTX-Video Space; no quota circumvention.
export const MIN_VIDEO_SECONDS=0.3,MAX_VIDEO_SECONDS=8.5,DEFAULT_VIDEO_SECONDS=6,SPORTS_VIDEO_SECONDS=5,SHORT_TEXT_VIDEO_SECONDS=4;
export function validVideoDuration(n){return typeof n==='number'&&Number.isFinite(n)&&n>=MIN_VIDEO_SECONDS&&n<=MAX_VIDEO_SECONDS&&Math.abs(n*10-Math.round(n*10))<1e-7;}
export function videoDurationRequest(prompt,fallback=DEFAULT_VIDEO_SECONDS){
 const text=String(prompt).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const words={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,quinze:15,trinta:30,sessenta:60};
 const matches=[...text.matchAll(/\b(\d+(?:[.,]\d+)?|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|trinta|sessenta)\s*(segundos?|secs?|s|minutos?|mins?)\b/g)];
 const minute=matches.find(m=>m[2].startsWith('min')),second=matches.find(m=>!m[2].startsWith('min'));
 const amount=m=>m?(words[m[1]]??Number(m[1].replace(',','.'))):0;
 const wanted=matches.length?amount(minute)*60+amount(second):/\b(?:long[oa]s?|comprid[oa]s?|mais tempo|maior duracao)\b/.test(text)?MAX_VIDEO_SECONDS:fallback;
 return {seconds:Math.max(MIN_VIDEO_SECONDS,Math.min(MAX_VIDEO_SECONDS,Math.round(wanted*10)/10)),requested:wanted,limited:wanted>MAX_VIDEO_SECONDS||wanted<MIN_VIDEO_SECONDS};
}
