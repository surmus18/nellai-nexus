import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { onRequestPost as postMail } from '../functions/mail.js';
import { onRequestPost as postLegacyMail } from '../functions/mail.php.js';

const project = new URL('..', import.meta.url);
const testKey = 'mock-cloudflare-secret-for-tests';

function makeContext(path, body, env = { BREVO_API_KEY: testKey }) {
  return {
    request: new Request(`https://nellainexus.test${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }),
    env
  };
}

function mockBrevo(t) {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ messageId: 'mock-message-id' }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  return calls;
}

test('browser enquiry mail route uses only the server secret and preserves its mail contract', async t => {
  const calls = mockBrevo(t);
  const response = await postMail(makeContext('/mail', {
    refId: 'NN-202611-1234',
    name: 'Test Customer',
    phone: '9876543210',
    service: 'Birthday Party',
    date: '2026-12-01',
    venue: 'Tirunelveli',
    guests: '80',
    notes: 'Mock-only test',
    template: 'website_enquiry_v1'
  }));

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: 1,
    refId: 'NN-202611-1234',
    brevo: { messageId: 'mock-message-id' }
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(calls[0].options.headers['api-key'], testKey);
  const message = JSON.parse(calls[0].options.body);
  assert.deepEqual(message.sender, { name: 'Nellai Nexus', email: 'nellainexus@gmail.com' });
  assert.deepEqual(message.to, [{ email: 'nellainexus@gmail.com', name: 'Nellai Nexus' }]);
  assert.deepEqual(message.replyTo, { email: 'nellainexus@gmail.com', name: 'Test Customer' });
  assert.equal(message.subject, 'New Event Enquiry [NN-202611-1234]: Birthday Party - Test Customer');
  assert.match(message.htmlContent, /A customer has submitted an event enquiry/);
  assert.match(message.htmlContent, /Guest Count|Count/);
  assert.match(message.htmlContent, /Mock-only test/);
});

test('legacy /mail.php route preserves the PHP email format, recipient configuration, and response shape', async t => {
  const calls = mockBrevo(t);
  const response = await postLegacyMail(makeContext('/mail.php', {
    refId: 'NN-202611-5678',
    name: 'Legacy Form Customer',
    phone: '9123456780',
    email: 'customer@example.test',
    service: 'Stage Decoration',
    date: '2026-12-03',
    venue: 'Palayamkottai',
    guests: '150',
    notes: 'Preserve legacy template'
  }));

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: 1,
    message: 'Enquiry logged successfully',
    ref_id: 'NN-202611-5678',
    brevo: { http_code: 201, response: { messageId: 'mock-message-id' } }
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.headers['api-key'], testKey);
  const message = JSON.parse(calls[0].options.body);
  assert.deepEqual(message.sender, { name: 'Nellai Nexus', email: 'nellainexus@gmail.com' });
  assert.deepEqual(message.to, [{ email: 'nellainexus@gmail.com', name: 'Nellai Nexus Admin' }]);
  assert.equal(message.subject, 'New Event Enquiry [NN-202611-5678]: Stage Decoration - Legacy Form Customer');
  assert.match(message.htmlContent, /A new customer has submitted an event enquiry/);
  assert.match(message.htmlContent, /Reference ID:/);
  assert.match(message.htmlContent, /Notes \/ Message:/);
  assert.match(message.htmlContent, /Chat With Customer on WhatsApp/);
  assert.match(message.htmlContent, /Preserve legacy template/);
});

test('missing Cloudflare secret fails without making a Brevo request', async t => {
  const calls = mockBrevo(t);
  const response = await postMail(makeContext('/mail', { name: 'No-secret test' }, {}));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { status: 0, error: 'Email service is not configured' });
  assert.equal(calls.length, 0);
});

test('browser bundle and public mail configuration contain no Brevo API credential or direct API call', async () => {
  const browser = await readFile(new URL('assets/js/enquiry.js', project), 'utf8');
  const config = JSON.parse(await readFile(new URL('mail_config.json', project), 'utf8'));
  assert.doesNotMatch(browser, /api\.brevo\.com|api-key/i);
  const removedCredentialField = ['brevo', 'api', 'key'].join('_');
  assert.equal(Object.hasOwn(config, removedCredentialField), false);
  assert.equal(config.sender_email, 'nellainexus@gmail.com');
  assert.deepEqual(config.admin_notification_emails.map(recipient => recipient.email), ['nellainexus@gmail.com']);
});

test('browser enquiry helper posts to the existing same-origin /mail route', async () => {
  const browser = await readFile(new URL('assets/js/enquiry.js', project), 'utf8');
  let request;
  const scope = {
    fetch: async (url, options) => {
      request = { url, options };
      return new Response(JSON.stringify({ status: 1, brevo: { messageId: 'mock-message-id' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  };
  runInNewContext(`${browser}\nglobalThis.dispatch = sendNellaiEnquiry;`, scope);
  const payload = { refId: 'NN-202611-0001', name: 'Browser Test' };
  const result = await scope.dispatch(payload);
  assert.equal(request.url, '/mail');
  assert.equal(request.options.method, 'POST');
  assert.deepEqual(JSON.parse(request.options.body), { ...payload, template: 'website_enquiry_v1' });
  assert.deepEqual(result, { messageId: 'mock-message-id' });
});
