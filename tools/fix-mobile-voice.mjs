// Apply after the original voice integration. No backend or Neural changes.
import {readFileSync,writeFileSync} from 'node:fs';
const path=new URL('../public/static/js/app.js',import.meta.url);
let s=readFileSync(path,'utf8');
function change(old,next){if(!s.includes(old))throw Error('Unexpected mobile voice UI: '+old);s=s.replace(old,next);}
change("import { voiceJob, prepare as prepareKokoro, speakLocal, isPrepared }","import { voiceJob, prepare as prepareKokoro, speakLocal, isPrepared, audioPlayer, unlockAudio, waitForUnlock, markAudioBlocked }");
change("if(job.fallback){label('LIA está falando…','speaking');readout('Kokoro aquecendo; utilizando voz portuguesa local temporária.');await speakLocal(job.phrase,this.controller.signal,()=>this.recordFirstAudio());this.callbacks.onProgress?.(pending.span,1);continue;}","if(job.fallback){label('Preparando voz…','thinking');readout('Kokoro aquecendo. Tentando voz local.');await speakLocal(job.phrase,this.controller.signal,()=>{label('Voz local iniciada…','speaking');this.recordFirstAudio();});label('Preparando próximo trecho…','thinking');this.callbacks.onProgress?.(pending.span,1);continue;}");
change("        label('LIA está falando…', 'speaking');","        label('Preparando áudio…', 'thinking');");
change("await speakLocal(pending.phrase,this.controller.signal,()=>this.recordFirstAudio());","await speakLocal(pending.phrase,this.controller.signal,()=>{label('Voz local iniciada…','speaking');this.recordFirstAudio();});");
const a=s.indexOf('  async playWav(url, speechActivity, span) {');
const end=s.indexOf('\n\n}',a);
if(a<0||end<0)throw Error('Unexpected WAV playback implementation');
s=s.slice(0,a)+`  async playWav(url, speechActivity, span) {
    await waitForUnlock();
    if(this.controller.signal.aborted || this.turn!==state.activeTurn)return;
    const audio=audioPlayer();audio.src=url;audio.muted=false;audio.volume=1;state.audio=audio;
    const signal=this.controller.signal;
    try {
      await new Promise((resolve,reject)=>{
        let finished=false,started=false,lastTime=0,lastProgress=performance.now();
        const startAt=performance.now();
        const timer=setInterval(()=>{
          if(signal.aborted || this.turn!==state.activeTurn){finish();return;}
          if(!audio.paused && audio.currentTime>lastTime+0.001){
            lastTime=audio.currentTime;lastProgress=performance.now();
            if(!started){started=true;label('LIA está falando…','speaking');this.recordFirstAudio();avatar.beginAudioMotion(audio,speechActivity);}
            const fraction=Number.isFinite(audio.duration)&&audio.duration>0?audio.currentTime/audio.duration:0;
            this.callbacks.onProgress?.(span,fraction);
          }else if((!started&&performance.now()-startAt>8000)||(started&&performance.now()-lastProgress>8000)){
            markAudioBlocked();finish(Error('O navegador não iniciou ou interrompeu o áudio. Toque em Ouvir última resposta.'));
          }
        },100);
        function onAbort(){finish();}
        const finish=err=>{
          if(finished)return;finished=true;clearInterval(timer);signal.removeEventListener('abort',onAbort);
          audio.onended=null;audio.onerror=null;audio.onwaiting=null;audio.onpause=null;
          audio.pause();avatar.endAudioMotion();
          label('Preparando próximo trecho…','thinking');
          err?reject(err):resolve();
        };
        audio.onended=()=>finish(started?undefined:Error('O áudio terminou sem reprodução confirmada.'));
        audio.onerror=()=>finish(Error('Não foi possível reproduzir o WAV.'));
        audio.onwaiting=()=>{label('Aguardando áudio…','thinking');avatar.closeMouth();};
        audio.onpause=()=>{if(!audio.ended)avatar.closeMouth();};
        signal.addEventListener('abort',onAbort,{once:true});
        if(signal.aborted){finish();return;}
        audio.play().catch(()=>{markAudioBlocked();finish(Error('Reprodução automática bloqueada pelo navegador.'));});
      });
    } finally {if(state.audio===audio)state.audio=null;}
  }`+s.slice(end);
change("    const complete = result.trim();","    const complete = result.trim();\n    lastVoiceAnswer=complete; $('replayVoiceButton').disabled=!complete;");
change("    enqueueSpeakable(true);\n    voice.close();","    updateMessage(answer, complete);\n    enqueueSpeakable(true);\n    voice.close();");
change("dom.mic.addEventListener('click', toggleMicrophone);","dom.mic.addEventListener('click', () => { void unlockAudio(); toggleMicrophone(); });");
change("$('mouthPreviewButton').addEventListener('click', () => { void testMouthWithVoice(); });","$('mouthPreviewButton').addEventListener('click', () => { void unlockAudio(); void testMouthWithVoice(); });");
change("e.preventDefault(); if($('cloudVoiceToggle').checked)void prepareKokoro().catch(()=>{});","e.preventDefault(); if($('cloudVoiceToggle').checked){void unlockAudio();void prepareKokoro().catch(()=>{});}");
change("abortCurrent(); state.history = []; dom.chat.replaceChildren();","abortCurrent(); state.history = []; lastVoiceAnswer=''; $('replayVoiceButton').disabled=true; dom.chat.replaceChildren();");
const replay=`
// Retry without submitting another prompt or spending another AI request.
let lastVoiceAnswer='';
$('replayVoiceButton').addEventListener('click',()=>{
 if(!lastVoiceAnswer)return;
 abortCurrent();
 const turn=state.activeTurn,controller=new AbortController();state.controller=controller;state.busy=true;
 label('Preparando áudio…','thinking');
 const finish=()=>{if(turn!==state.activeTurn)return;state.busy=false;endSpeech();};
 const failed=err=>{if(turn===state.activeTurn)readout('Não foi possível ouvir: '+err.message+' Abra no Safari e tente novamente.');};
 if(!isPrepared()){
  // Speech starts synchronously within the real tap when a local voice is available.
  void prepareKokoro().catch(()=>{});
  void speakLocal(lastVoiceAnswer,controller.signal,()=>label('Voz local iniciada…','speaking')).catch(failed).finally(finish);
  return;
 }
 void unlockAudio();
 const voice=new StreamingVoice(turn,controller,performance.now());
 let offset=0;
 while(offset<lastVoiceAnswer.length){const at=nextSpeechBoundary(lastVoiceAnswer,offset,true);if(at===null||at<=offset)break;voice.enqueue(lastVoiceAnswer.slice(offset,at),{start:offset,end:at});offset=at;}
 voice.close();void voice.done.finally(finish);
});
`;
s+=replay;
writeFileSync(path,s);
const html=new URL('../public/assistente.html',import.meta.url);let h=readFileSync(html,'utf8');
h=h.replace('app.js?v=voice2','app.js?v=voice3');
const anchor='<div class="readout" id="readout"';
if(!h.includes(anchor))throw Error('Replay insertion point missing');
h=h.replace(anchor,'<button class="secondary control" id="replayVoiceButton" type="button" disabled style="width:100%;margin:8px 0">🔊 Ouvir última resposta</button>\n    '+anchor);
writeFileSync(html,h);
