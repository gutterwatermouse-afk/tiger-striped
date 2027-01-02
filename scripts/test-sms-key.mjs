// Text messages need a paid site key.
//
//   node scripts/test-sms-key.mjs
//
// A pass means: with no key or only the old free shared key, texting is off and
// no network call is made; Twilio or a paid Textbelt key turns it on.
import assert from 'node:assert/strict';
import { createSms } from '../shared/sms.js';

const calls = [];
globalThis.fetch = async (...args) => {
  calls.push(args);
  return new Response(JSON.stringify({ success: true, quotaRemaining: 50 }), { status: 200, headers: { 'content-type': 'application/json' } });
};

const none = createSms({});
assert.equal(none.configured, false, 'no key must leave texting off');
assert.equal(none.provider, 'none', `no key provider should be none, got ${none.provider}`);
const offStatus = await none.status();
assert.equal(offStatus.ok, true);
assert.equal(offStatus.configured, false);
assert.equal(offStatus.provider, 'none');
assert.equal(offStatus.key, 'not set');
const offSend = await none.send({ to: '403-555-0199', text: 'Code 123456' });
assert.equal(offSend.ok, false);
assert.equal(offSend.configured, false);
assert.match(offSend.error, /paid Textbelt key/i);
assert.equal(calls.length, 0, 'texting off must not call the text service');

const free = createSms({ textbeltKey: 'textbelt' });
assert.equal(free.configured, false, 'the free shared key must not turn texting on');
assert.equal(free.provider, 'none');

const paid = createSms({ textbeltKey: 'textbelt_test' });
assert.equal(paid.configured, true, 'a paid site key turns texting on');
assert.equal(paid.provider, 'textbelt');
assert.equal(paid.key, 'site key');
const paidStatus = await paid.status();
assert.equal(paidStatus.ok, true);
assert.equal(paidStatus.provider, 'textbelt');
assert.equal(paidStatus.key, 'site key');
assert.equal(calls.length, 1);

const twilio = createSms({ accountSid: 'AC123', authToken: 'token', from: '+14035550100' });
assert.equal(twilio.configured, true);
assert.equal(twilio.provider, 'twilio');
assert.equal(twilio.key, 'site account');

console.log('text messages stay off with no key or the free shared key, and turn on only with a site key');
