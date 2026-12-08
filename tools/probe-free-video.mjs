import {freeVideo,serveFreeVideo} from '../src/free-video.mjs';
try{
 const url=await freeVideo('A smiling adult person laughing naturally, shoulders and face moving, neutral daylight, continuous shot.',fetch,undefined,{onStage:s=>console.log('LIVE_VIDEO_STAGE',s)});
 console.log('LIVE_VIDEO_STAGE','download');
 const r=await serveFreeVideo(url,'bytes=0-65535');
 if(!r.ok)throw Error('VIDEO_DOWNLOAD_'+r.status);
 const bytes=new Uint8Array(await r.arrayBuffer());
 if(bytes.length<12||String.fromCharCode(...bytes.slice(4,8))!=='ftyp')throw Error('VIDEO_NOT_MP4');
 console.log('LIVE_VIDEO_MP4_OK',bytes.length);
}catch(e){console.error('LIVE_VIDEO_FAILED',/^FREE_VIDEO_[A-Z_]+$|^VIDEO_[A-Z_0-9]+$/.test(e.message)?e.message:e.name);process.exitCode=1;}
