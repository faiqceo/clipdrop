const express = require('express'), path = require('path'), crypto = require('crypto'), { Readable } = require('stream'), { pipeline } = require('stream/promises');
const platforms = require('./platforms');
const app = express();
app.use(express.json({ limit: '10kb' }));
const SECRET = process.env.SECRET || crypto.randomBytes(16).toString('hex');
const sign = value => crypto.createHmac('sha256', SECRET).update(value).digest('hex').slice(0, 32);
const mediaHeaders = headers => Object.fromEntries(Object.entries(headers || {}).filter(([key, value]) =>
  /^(accept|accept-language|origin|referer|user-agent|sec-fetch-(dest|mode|site|user))$/i.test(key) &&
  typeof value === 'string' && !/[\r\n]/.test(value)
));
const token = (url, headers) => {
  const payload = Buffer.from(JSON.stringify({ url, headers: mediaHeaders(headers) })).toString('base64url');
  return payload + '.' + sign(payload);
};
const mediaHref = (value, headers, filename, inline = false) => {
  const url = new URL(value);
  if (!/^https?:$/.test(url.protocol)) throw new Error('Extractor returned an unsupported media URL');
  return `/api/download?t=${token(url.href, headers)}&name=${encodeURIComponent(filename)}${inline ? '&inline=1' : ''}`;
};
const bad = (res, code, error, message) => res.status(code).json({ error, message });

app.get('/healthz', (_, res) => res.status(200).type('text').send('ok'));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h', extensions: ['html'] }));
app.get('/api/platforms', (_, res) => res.json(Object.entries(platforms).map(([slug, p]) => ({ slug, ...p.meta }))));

app.post('/api/process', async (req, res) => {
  const { platform, category, url } = req.body || {};
  const p = platforms[platform];
  if (!p) return bad(res, 400, 'unsupported', 'This platform is not supported.');
  if (!p.meta.categories.some(c => c.id === category)) return bad(res, 400, 'unsupported', 'Unknown download type.');
  let u;
  try { u = new URL(String(url).trim()); if (!/^https?:$/.test(u.protocol)) throw 0; } catch { return bad(res, 400, 'invalid_url', 'That does not look like a valid link. Paste the full URL.'); }
  if (!p.match.test(u.hostname)) return bad(res, 400, 'wrong_platform', `This link is not from ${p.meta.name}. Use the matching platform page.`);
  try {
    const out = await p.process(u.href, category);
    const previewHeaders = out.previewHeaders || out.options[0] && out.options[0].headers;
    out.options = out.options.map(o => ({
      label: o.label,
      href: mediaHref(o.url, o.headers, o.filename)
    }));
    if (out.preview) out.preview = mediaHref(out.preview, previewHeaders, 'preview', true);
    res.json(out);
  } catch (e) {
    if (e.code === 'unavailable') return bad(res, 404, 'unavailable', 'This media is private, removed, or unavailable.');
    if (e.code === 'dependency_missing') return bad(res, 503, 'dependency_missing', 'yt-dlp is not installed on this server. Install it or deploy using the Dockerfile.');
    console.error(platform, e.message);
    bad(res, 502, 'failed', 'Processing failed. Try again in a moment.');
  }
});

// Streams the media through the server so browsers download instead of playing; only URLs we issued (HMAC-signed) are fetched.
app.get('/api/download', async (req, res) => {
  const [payload, sig] = String(req.query.t || '').split('.');
  const expected = payload && sign(payload);
  const signature = Buffer.from(sig || '');
  const expectedSignature = Buffer.from(expected || '');
  if (!sig || !expected || signature.length !== expectedSignature.length || !crypto.timingSafeEqual(signature, expectedSignature)) return res.sendStatus(403);
  let media;
  try { media = JSON.parse(Buffer.from(payload, 'base64url').toString()); } catch { return res.sendStatus(400); }
  let url;
  try {
    url = new URL(media.url);
    if (!/^https?:$/.test(url.protocol)) return res.sendStatus(400);
  } catch { return res.sendStatus(400); }
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', ...mediaHeaders(media.headers) },
      signal: AbortSignal.timeout(60_000)
    });
    if (!r.ok) return res.sendStatus(502);
    if (!r.body) return res.sendStatus(502);
    const name = String(req.query.name || 'clipdrop').replace(/[^\w.\- ]/g, '_').slice(0, 180) || 'clipdrop';
    res.set({
      'Content-Type': r.headers.get('content-type') || 'application/octet-stream',
      'Content-Disposition': `${req.query.inline === '1' ? 'inline' : 'attachment'}; filename="${name}"`,
      'X-Content-Type-Options': 'nosniff'
    });
    await pipeline(Readable.fromWeb(r.body), res);
  } catch (e) {
    if (!res.headersSent && !res.destroyed) res.sendStatus(502);
    else if (!res.destroyed) res.destroy(e);
  }
});

app.get('/:slug', (req, res, next) => platforms[req.params.slug] ? res.sendFile(path.join(__dirname, 'public/platform.html')) : next());
app.use((_, res) => res.status(404).sendFile(path.join(__dirname, 'public/index.html')));

if (require.main === module) app.listen(process.env.PORT || 3000, () => console.log('CLIPDROP running'));
module.exports = app;
