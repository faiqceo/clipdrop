// Generic extractor for platforms supported by yt-dlp (must be installed on the host; see Dockerfile).
const { execFile } = require('child_process');
const run = url => new Promise((ok, no) => execFile('yt-dlp', ['-J', '--no-playlist', '--no-warnings', url], { maxBuffer: 30e6, timeout: 45e3 }, (e, out, se) => {
  if (e) return no(Object.assign(new Error(se || e.message), { code: e.code === 'ENOENT' ? 'dependency_missing' : /private|unavailable|not available|removed|login|age/i.test(se) ? 'unavailable' : 'failed' }));
  try { ok(JSON.parse(out)); } catch (x) { no(x); }
}));
const defs = { video: { id: 'video', label: 'Video', title: 'Video', hint: 'MP4 in available qualities' }, audio: { id: 'audio', label: 'Audio', title: 'Audio', hint: 'Audio track only' } };
module.exports = (meta, match, ids = ['video', 'audio']) => ({
  meta: { ...meta, categories: ids.map(i => defs[i]) }, match,
  async process(url, category) {
    const i = await run(url), f = i.formats || [], name = (i.id || 'clipdrop');
    let options = [];
    if (category === 'video') {
      const seen = new Set();
      options = f.filter(x => x.vcodec !== 'none' && x.acodec !== 'none' && x.ext === 'mp4' && x.url && x.protocol && x.protocol.startsWith('http'))
        .sort((a, b) => (b.height || 0) - (a.height || 0))
        .filter(x => !seen.has(x.height) && seen.add(x.height))
        .map(x => ({ label: `Download MP4${x.height ? ' ' + x.height + 'p' : ''}`, url: x.url, filename: `${name}-${x.height || 'video'}.mp4` }));
    } else {
      const a = f.filter(x => x.vcodec === 'none' && x.acodec !== 'none' && x.url).sort((x, y) => (y.abr || 0) - (x.abr || 0))[0];
      if (a) options = [{ label: `Download audio (${a.ext})`, url: a.url, filename: `${name}.${a.ext}` }];
    }
    if (!options.length) throw Object.assign(new Error('no formats'), { code: 'unavailable' });
    return { title: i.title || 'Media', author: i.uploader, thumbnail: i.thumbnail, kind: category === 'audio' ? 'audio' : 'video', preview: options[0].url, options };
  }
});
