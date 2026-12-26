import { mouthOpenAt } from './mouth-sync.mjs';

const files = {
  idle: 'lia-parada.mp4', listening: 'lia-ouvindo.mp4', speaking: 'lia-falando.mp4',
  attentive:'lia-ouvindo-b.mp4',engaged:'lia-ouvindo-c.mp4',
  thinking: 'lia-pensando-mudo.mp4', reflecting: 'lia-pensando-v2.mp4'
};

export class LiaAvatar {
  constructor(portrait) {
    this.root=portrait; this.parked=false; this.phase='idle'; this.thought='reflecting'; this.clips=new Map();
    this.buffers=new Map(); this.serial=0; this.neural=portrait.querySelector('#neuralVideo');
    for(const [key,file] of Object.entries(files)){
      const clip=key==='idle'?portrait.querySelector('#clipA'):key==='speaking'?portrait.querySelector('#clipB'):document.createElement('video');
      this.configure(clip,'/static/videos/'+file,key);this.clips.set(key,clip);
    }
    this.display('idle');
  }
  configure(clip,source,key){
    if(!clip.parentNode)this.root.insertBefore(clip,this.neural);
    clip.classList.add('clip');clip.setAttribute('aria-hidden','true');
    clip.muted=true;clip.loop=true;clip.playsInline=true;clip.preload='none';
    clip.dataset.source=source;clip.dataset.avatarKey=key;
    clip.addEventListener('timeupdate',()=>this.maybeLoop(clip));
  }
  spareFor(key,clip){
    let pair=this.buffers.get(key);
    if(!pair){const extra=document.createElement('video');this.configure(extra,clip.dataset.source,key);pair=[clip,extra];this.buffers.set(key,pair);}
    const spare=pair.find(x=>x!==clip);
    if(!spare.getAttribute('src')){spare.preload='auto';spare.src=spare.dataset.source;}
    return spare;
  }
  allClips(){return new Set([...this.clips.values(),...[...this.buffers.values()].flat(),this.neural]);}
  park(clip){
    clip.classList.remove('is-visible','lia-avatar-front','lia-avatar-back');
    if(!clip.paused&&clip!==this.neural)clip.pause();
  }
  settle(){clearTimeout(this.fadeTimer);for(const c of this.allClips())if(c!==this.shown&&c!==this.pending)this.park(c);}
  promote(clip,key){
    if(key!==this.active)return;
    const old=this.shown;
    clearTimeout(this.fadeTimer);
    for(const c of this.allClips())if(c!==clip&&c!==old)this.park(c);
    if(old&&old!==clip){old.classList.remove('lia-avatar-front');old.classList.add('lia-avatar-back');}
    clip.classList.remove('lia-avatar-back');clip.classList.add('lia-avatar-front','is-visible');
    this.shown=clip;this.pending=null;
    this.root.dataset.avatarState=key;this.root.dataset.avatarSrc=clip.dataset.source||clip.currentSrc||clip.src;
    if(key!=='neural')this.clips.set(key,clip);
    this.fadeTimer=setTimeout(()=>this.settle(),260);this.fadeTimer?.unref?.();
    this.monitor(clip);
  }
  monitor(clip){
    if(this.frameClip&&this.frameHandle!==undefined)this.frameClip.cancelVideoFrameCallback?.(this.frameHandle);
    if(typeof clip.requestVideoFrameCallback!=='function'||clip===this.neural)return;
    this.frameClip=clip;
    const frame=()=>{if(this.shown!==clip||clip.paused)return;this.maybeLoop(clip);if(this.shown===clip)this.frameHandle=clip.requestVideoFrameCallback(frame);};
    this.frameHandle=clip.requestVideoFrameCallback(frame);
  }
  startClip(clip,key,restart=false){
    const generation=++this.serial;
    if(this.pending&&this.pending!==clip&&this.pending!==this.shown)this.park(this.pending);
    this.pending=clip;
    if(!clip.getAttribute('src'))clip.src=clip.dataset.source;
    if(restart){try{clip.currentTime=0;}catch{this.pending=null;return;}}
    Promise.resolve(clip.play()).then(()=>{
      if(generation!==this.serial||key!==this.active||clip.paused){if(clip!==this.shown&&clip!==this.pending)this.park(clip);return;}
      this.promote(clip,key);
    }).catch(()=>{
      if(generation!==this.serial){
        if(clip!==this.shown&&clip!==this.pending)this.park(clip);
        return;
      }
      this.pending=null;
      // On a failed change of expression, don't leave an earlier speaking
      // loop running. A failed buffer swap can keep the current expression.
      if(this.shown?.dataset.avatarKey!==key){
        this.shown=null;this.settle();
      }else if(clip!==this.shown)this.park(clip);
    });
  }
  maybeLoop(clip){
    const key=clip.dataset.avatarKey;
    if(clip!==this.shown||key!==this.active||this.pending||clip.paused||!Number.isFinite(clip.duration)||clip.duration<1.4)return;
    const remaining=clip.duration-clip.currentTime;
    if(remaining>1){this.spareFor(key,clip);return;}
    if(remaining>0.32||remaining<0.06)return;
    const next=this.spareFor(key,clip);if(next.readyState<2)return;
    this.startClip(next,key,true);
  }
  display(key){
    if(this.active===key)return;
    this.active=key;this.root.dataset.avatarState=key;
    const clip=this.clips.get(key);
    if(!clip){++this.serial;if(this.pending&&this.pending!==this.shown)this.park(this.pending);this.pending=null;if(key==='neural')this.promote(this.neural,key);return;}
    this.startClip(clip,key);
  }
  setMode(phase){
    if(phase==='listening'&&this.phase!=='listening'&&this.expressive){
      this.expression=((this.expression??-1)+1)%3;
    }
    if(phase==='thinking'&&!['thinking','speaking'].includes(this.phase))this.thought=this.thought==='thinking'?'reflecting':'thinking';
    this.phase=phase;
    if(phase==='idle'||phase==='listening'){clearTimeout(this.voiceTimer);this.voiceTimer=null;this.vocal=false;}
    this.render();
  }
  // The dock can keep the original playing in place. Only park the clips
  // when a still takes over, e.g. when minimized or with reduced motion.
  useCharacter(character,suspend=true){
    const parked=!!character&&suspend;
    if(this.character===character&&this.parked===parked)return;
    this.character=character;
    if(this.parked===parked){this.render();return;}
    this.parked=parked;
    ++this.serial;clearTimeout(this.fadeTimer);
    this.frameClip?.cancelVideoFrameCallback?.(this.frameHandle);
    this.pending=this.shown=this.active=null;
    for(const clip of this.allClips())this.park(clip);
    this.render();
  }
  mirror(character){
    this.mirrorCharacter=character;
    character.update(this.phase,!!(this.vocal||this.neuralPlaying));
    const detach=character.follow?.(()=>this.shown);
    return ()=>{detach?.();if(this.mirrorCharacter===character)this.mirrorCharacter=null;};
  }
  render(){
    this.mirrorCharacter?.update(this.phase,!!(this.vocal||this.neuralPlaying));
    if(this.character){
      this.character.update(this.phase,!!(this.vocal||this.neuralPlaying));
      if(this.parked)return;
    }
    const listening=this.expressive?['listening','attentive','engaged'][this.expression]||'listening':'listening';
    const resting=this.phase==='thinking'?this.thought:this.phase==='listening'?listening:'idle';
    this.display(this.neuralPlaying?'neural':this.vocal?'speaking':resting);
  }
  setVoice(active,immediate=false){
    if(active){clearTimeout(this.voiceTimer);this.voiceTimer=null;this.vocal=true;this.render();return;}
    if(immediate||!this.vocal||['idle','listening'].includes(this.phase)){clearTimeout(this.voiceTimer);this.voiceTimer=null;this.vocal=false;this.render();return;}
    // Bridge normal gaps in speech, without delaying an explicit stop.
    if(!this.voiceTimer){this.voiceTimer=setTimeout(()=>{this.voiceTimer=null;this.vocal=false;this.render();},260);this.voiceTimer?.unref?.();}
  }
  closeMouth(immediate=true){this.setVoice(false,immediate);}
  endAudioMotion(immediate=true){this.detachAudio?.();this.detachAudio=null;this.closeMouth(immediate);}
  beginAudioMotion(audio,timeline){
    this.detachAudio?.();this.detachAudio=null;
    let raf,lastVoiceAt=-Infinity;
    const sync=()=>{
      const playing=!audio.paused&&!audio.ended&&!audio.seeking&&!audio.muted&&audio.volume>0&&audio.readyState>=3;
      if(!playing)lastVoiceAt=-Infinity;else if(mouthOpenAt(audio.currentTime,timeline))lastVoiceAt=audio.currentTime;
      this.setVoice(playing&&audio.currentTime>=lastVoiceAt&&audio.currentTime-lastVoiceAt<0.20,!playing&&!audio.ended);
    };
    const frame=()=>{sync();raf=requestAnimationFrame(frame);};
    const events=['timeupdate','pause','waiting','playing','seeking','volumechange','ended'];
    for(const event of events)audio.addEventListener(event,sync);
    this.detachAudio=()=>{cancelAnimationFrame(raf);for(const event of events)audio.removeEventListener(event,sync);};
    frame();
  }
  endNeural() { this.stopNeural?.(); }
  showNeural(url, signal) {
    this.endNeural();
    this.endAudioMotion();
    if (signal?.aborted) return Promise.resolve();
    const clip = this.neural;
    clip.src = url;
    clip.muted = false;
    clip.playsInline = true;
    return new Promise((resolve, reject) => {
      let done = false;
      const playing = () => { this.neuralPlaying = true; this.render(); };
      const waiting = () => { this.neuralPlaying = false; this.render(); };
      const finish = error => {
        if (done) return;
        done = true;
        this.stopNeural = null;
        signal?.removeEventListener('abort', stop);
        clip.onended = clip.onerror = clip.onplaying = clip.onwaiting = clip.onpause = null;
        waiting(); this.park(clip); clip.pause(); clip.removeAttribute('src'); clip.load();
        if (error) reject(error); else resolve();
      };
      const stop = () => finish();
      this.stopNeural = stop;
      clip.onplaying = playing;
      clip.onwaiting = clip.onpause = waiting;
      clip.onended = stop;
      clip.onerror = () => finish(Error('O vídeo neural não pôde ser reproduzido.'));
      signal?.addEventListener('abort', stop, {once:true});
      clip.play().catch(finish);
    });
  }
}
