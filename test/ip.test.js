const test = require('node:test');
const assert = require('node:assert');
const { ip } = require('../server');

const req = (headers, address = '10.0.0.5') => ({ headers, socket: { remoteAddress: address } });

test('the client address is the last forwarded hop', () => {
  // A caller who writes their own x-forwarded-for gets it appended to, and only the entry
  // the proxy added is used, so a fresh address cannot be invented for every request.
  assert.strictEqual(ip(req({ 'x-forwarded-for': '1.2.3.4, 203.0.113.9' })), '203.0.113.9');
  assert.strictEqual(ip(req({ 'x-forwarded-for': '203.0.113.9' })), '203.0.113.9');
  assert.strictEqual(ip(req({})), '10.0.0.5');
});
