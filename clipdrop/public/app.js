const $ = id => document.getElementById(id), slug = location.pathname.replace(/\//g, '');
let P, cat;
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function pick(c) {
  cat = c; $('ct').textContent = c.title; $('ch').textContent = c.hint; $('out').innerHTML = '';
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.id === c.id));
  document.documentElement.style.setProperty('--ac', c.id === 'hd' ? '#ffbd00' : c.id === 'mp3' || c.id === 'audio' ? '#ffe45c' : '#ffd400');
}
fetch('/api/platforms').then(r => r.json()).then(l => {
  P = l.find(p => p.slug === slug); if (!P) return location.replace('/');
  document.title = `${P.name} Downloader – CLIPDROP`;
  document.querySelector('meta[name=description]').content = `Download ${P.name} videos and audio online. ${P.desc}. No account needed.`;
  $('h1').textContent = `${P.name} downloader`; $('desc').textContent = `${P.desc}. Paste a ${P.name} link, process it, then download.`;
  $('mark').textContent = P.mark; $('mark').style.setProperty('--c', P.color);
  $('tabs').innerHTML = P.categories.map(c => `<button class="tab" role="tab" data-id="${c.id}">${esc(c.label)}</button>`).join('');
  $('tabs').onclick = e => { const t = e.target.closest('.tab'); if (t) pick(P.categories.find(c => c.id === t.dataset.id)); };
  pick(P.categories[0]);
});
async function run() {
  const url = $('url').value.trim(), out = $('out'), b = $('go');
  if (!url) { out.innerHTML = '<div class="err">Paste a link first.</div>'; return; }
  b.disabled = true; b.innerHTML = '<span class="spin"></span>Processing'; out.innerHTML = '';
  try {
    const r = await fetch('/api/process', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ platform: slug, category: cat.id, url }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.message || 'Processing failed.');
    const media = d.kind === 'audio' ? `<audio controls src="${esc(d.preview)}"></audio>` : d.preview ? `<video controls playsinline preload="metadata" poster="${esc(d.thumbnail)}" src="${esc(d.preview)}"></video>` : `<img alt="" src="${esc(d.thumbnail)}">`;
    out.innerHTML = `<div class="res"><div>${media}</div><div><h4>${esc(d.title)}</h4><small>${esc(d.author)}</small><div class="opts">${d.options.map(o => `<a class="btn" href="${esc(o.href)}" download>${esc(o.label)}</a>`).join('')}</div></div></div>`;
  } catch (e) {
    out.innerHTML = `<div class="err">${esc(e instanceof TypeError ? 'Network error. Check your connection and try again.' : e.message)}</div>`;
  } finally { b.disabled = false; b.textContent = 'Process link'; }
}
$('go').onclick = run; $('url').onkeydown = e => e.key === 'Enter' && run();
