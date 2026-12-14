import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync('mobile/ios/'+file,'utf8');
test('iOS homescreen offers a local widget that does not start audio, projection or upload',()=>{
 const widget=read('Widget/LIAHome.swift');
 assert.match(widget,/widgetURL/);
 assert.match(widget,/liaai:\/\/retomar/);
 assert.match(widget,/liaai:\/\/avatar/);
 assert.doesNotMatch(widget,/UserDefaults|URLRequest|\bhttps:|screen\.jpg|URLSession/);
 assert.match(read('project.yml'),/com\.apple\.widgetkit-extension/);
});
test('iOS native PiP uses Apple readiness, confirmed start and explicit release',()=>{
 const player=read('App/LIAApp.swift');
 assert.match(player,/guard controller.isPictureInPicturePossible/);
 assert.match(player,/pictureInPictureControllerDidStartPictureInPicture[\s\S]*?active=true/);
 assert.match(player,/Bundle\.main\.url\(forResource:name/);
 assert.match(player,/pip\?\.stopPictureInPicture/);
 assert.match(player,/guard !closing,!active,current != phase/);
});
