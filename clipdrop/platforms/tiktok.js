// TikTok via the tikwm.com public API (third-party; rate-limited, may change).
const err = (m, code) => Object.assign(new Error(m), { code });
const cats = [
  { id: 'video', label: 'Video', title: 'Video without watermark', hint: 'Standard quality MP4' },
  { id: 'hd', label: 'HD video', title: 'HD video without watermark', hint: 'Highest quality available' },
  { id: 'mp3', label: 'MP3 audio', title: 'MP3 audio', hint: 'Sound extracted from the video' }
];
module.exports = {
  meta: { name: 'TikTok', desc: 'Videos without watermark, HD and MP3', color: '#25f4ee', mark: 'Tt', categories: cats },
  match: /(^|\.)tiktok\.com$/,
  async process(url, category) {
    const r = await fetch('https://www.tikwm.com/api/?hd=1&url=' + encodeURIComponent(url), {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(20_000)
    });
    if (!r.ok) throw err(`TikWM returned HTTP ${r.status}`, 'failed');
    const j = await r.json();
    if (j.code !== 0 || !j.data) throw err(j.msg || 'failed', /private|unavailable|removed|not exist/i.test(j.msg || '') ? 'unavailable' : 'failed');
    const d = j.data, base = (d.id || 'tiktok');
    const out = { title: d.title || 'TikTok video', author: d.author && d.author.nickname, thumbnail: d.cover, kind: category === 'mp3' ? 'audio' : 'video', options: [] };
    if (category === 'video') out.options.push({ label: 'Download MP4 (no watermark)', url: d.play, filename: base + '.mp4' });
    if (category === 'hd') { if (!d.hdplay) throw err('no hd', 'unavailable'); out.options.push({ label: 'Download HD MP4 (no watermark)', url: d.hdplay, filename: base + '-hd.mp4' }); }
    if (category === 'mp3') { if (!d.music) throw err('no audio', 'unavailable'); out.options.push({ label: 'Download MP3', url: d.music, filename: base + '.mp3' }); }
    out.preview = category === 'mp3' ? d.music : d.play;
    return out;
  }
};
