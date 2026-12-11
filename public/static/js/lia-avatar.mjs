import { mouthOpenAt } from './mouth-sync.mjs';

const files = {
  idle: 'lia-parada.mp4', listening: 'lia-ouvindo.mp4', speaking: 'lia-falando.mp4',
  thinking: 'lia-pensando-mudo.mp4', reflecting: 'lia-pensando-v2.mp4'
};

export class LiaAvatar {
  constructor(portrait) {
    this.root = portrait;
    this.phase = 'idle';
    this.thought = 'reflecting';
    this.clips = new Map();
    this.neural = portrait.querySelector('#neuralVideo');
    for (const [key, file] of Object.entries(files)) {
      const clip = key === 'idle' ? portrait.querySelector('#clipA') : key === 'speaking' ? portrait.querySelector('#clipB') : document.createElement('video');
      if (!clip.parentNode) portrait.insertBefore(clip, this.neural);
      clip.classList.add('clip');
      clip.setAttribute('aria-hidden', 'true');
      clip.muted = true;
      clip.loop = true;
      clip.playsInline = true;
      clip.preload = 'none';
      clip.dataset.source = '/static/videos/' + file;
      this.clips.set(key, clip);
    }
    this.display('idle');
  }
  display(key) {
    if (this.active === key) return;
    this.active = key;
    const current = this.clips.get(key);
    for (const clip of this.clips.values()) {
      if (clip === current) continue;
      clip.classList.remove('is-visible');
      if (!clip.paused) clip.pause();
    }
    this.root.dataset.avatarState = key;
    this.root.dataset.avatarSrc = current?.dataset.source || this.neural.currentSrc || this.neural.src;
    if (!current) return;
    if (!current.getAttribute('src')) current.src = current.dataset.source;
    const reveal = () => { if (this.active === key && !current.paused) current.classList.add('is-visible'); };
    current.play().then(reveal).catch(() => {}); // The portrait poster stays visible if autoplay is unavailable.
  }
  setMode(phase) {
    if (phase === 'thinking' && !['thinking','speaking'].includes(this.phase)) {
      this.thought = this.thought === 'thinking' ? 'reflecting' : 'thinking';
    }
    this.phase = phase;
    this.render();
  }
  render() {
    const resting = this.phase === 'thinking' ? this.thought : this.phase === 'listening' ? 'listening' : 'idle';
    this.display(this.neuralPlaying ? 'neural' : this.vocal ? 'speaking' : resting);
  }
  setVoice(active) { this.vocal = active; this.render(); }
  closeMouth() { this.setVoice(false); }
  endAudioMotion() {
    this.detachAudio?.();
    this.detachAudio = null;
    this.closeMouth();
  }
  beginAudioMotion(audio, timeline) {
    this.endAudioMotion();
    let raf, lastVoiceAt = -Infinity;
    const sync = () => {
      const playing = !audio.paused && !audio.ended && !audio.seeking && !audio.muted && audio.volume > 0 && audio.readyState >= 3;
      if (!playing) lastVoiceAt = -Infinity;
      else if (mouthOpenAt(audio.currentTime, timeline)) lastVoiceAt = audio.currentTime;
      // Bridge short gaps between syllables without cutting between two different poses.
      this.setVoice(playing && audio.currentTime >= lastVoiceAt && audio.currentTime - lastVoiceAt < 0.16);
    };
    const frame = () => { sync(); raf = requestAnimationFrame(frame); };
    const events = ['timeupdate','pause','waiting','playing','seeking','volumechange','ended'];
    for (const event of events) audio.addEventListener(event, sync);
    this.detachAudio = () => {
      cancelAnimationFrame(raf);
      for (const event of events) audio.removeEventListener(event, sync);
    };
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
      const playing = () => { this.neuralPlaying = true; clip.classList.add('is-visible'); this.render(); };
      const waiting = () => { this.neuralPlaying = false; clip.classList.remove('is-visible'); this.render(); };
      const finish = error => {
        if (done) return;
        done = true;
        this.stopNeural = null;
        signal?.removeEventListener('abort', stop);
        clip.onended = clip.onerror = clip.onplaying = clip.onwaiting = clip.onpause = null;
        waiting(); clip.pause(); clip.removeAttribute('src'); clip.load();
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
