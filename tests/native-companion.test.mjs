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
