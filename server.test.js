import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { app } from './server.js';

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (!server) return;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('serves the storybook and a restrictive same-origin security policy', async () => {
  const response = await fetch(baseUrl);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(await response.text(), /Allt börjar med/);
});

test('health reveals readiness only, not configuration values', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.deepEqual(Object.keys(payload), ['ready']);
  assert.equal(typeof payload.ready, 'boolean');
});

test('rejects incomplete story input before calling the provider', async () => {
  const response = await fetch(`${baseUrl}/api/story`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ character: 'En räv' })
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Plats/);
});

test('rejects incomplete illustration input before calling the provider', async () => {
  const response = await fetch(`${baseUrl}/api/illustration`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ scene: 'En skogsglänta' })
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Karaktär/);
});

test('does not ship provider SDK or server environment references to the browser', async () => {
  const response = await fetch(`${baseUrl}/app.js`);
  assert.equal(response.status, 200);
  const script = await response.text();
  assert.doesNotMatch(script, /process\.env|new OpenAI\s*\(/);
  assert.match(script, /\/api\/story/);
});
