// Real text-to-video is explicitly opt-in and OFF by default. No paid call
// unless the operator enables it and the authorized account confirms the cost.
export const VIDEO_MODEL='black-forest-labs/flux-3-video';
export const videoEnabled=e=>e.LIA_PAID_VIDEO_ENABLED==='true'&&e.CLOUD_AI_ENABLED==='true'&&typeof e.AI?.run==='function'&&e.LIA_PREVIEW!=='true';
export async function generatePaidVideo(e,prompt){
 const data=await e.AI.run(VIDEO_MODEL,{mode:'t2v',prompt,resolution:'hd',duration:5,generate_audio:true});
 if(data?.state!=='Completed')throw Error('VIDEO_NOT_COMPLETED');
 const u=new URL(data.result?.video||'');if(u.protocol!=='https:'||u.username||u.password)throw Error('VIDEO_URL');
 return u.href;
}
