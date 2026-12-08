// Shared limits from the public LTX-Video Space; no quota circumvention.
export const MIN_VIDEO_SECONDS=0.3,MAX_VIDEO_SECONDS=8.5,DEFAULT_VIDEO_SECONDS=6;
export function validVideoDuration(n){return typeof n==='number'&&Number.isFinite(n)&&n>=MIN_VIDEO_SECONDS&&n<=MAX_VIDEO_SECONDS&&Math.abs(n*10-Math.round(n*10))<1e-7;}
export function videoDurationRequest(prompt){
 const text=String(prompt).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const match=text.match(/\b(\d+(?:[.,]\d+)?)\s*(segundos?|secs?|s|minutos?|mins?)\b/);
 const wanted=match?Number(match[1].replace(',','.'))*(match[2].startsWith('min')?60:1):/\b(?:long[oa]s?|comprid[oa]s?|mais tempo|maior duracao)\b/.test(text)?MAX_VIDEO_SECONDS:DEFAULT_VIDEO_SECONDS;
 return {seconds:Math.max(MIN_VIDEO_SECONDS,Math.min(MAX_VIDEO_SECONDS,Math.round(wanted*10)/10)),requested:wanted,limited:wanted>MAX_VIDEO_SECONDS||wanted<MIN_VIDEO_SECONDS};
}
