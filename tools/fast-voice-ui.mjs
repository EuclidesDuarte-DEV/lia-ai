// Final chat/voice performance patch after previous validated UI transforms.
import {readFileSync,writeFileSync} from 'node:fs';
const path=new URL('../public/static/js/app.js',import.meta.url);
let s=readFileSync(path,'utf8');
function change(old,next){if(!s.includes(old))throw Error('Unexpected fast voice UI: '+old);s=s.replace(old,next);}
change("if (await tryChatTool(message, docsAtSend, imageIdAtSend, fileNames)) return;","if (/\\b(?:pesquise|pesquisar|busque|procure|consulte|verifique|crie|cria|criar|gere|gerar|faça|fazer|produza|monte|elabore|desenhe|quero|preciso|salve|exporte|converta|status|ferramentas|recursos|diagnóstico)\\b/i.test(message) && await tryChatTool(message, docsAtSend, imageIdAtSend, fileNames)) return;");
change("const request = voiceJob(phrase).then(job => ({ job })).catch(error => ({ error }));","const request = () => voiceJob(phrase).then(job => ({ job })).catch(error => ({ error }));");
change("const item = await pending.request;","const item = await pending.request();");
change("    await voice.done;","    state.busy = false; // Chat is complete; voice plays independently.\n    await voice.done;");
change("model = event.model || '';\n          updateMessage(answer, 'Preparando a primeira frase e a voz…');","model = event.model || '';\n          updateMessage(answer, 'Gerando resposta…');");
change("readout('Kokoro aquecendo. Tentando voz local.');","readout('Voz neural indisponível; tentando voz portuguesa do dispositivo.');");
change("d.tts.browser_kokoro ? 'Kokoro no navegador'","d.tts.browser_kokoro ? 'Dora · Paradee-8M (navegador)'");
change("const voice=new StreamingVoice(turn,controller,performance.now());","const voice=new StreamingVoice(turn,controller,performance.now());");
s=s.replace("Abra no Safari e tente novamente.","Confira a saída de som e tente novamente.");
s=s.replace("— confira Kokoro no diagnóstico.","— confira a voz neural no diagnóstico.");
s=s.replace("if(!isPrepared()){\n  // Speech starts synchronously within the real tap when a local voice is available.","if(!isPrepared() && globalThis.speechSynthesis?.getVoices().some(v=>v.localService&&/^pt/i.test(v.lang))){\n  // Use the installed voice on a real tap while the small neural model loads.");
// A replay after a reload should also work for the last saved answer.
change("state.history.push({role:'user',content:t.user.slice(0,1500)},{role:'assistant',content:t.assistant.slice(0,1500)});","state.history.push({role:'user',content:t.user.slice(0,1500)},{role:'assistant',content:t.assistant.slice(0,1500)});lastVoiceAnswer=t.assistant; $('replayVoiceButton').disabled=!lastVoiceAnswer;");
writeFileSync(path,s);
const html=new URL('../public/assistente.html',import.meta.url);let h=readFileSync(html,'utf8');
h=h.replace('app.js?v=voice3','app.js?v=voice4').replace('Kokoro / voz local','Dora neural / voz local');
writeFileSync(html,h);
