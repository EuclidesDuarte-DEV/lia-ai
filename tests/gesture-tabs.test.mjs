import test from 'node:test';
import assert from 'node:assert/strict';
import {safeGestureURL} from '../public/static/js/lia-gesture-tabs.mjs';
test('Only valid HTTPS sites are accepted',()=>{
 assert.equal(safeGestureURL('example.com'),'https://example.com/');
 assert.equal(safeGestureURL('https://example.com/a'),'https://example.com/a');
 for(const value of ['javascript:alert(1)','file:///etc/passwd','http://example.com','https://user:pass@example.com','localhost','https://localhost'])assert.equal(safeGestureURL(value),null);
});
