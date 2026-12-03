const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const platforms = require('../platforms');
const app = require('../server');

const originalFetch = global.fetch;
let server;
let origin;
const mockPlatform = {
  meta: { name: 'Test', categories: [{ id: 'video' }] },
  match: /^media\.example$/,
  async process() {
    const url = 'https://cdn.example/video.mp4';
    const headers = { 'user-agent': 'extractor-test', referer: 'https://media.example/watch' };
    return {
      title: 'Test video',
      kind: 'video',
      preview: url,
      previewHeaders: headers,
      options: [{ label: 'Download MP4', url, headers, filename: 'video.mp4' }]
    };
  }
};

before(async () => {
  platforms.__test = mockPlatform;
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  global.fetch = originalFetch;
  delete platforms.__test;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test('download links proxy media with extractor headers and support inline preview', async () => {
  let receivedHeaders;
  global.fetch = async (url, options) => {
    assert.equal(String(url), 'https://cdn.example/video.mp4');
    receivedHeaders = options.headers;
    return new Response('media bytes', { headers: { 'content-type': 'video/mp4' } });
  };

  const processed = await originalFetch(`${origin}/api/process`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ platform: '__test', category: 'video', url: 'https://media.example/watch' })
  });
  assert.equal(processed.status, 200);
  const result = await processed.json();
  assert.match(result.preview, /inline=1$/);

  const preview = await originalFetch(`${origin}${result.preview}`);
  assert.equal(await preview.text(), 'media bytes');
  assert.equal(preview.headers.get('content-disposition'), 'inline; filename="preview"');
  assert.equal(receivedHeaders['user-agent'], 'extractor-test');
  assert.equal(receivedHeaders.referer, 'https://media.example/watch');

  const download = await originalFetch(`${origin}${result.options[0].href}`);
  assert.equal(await download.text(), 'media bytes');
  assert.equal(download.headers.get('content-disposition'), 'attachment; filename="video.mp4"');
});

test('download rejects forged media tokens', async () => {
  const response = await originalFetch(`${origin}/api/download?t=eyJ1cmwiOiJodHRwczovL2Nkbi5leGFtcGxlL3ZpZGVvLm1wNCJ9.00000000000000000000000000000000`);
  assert.equal(response.status, 403);
});

test('Pinterest links must use an actual Pinterest domain', () => {
  assert.equal(platforms.pinterest.match.test('pinterest.com'), true);
  assert.equal(platforms.pinterest.match.test('pinterest.co.uk'), true);
  assert.equal(platforms.pinterest.match.test('pinterest.com.attacker.example'), false);
});
