// Generic extractor for platforms supported by yt-dlp (must be installed on the host; see Dockerfile).
const { execFile } = require('child_process');
const args = url => [
  '-J', '--no-playlist', '--no-warnings',
  ...(process.env.YTDLP_ARGS || '--js-runtimes node').split(/\s+/).filter(Boolean),
  url
];
const run = url => new Promise((ok, no) => {
  const finish = (e, out, se, triedPython = false) => {
    // On Windows, pip may install yt-dlp as a Python module without adding
    // yt-dlp.exe to PATH. Try the module before reporting it as missing.
    if (e && e.code === 'ENOENT' && !triedPython) {
      return execFile('python', ['-m', 'yt_dlp', ...args(url)], { maxBuffer: 30e6, timeout: 45e3 }, (pe, po, pse) => finish(pe, po, pse, true));
    }
    if (e) {
      const message = se || e.message;
      const code = e.code === 'ENOENT' || /No module named ['"]?yt_dlp/i.test(message) ? 'dependency_missing' : /private|unavailable|not available|removed|login|age/i.test(message) ? 'unavailable' : 'failed';
      return no(Object.assign(new Error(message), { code }));
    }
    try { ok(JSON.parse(out)); } catch (x) { no(x); }
  };
  execFile('yt-dlp', args(url), { maxBuffer: 30e6, timeout: 45e3 }, finish);
});
const defs = { video: { id: 'video', label: 'Video', title: 'Video', hint: 'MP4 in available qualities' }, audio: { id: 'audio', label: 'Audio', title: 'Audio', hint: 'Audio track only' } };
const directHttp = f => f.url && (f.protocol === 'http' || f.protocol === 'https') && /^https?:\/\//i.test(f.url);
module.exports = (meta, match, ids = ['video', 'audio']) => ({
  meta: { ...meta, categories: ids.map(i => defs[i]) }, match,
  async process(url, category) {
    const i = await run(url), f = i.formats || [], name = (i.id || 'clipdrop');
    let options = [];
    if (category === 'video') {
      const seen = new Set();
      options = f.filter(x => x.vcodec !== 'none' && x.acodec !== 'none' && x.ext === 'mp4' && directHttp(x))
        .sort((a, b) => (b.height || 0) - (a.height || 0))
        .filter(x => !seen.has(x.height) && seen.add(x.height))
        .map(x => ({ label: `Download MP4${x.height ? ' ' + x.height + 'p' : ''}`, url: x.url, headers: x.http_headers || i.http_headers, filename: `${name}-${x.height || 'video'}.mp4` }));
    } else {
      const a = f.filter(x => x.vcodec === 'none' && x.acodec !== 'none' && directHttp(x)).sort((x, y) => (y.abr || 0) - (x.abr || 0))[0];
      if (a) options = [{ label: `Download audio (${a.ext})`, url: a.url, headers: a.http_headers || i.http_headers, filename: `${name}.${a.ext}` }];
    }
    if (!options.length) throw Object.assign(new Error('no formats'), { code: 'unavailable' });
    return { title: i.title || 'Media', author: i.uploader, thumbnail: i.thumbnail, kind: category === 'audio' ? 'audio' : 'video', preview: options[0].url, previewHeaders: options[0].headers, options };
  }
});
