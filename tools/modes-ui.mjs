import {readFileSync,writeFileSync} from 'node:fs';
const page='public/assistente.html',app='public/static/js/app.js';
const read=path=>readFileSync(path,'utf8');
function swap(source,hook,value){
 const replaced=source.replace(hook,()=>value);
 if(source===replaced)throw Error('Missing modes hook '+hook);
 return replaced;
}
let html=swap(read(page),'creative62','creative63');
html=swap(html,'</head>','<link rel="stylesheet" href="/static/css/lia-modes.css?v=63"></head>');
html=swap(html,'</body>',read('tools/modes.html')+'</body>');
writeFileSync(page,html);
let js=read(app);
function hook(match,replacement){js=swap(js,match,replacement);}
hook('lia-avatar.mjs?v=2','lia-avatar.mjs?v=63');
hook('lia-screen-watch.mjs?v=22','lia-screen-watch.mjs?v=63');
hook('const state = {',"import {installModes} from './lia-modes.mjs?v=63';\nlet modes;\nconst state = {");
hook('screenStatus=status;updateWatch(status);','screenStatus=status;updateWatch(status);modes?.screen(status);');
hook('{...chatOptions,message,visual_reading','{...chatOptions,...modes?.options(),message,visual_reading');
hook("dom.input.value = ''; syncInlineVideoNotice(); state.busy = true;","if(chatOptions.provider==='lia')modes?.mark(answer,message);\n  dom.input.value = ''; syncInlineVideoNotice(); state.busy = true;");
hook("if(state.voiceWanted&&epoch===voiceEpoch)void sendMessage(finalText);",[
 "if(!state.voiceWanted||epoch!==voiceEpoch||modes?.voiceCommand(finalText))return;",
 "  if(!modes?.turnTaking()){void sendMessage(finalText);return;}",
 "  const recognizer=state.recognition;",
 "  state.recognition=null;state.recognitionRunning=false;clearTimeout(state.restartTimer);",
 "  try{recognizer?.abort();}catch{}",
 "  try{await sendMessage(finalText);}finally{",
 "    if(state.voiceWanted&&epoch===voiceEpoch&&!state.busy)ensureRecognition();",
 "  }"
].join('\n'));
hook('function ensureRecognition() {','function ensureRecognition() {\n  if(modes?.turnTaking()&&state.busy)return;');
hook('if(state.recognition!==recognition||!state.voiceWanted)return;voiceFailures=0;', 'if(state.recognition!==recognition||!state.voiceWanted||(state.busy&&modes?.turnTaking()))return;voiceFailures=0;');
hook("state.voiceWanted = false; state.recognitionRunning = false;","state.voiceWanted = false; state.recognitionRunning = false; modes?.micOff();");
js+='\nmodes=installModes({dom,state,avatar,screenBar,share:screenShare,status:()=>screenStatus,watch:()=>updateWatch.busy?.(),request:fetchOk,screenshotFrame,micOff:disableMicrophone,blocked:()=>!!(selectedImageId||selectedFileIds.length||pendingUploads||mobileScreenshot||failedAttachmentFiles.length)});\n';
writeFileSync(app,js);
