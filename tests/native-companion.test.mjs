import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('native text conversation is separate from explicitly authorized screen capture',()=>{
 const ios=read('mobile/ios/App/ScreenIntent.swift'),android=read('mobile/android/app/src/main/java/dev/liaai/mobile/CaptureService.java');
 assert.match(ios,/ScreenQuestion\.run\(question, visual: false\)/);assert.match(ios,/if visual \{/);assert.match(ios,/visual \? "\/api\/workspace\/screen\/ask" : "\/api\/chat"/);
 assert.match(android,/if\("talk"\.equals\(i\.getAction\(\)\)\)\{[^}]+ask\(q,null\)/);
 assert.match(android,/image==null\?"\/api\/chat":"\/api\/workspace\/screen\/ask"/);assert.match(android,/put\("confirm_screen",true\)/);
 assert.match(android,/setInstanceFollowRedirects\(false\)/);
});
test('native Android avatar state is driven by actual speech callbacks and has stop control',()=>{
 const s=read('mobile/android/app/src/main/java/dev/liaai/mobile/CaptureService.java'),a=read('mobile/android/app/src/main/java/dev/liaai/mobile/AvatarActivity.java'),ios=read('mobile/ios/App/LIAApp.swift');
 assert.match(s,/onStart\(String id\)\{if\(!closed\)state\("speaking"\)/);assert.match(s,/onDone\(String id\)\{if\(!closed\)state\("idle"\)/);
 assert.match(a,/lia-falando\.mp4/);assert.match(a,/setActions/);assert.match(a,/setAction\("stop"\)/);assert.match(ios,/AVPlayerLooper/);
});

test('Android companion launches avatar only after actual display and has explicit PiP questions',()=>{
 const main=read('mobile/android/app/src/main/java/dev/liaai/mobile/MainActivity.java'),s=read('mobile/android/app/src/main/java/dev/liaai/mobile/CaptureService.java'),a=read('mobile/android/app/src/main/java/dev/liaai/mobile/AvatarActivity.java'),q=read('mobile/android/app/src/main/java/dev/liaai/mobile/QuestionActivity.java');
 assert.match(main,/if\(CaptureService\.isActive\(\)\)\{launchPending=false/);assert.match(s,/activeCapture=display!=null/);assert.match(a,/QuestionActivity\.class/);assert.match(q,/Autorizar captura e enviar/);assert.match(q,/finishAndRemoveTask\(\)/);
});
test('iOS screen questions verify a fresh ReplayKit heartbeat rather than stale flag',()=>{
 const b=read('mobile/ios/Broadcast/SampleHandler.swift'),i=read('mobile/ios/App/ScreenIntent.swift');
 assert.match(b,/d\.set\(now,forKey:"broadcastHeartbeat"\)/);assert.match(i,/age>=0 && age<15/);assert.match(i,/guard let d,let file,live\(d\)/);
});

test('mobile companion exposes explicit voice, native handoff and active iOS thread tracking',()=>{
 const ui=read('tools/screen-ui.mjs'),ios=read('mobile/ios/App/LIAApp.swift'),intents=read('mobile/ios/App/ScreenIntent.swift');
 assert.match(ui,/talk\.onclick=\(\)=>\{void unlockAudio\(\);toggleMicrophone\(\);\}/);
 assert.match(ui,/nativeLink\.href=nativeAddress\(\)/);assert.match(ui,/tools\.append\(nativeActions\)/);assert.match(ui,/panel\.insertBefore\(permissionRow,tools\)/);assert.match(ui,/nativeActions\.hidden=screenShare\.active\(\)/);
 assert.match(ios,/threadObservation=web\.observe/);assert.match(ios,/updateThread\(view\.url\)/);
 assert.match(intents,/Falar com/);assert.match(intents,/Ver a tela com/);
});

test('iOS notification reply is opt-in, authenticated, text-only and reuses the conversation',()=>{
 const n=read('mobile/ios/App/CompanionNotifications.swift'),i=read('mobile/ios/App/ScreenIntent.swift'),a=read('mobile/ios/App/LIAApp.swift');
 assert.match(n,/UNTextInputNotificationAction/);assert.match(n,/\.authenticationRequired/);assert.match(n,/requestAuthorization/);assert.match(n,/ScreenQuestion\.run\(question,visual:false,notification:true\)/);assert.match(n,/removeDeliveredNotifications/);assert.match(i,/notification && !visual/);assert.match(a,/CompanionNotifications\.disable\(\)/);assert.match(a,/lia-background-chat/);
});

test('mobile explicit capture buttons request system permission even when the dock is open',()=>{
 const ui=read('tools/screen-ui.mjs');
 assert.match(ui,/async function requestMobileCapture\(simple=true,explicit=false\)/);
 assert.match(ui,/if\(!explicit\)\{[\s\S]*?dock\.show\(\);syncMode\(\);return;/);
 assert.match(ui,/panelToggle\.onclick=\(\)=>requestMobileCapture\(true,true\)/);
 assert.match(ui,/basicButton\.onclick=\(\)=>requestMobileCapture\(false,true\)/);
 assert.match(ui,/panelToggle\.disabled=starting\|\|finishPending\|\|\(!cap\.ok&&!live\)/);
 assert.match(ui,/const capturePromise=screenShare\.start\(navigator\.mediaDevices,\{wholeDisplay:true,simple\}\);dock\.show\(\)/);
});

test('hands-free iOS screen access requires the selected session, a live broadcast and a wake word',()=>{
 const app=read('mobile/ios/App/LIAApp.swift'),mic=read('mobile/ios/App/HandsFree.swift');
 const intent=read('mobile/ios/App/ScreenIntent.swift'),capture=read('mobile/ios/Broadcast/SampleHandler.swift');
 assert.ok(app.includes('if liveCapture {Button("Ligar voz com tela"){voice.start(withScreen:true)}}'));
 assert.ok(mic.includes('func start(withScreen requested:Bool=false)'));
 assert.ok(mic.includes('switch VoiceCommand.parse(text)'));
 assert.ok(mic.includes('ScreenQuestion.run(question,visual:withScreen,voice:call)'));
 assert.ok(mic.includes('ScreenQuestion.finishVoice(call)'));
 assert.ok(intent.includes('guard !notification,voiceSession==voice'));
 assert.ok(intent.includes('voiceBroadcast==segment : voiceBroadcast==nil'));
 assert.ok(intent.includes('segment != liveBroadcastID()'));
 assert.ok(intent.includes('!Task.isCancelled,authorized(),!visual || live(d)'));
 assert.ok(capture.includes('request["segment"] as? String==segment'));
 assert.ok(capture.includes('broadcastPaused(){endSegment()}'));
 assert.ok(capture.includes('broadcastResumed(){beginSegment()}'));
});
