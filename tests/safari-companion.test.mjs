import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const dir='mobile/ios/Safari/Resources/';const read=p=>readFileSync(dir+p,'utf8');
test('Safari extension is active-tab only and previews text before transmission',()=>{
 const manifest=JSON.parse(read('manifest.json'));assert.deepEqual(manifest.permissions,['activeTab','scripting']);assert.deepEqual(manifest.host_permissions,['https://lia-ai.educamaisdigital.workers.dev/*']);
 const popup=read('popup.js');assert.match(popup,/scripting\.executeScript/);assert.match(popup,/confirm_page:true/);assert.match(popup,/if\(!inspected\|\|busy/);assert.doesNotMatch(popup,/setInterval|innerHTML/);
 const bridge=read('lia-bridge.js');assert.match(bridge,/sender\.id!==api\.runtime\.id/);assert.match(bridge,/credentials:'same-origin'/);assert.doesNotMatch(bridge,/document\.cookie|window\.addEventListener/);
});
test('pinned chat requires current-tab activation, a one-use handshake and an isolated extension frame',()=>{
 const manifest=JSON.parse(read('manifest.json'));
 assert.deepEqual(manifest.web_accessible_resources.map(x=>x.resources),[['float.html']]);
 const mount=read('pin.js'),frame=read('float.js');
 assert.match(mount,/sender\.tab\?\.id!==tab\.id/);assert.match(mount,/msg\.key!==key/);
 assert.match(mount,/sender\.url\?\.split/);assert.match(mount,/attachShadow\(\{mode:'closed'/);
 assert.match(frame,/LIA_FLOAT_ATTACH/);assert.match(frame,/LIA_CHAT/);
 assert.doesNotMatch(frame,/LIA_HISTORY|LIA_SNAPSHOT|postMessage|innerHTML|captureVisibleTab|document\.cookie/);
});
