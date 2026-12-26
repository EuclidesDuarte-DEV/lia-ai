import {composeOpeningFrame,FRAME_EDITOR} from './media-quality.mjs';

const BACKUP_EDITOR='@cf/black-forest-labs/flux-2-klein-4b';
const MAX_FRAME_BYTES=1200000;
const MAX_BASE64_LENGTH=4*Math.ceil(MAX_FRAME_BYTES/3);

export function imageType(bytes){
 if(bytes.length>=8&&bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)return 'png';
 if(bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217)return 'jpeg';
 return null;
}

// Read only image headers; Workers do not have a browser image decoder.
export function referenceDimensions(bytes,type){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(type==='png'){
  if(bytes.length<24||view.getUint32(12)!==0x49484452)return null;
  return {width:view.getUint32(16),height:view.getUint32(20)};
 }
 for(let i=2;i+4<=bytes.length;){
  if(bytes[i++]!==255)return null;
  while(bytes[i]===255)i++;
  const marker=bytes[i++];
  if(i+2>bytes.length||marker===0xda||marker===0xd9)return null;
  const length=view.getUint16(i);
  if(length<2||i+length>bytes.length)return null;
  if(marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker)){
   if(length<8)return null;
   return {width:view.getUint16(i+5),height:view.getUint16(i+3)};
  }
  i+=length;
 }
 return null;
}

function providerFailure(error){
 const message=String(error?.message||'').slice(0,500);
 const number=Number(error?.code??error?.errors?.[0]?.code);
 const code=Number.isInteger(number)&&number>=1000&&number<=9999?number:Number(message.match(/(?:^|\b(?:code|error)[: ]+)([345]\d{3})\b/i)?.[1])||null;
 const status=Number(error?.status??error?.statusCode);
 let reason='FRAME_PROVIDER_ERROR';
 if(code===3040||/capacity temporarily exceeded|overloaded/i.test(message))reason='FRAME_PROVIDER_CAPACITY';
 else if(status===429||code===3036||/quota|rate.limit|neuron/i.test(message))reason='FRAME_QUOTA';
 else if(/safety|moderation|content policy|content filter|prohibited|flagged|nsfw/i.test(message))reason='FRAME_CONTENT';
 else if([401,402,403].includes(status)||[3041,5016,5018,5035].includes(code)||/unauthori[sz]ed|permission|plan required|requires.*paid|not allowed to access/i.test(message))reason='FRAME_PROVIDER_ACCESS';
 else if(error?.name==='TimeoutError'||code===3007||message==='FRAME_TIMEOUT'||/deadline|timeout|timed out/i.test(message))reason='FRAME_TIMEOUT';
 else if(message==='FRAME_INVALID'||message==='FRAME_TOO_LARGE')reason=message;
 else if(status===400||status===422||/model input is not valid|missing required input|validation|invalid (?:input|image|multipart|dimensions)|unprocessable|unsupported (?:file|image)/i.test(message))reason='FRAME_PROVIDER_INPUT';
 else if(code===3030)reason='FRAME_PROVIDER_REJECTED';
 return {reason,provider_code:code,provider_status:status>=400&&status<=599?status:null};
}

function validateFrame(image){
 const payload=image.replace(/^data:image\/(?:png|jpeg);base64,/i,'').replace(/\s/g,'');
 if(payload.length>MAX_BASE64_LENGTH)throw Error('FRAME_TOO_LARGE');
 let bytes;
 try{bytes=Uint8Array.from(atob(payload),c=>c.charCodeAt(0));}catch{throw Error('FRAME_INVALID');}
 if(bytes.length>MAX_FRAME_BYTES)throw Error('FRAME_TOO_LARGE');
 const format=imageType(bytes);
 const dimensions=format&&referenceDimensions(bytes,format);
 if(!dimensions?.width||!dimensions?.height)throw Error('FRAME_INVALID');
 return {payload,format};
}

export async function renderOpeningFrame(ai,prompt,reference,aspect,planned,{signal,purpose='video',models=[FRAME_EDITOR,BACKUP_EDITOR]}={}){
 const attempts=[];
 for(const model of models){
  signal?.throwIfAborted();
  let timeout;
  try{
   const output=await Promise.race([
    composeOpeningFrame(ai,prompt,reference,aspect,planned,model,purpose),
    new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('FRAME_TIMEOUT')),35000);})
   ]);
   signal?.throwIfAborted();
   return {...validateFrame(output),model,attempts};
  }catch(error){
   signal?.throwIfAborted();
   const failure=providerFailure(error);
   attempts.push({model,...failure});
   // Access restrictions, moderation, quota and an unfinished call are terminal.
   if(['FRAME_QUOTA','FRAME_CONTENT','FRAME_PROVIDER_ACCESS','FRAME_TIMEOUT','FRAME_PROVIDER_REJECTED'].includes(failure.reason))break;
  }finally{
   clearTimeout(timeout);
  }
 }
 return {attempts};
}
