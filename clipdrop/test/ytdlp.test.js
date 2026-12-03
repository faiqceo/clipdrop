const assert = require('node:assert/strict');
const { test } = require('node:test');
const childProcess = require('node:child_process');

test('yt-dlp runtime arguments are included and incomplete segment formats are excluded', async () => {
  const originalExecFile = childProcess.execFile;
  const originalArgs = process.env.YTDLP_ARGS;
  let invocation;
  delete process.env.YTDLP_ARGS;
  childProcess.execFile = (command, args, options, callback) => {
    invocation = { command, args, options };
    callback(null, JSON.stringify({
      id: 'clip',
      title: 'Test clip',
      formats: [
        { format_id: 'muxed', url: 'https://cdn.example/muxed.mp4', protocol: 'https', ext: 'mp4', vcodec: 'avc1', acodec: 'aac', height: 720 },
        { format_id: 'segments', url: 'https://cdn.example/manifest.m3u8', protocol: 'm3u8_native', ext: 'mp4', vcodec: 'avc1', acodec: 'aac', height: 1080 }
      ]
    }), '');
  };

  try {
    delete require.cache[require.resolve('../platforms/ytdlp')];
    const createPlatform = require('../platforms/ytdlp');
    const platform = createPlatform({ name: 'Test' }, /^media\.example$/);
    const result = await platform.process('https://media.example/watch', 'video');

    assert.equal(invocation.command, 'yt-dlp');
    assert.deepEqual(invocation.args.slice(0, 5), ['-J', '--no-playlist', '--no-warnings', '--js-runtimes', 'node']);
    assert.equal(result.options.length, 1);
    assert.equal(result.options[0].url, 'https://cdn.example/muxed.mp4');
  } finally {
    childProcess.execFile = originalExecFile;
    if (originalArgs === undefined) delete process.env.YTDLP_ARGS;
    else process.env.YTDLP_ARGS = originalArgs;
  }
});
