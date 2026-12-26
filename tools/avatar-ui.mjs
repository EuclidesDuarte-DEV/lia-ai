// The archive supplies the base app. Bind the final, materialized frontend to the avatar controller.
import { readFileSync, writeFileSync } from 'node:fs';
const path = 'public/static/js/app.js';
let js = readFileSync(path, 'utf8');
function replace(before, after) {
  if (!js.includes(before)) throw Error('Avatar integration point missing: ' + before);
  js = js.replaceAll(before, after);
}
const start = js.indexOf('/** Sem fala =');
const end = js.indexOf('const avatar = new Avatar();', start);
if (start < 0 || end < start) throw Error('Base avatar unavailable');
js = js.slice(0, start) + "const avatar = new LiaAvatar($('portrait'));" + js.slice(end + 'const avatar = new Avatar();'.length);
js = js.replace(/\/\/ Apenas o vídeo de escuta[^]*?(?=const state =)/,'');
replace("import { mouthOpenAt } from './mouth-sync.mjs';", "import { LiaAvatar } from './lia-avatar.mjs?v=2';");
replace('state.phase = phase || state.phase;', 'state.phase = phase || state.phase;\n  avatar.setMode(state.phase);');
replace("'Escutando você…' : 'LIA pronta', 'idle'", "'Escutando você…' : 'LIA pronta', state.voiceWanted ? 'listening' : 'idle'");
replace("lia-floating.mjs?v=28", "lia-floating.mjs?v=avatar1");
replace("lia-browser-voice.mjs?v=voice45", "lia-browser-voice.mjs?v=voice45-avatar1");
replace('speakLocal(job.phrase,this.controller.signal,', 'speakWithAvatar(job.phrase,this.controller.signal,');
replace('speakLocal(pending.phrase,this.controller.signal,', 'speakWithAvatar(pending.phrase,this.controller.signal,');
replace('speakLocal(lastVoiceAnswer,controller.signal,', 'speakWithAvatar(lastVoiceAnswer,controller.signal,');
replace('audio.pause();avatar.endAudioMotion();', 'audio.pause();avatar.endAudioMotion(!!err || signal.aborted);');
replace("label('Preparando próximo trecho…','thinking');", "if (!this.controller.signal.aborted && this.turn === state.activeTurn) label('Preparando próximo trecho…','thinking');");
replace('if(!started){started=true;label', "if(started && state.phase !== 'speaking') label('LIA está falando…','speaking');\n            if(!started){started=true;label");
replace("'Teste de voz local concluído; animação labial exige Kokoro.'", "'Teste de voz local concluído. O avatar acompanhou o início e o fim da fala.'");
replace('function endSpeech() {', `async function speakWithAvatar(text, signal, onStart) {
  await speakLocal(text, signal, onStart, active => { if (!signal.aborted) avatar.setVoice(active); });
}
function endSpeech() {`);
replace("    voice.close();\n    if (result.trim())", "    voice.close(); controller.abort(); stopActiveAudio();\n    if (result.trim())");
replace('this.turn = turn; this.controller = controller;', `this.turn = turn;
    const voiceController = new AbortController();
    this.controller = voiceController;
    state.cancelVoice = () => voiceController.abort();
    const cancel = state.cancelVoice;
    if (controller.signal.aborted) cancel();
    else controller.signal.addEventListener('abort', cancel, {once:true});
    this.release = () => {
      controller.signal.removeEventListener('abort', cancel);
      if (state.cancelVoice === cancel) state.cancelVoice = null;
    };`);
replace('this.done = new Promise(resolve => { this.resolveDone = resolve; });', 'this.done = new Promise(resolve => { this.resolveDone = () => { this.release(); resolve(); }; });');
replace("dom.stop.addEventListener('click', () => {", `$('cloudVoiceToggle').addEventListener('change', () => {
  if ($('cloudVoiceToggle').checked) return;
  state.cancelVoice?.();
  stopActiveAudio();
  label(state.busy ? 'LIA está pensando…' : state.voiceWanted ? 'Escutando você…' : 'LIA pronta',
        state.busy ? 'thinking' : state.voiceWanted ? 'listening' : 'idle');
});
dom.stop.addEventListener('click', () => {`);
replace('void unlockAudio();void reserveVoicePlayback(lastVoiceAnswer)', 'state.cancelVoice = () => controller.abort();\n  void unlockAudio();void reserveVoicePlayback(lastVoiceAnswer)');
replace('if(turn!==state.activeTurn)return;state.busy=false;endSpeech();', 'if(turn!==state.activeTurn)return;state.cancelVoice=null;state.busy=false;endSpeech();');
replace("const result = makeMessage('assistant', 'Preparando sua solicitação...');", "const toolTurn=state.activeTurn;\n  const result = makeMessage('assistant', 'Preparando sua solicitação...');");
replace("label('LIA pronta', 'idle');\n  const fmt", "avatar.setMode('thinking');\n  const fmt");
replace("    }\n  })();\n  return true;\n}\n\n// Exemplos", "    } finally { if(toolTurn===state.activeTurn)avatar.setMode(state.phase); }\n  })();\n  return true;\n}\n\n// Exemplos");
writeFileSync(path, js);
