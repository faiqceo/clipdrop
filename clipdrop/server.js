const express = require('express'), path = require('path'), crypto = require('crypto'), { Readable } = require('stream');
const platforms = require('./platforms');
const app = express();
app.use(express.json({ limit: '10kb' }));
const SECRET = process.env.SECRET || crypto.randomBytes(16).toString('hex');
const sign = u => crypto.createHmac('sha256', SECRET).update(u).digest('hex').slice(0, 32);
const token = u => Buffer.from(u).toString('base64url') + '.' + sign(u);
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
    out.options = out.options.map(o => ({ label: o.label, href: `/api/download?t=${token(o.url)}&name=${encodeURIComponent(o.filename)}` }));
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
  const [b, sig] = String(req.query.t || '').split('.');
  let url; try { url = Buffer.from(b, 'base64url').toString(); } catch { return res.sendStatus(400); }
  if (!sig || sig !== sign(url)) return res.sendStatus(403);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!r.ok) return res.sendStatus(502);
    const name = String(req.query.name || 'clipdrop').replace(/[^\w.\- ]/g, '_');
    res.set({ 'Content-Type': r.headers.get('content-type') || 'application/octet-stream', 'Content-Disposition': `attachment; filename="${name}"` });
    if (r.headers.get('content-length')) res.set('Content-Length', r.headers.get('content-length'));
    Readable.fromWeb(r.body).on('error', () => res.end()).pipe(res);
  } catch { res.sendStatus(502); }
});

app.get('/:slug', (req, res, next) => platforms[req.params.slug] ? res.sendFile(path.join(__dirname, 'public/platform.html')) : next());
app.use((_, res) => res.status(404).sendFile(path.join(__dirname, 'public/index.html')));

if (require.main === module) app.listen(process.env.PORT || 3000, () => console.log('CLIPDROP running'));
module.exports = app;
