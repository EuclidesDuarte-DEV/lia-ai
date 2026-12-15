import assert from 'node:assert/strict';
import test from 'node:test';
import {siteAddress} from '../public/static/js/lia-sites.mjs';
const origin='https://lia.example.com';
test('normalizes an address and keeps the selected path',()=>{
 assert.equal(siteAddress(' example.org/docs?q=1#next ',origin)?.href,'https://example.org/docs?q=1#next');
 assert.equal(siteAddress('https://EXAMPLE.org/',origin)?.hostname,'example.org');
});
test('refuses credentials, local LIA routes, insecure, malformed and executable URLs',()=>{
 for(const item of ['','/conversar','http://example.org','https://lia.example.com:443/admin','https://user:secret@test.org','file:///a.b','javascript:alert(1)','data:text/plain,example.org','//','not a url','https://evil.org\\@example.org','a'.repeat(4100)+'.org']){
  assert.equal(siteAddress(item,origin),null,item.slice(0,70));
 }
});
