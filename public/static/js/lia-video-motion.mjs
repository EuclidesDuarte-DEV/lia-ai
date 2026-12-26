// Local, heuristic motion QA. It cannot identify faces, people or whether a requested action occurred.
// Compare the full overlap at each candidate camera transform. Compensate
// exposure shifts before counting pixels, including action near the border.
const size=32;
function error(a,b,scale=1,dx=0,dy=0){
 const c=(size-1)/2;
 let n=0,sum=0;
 for(let y=0;y<size;y++){
  const yy=Math.round((y-c)*scale+c+dy);
  if(yy<0||yy>=size)continue;
  for(let x=0;x<size;x++){
   const xx=Math.round((x-c)*scale+c+dx);
   if(xx<0||xx>=size)continue;
   const v=a[y*size+x]-b[yy*size+xx];
   differences[n++]=v;sum+=v;
  }
 }
 if(n<512)return 255;
 const offset=sum/n;
 let total=0;
 for(let j=0;j<n;j++)total+=Math.abs(differences[j]-offset);
 return total/n;
}
const differences=new Int16Array(size*size);
export function classifyVideoMotion(frames){
 if(!Array.isArray(frames)||frames.length<3||frames.some(f=>f?.length!==size*size))return 'unknown';
 let moving=0,camera=0;
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i],base=error(a,b);
  if(base<3.5)continue;
  let best=base;
  for(const scale of [1,0.9,1.1,0.8,1.2]){
   for(let dx=-4;dx<=4;dx++)for(let dy=-4;dy<=4;dy++){
    if(scale===1&&!dx&&!dy)continue;
    best=Math.min(best,error(a,b,scale,dx,dy));
   }
   if(best<1)break;
  }
  if(best<5&&best/base<0.43)camera++;
  else moving++;
 }
 // One hard cut between frozen takes is not sustained action.
 const sustained=Math.max(2,Math.ceil((frames.length-1)/3));
 if(moving>=sustained)return 'motion';
 return camera>=sustained?'camera':'low';
}
function waitFor(video,event){
 return new Promise((resolve,reject)=>{
  let timer;const clean=()=>{clearTimeout(timer);video.removeEventListener(event,done);video.removeEventListener('error',fail);};
  const done=()=>{clean();resolve();},fail=()=>{clean();reject(Error('video unavailable'));};
  video.addEventListener(event,done,{once:true});video.addEventListener('error',fail,{once:true});timer=setTimeout(fail,9000);
 });
}
export async function inspectVideoMotion(url){
 if(typeof document==='undefined')return 'unknown';
 const video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';
 try{
  const loaded=waitFor(video,'loadeddata');video.src=url;video.load();await loaded;
  if(!Number.isFinite(video.duration)||video.duration<0.5)return 'unknown';
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return 'unknown';
  const frames=[];
  for(const fraction of [0.04,0.19,0.34,0.50,0.66,0.81,0.96]){
   const target=video.duration*fraction;if(Math.abs(video.currentTime-target)>0.02){const seek=waitFor(video,'seeked');video.currentTime=target;await seek;}
   ctx.drawImage(video,0,0,size,size);const data=ctx.getImageData(0,0,size,size).data,gray=new Uint8Array(size*size);
   for(let i=0;i<gray.length;i++)gray[i]=Math.round(data[i*4]*0.299+data[i*4+1]*0.587+data[i*4+2]*0.114);
   frames.push(gray);
  }
  return classifyVideoMotion(frames);
 }catch{return 'unknown';}finally{video.removeAttribute('src');video.load();}
}

// A generated file can be a valid MP4 but contain no meaningful action.
export function videoMotionAssessment(result,allowsCameraOnly=false){
 if(result==='motion')return {accepted:true,verified:true};
 if(result==='camera'&&allowsCameraOnly)return {accepted:true,verified:true};
 if(result==='low'||result==='camera')return {accepted:false,verified:true,code:'VIDEO_INSUFFICIENT_MOTION'};
 return {accepted:true,verified:false};
}
