import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const read=path=>readFileSync(path,'utf8');
test('LIA gestures launch is explicitly user initiated and documented',()=>{
 const page=read('tools/modes.html');
 assert.match(page,/id="gestureLaunch"[^>]*href="lia-gestos:\/\/start"/);
 assert.match(page,/Instalar-Integracao-LIA\.cmd/);
 assert.match(page,/gestureDownload/);
});
test('Windows integration is per-user and launches the local controller in click mode',()=>{
 const install=read('desktop/gestos/Instalar-Integracao-LIA.cmd');
 assert.match(install,/choice \/C SN/);
 assert.match(install,/HKCU:\\Software\\Classes\\lia-gestos/);
 assert.match(install,/--dwell-click/);
 assert.doesNotMatch(install,/HKLM|RunOnce|\\CurrentVersion\\Run/);
});
test('ZIP includes the opt-in integration launcher',()=>{
 const pack=read('tools/package-gestos.py');
 assert.match(pack,/Instalar-Integracao-LIA\.cmd/);
});
