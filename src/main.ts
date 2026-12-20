import './style.css';
import data from './content.json';
type Partner = { id: string | null; name: string | null; marriageDate: string | null; marriagePlace: string | null };
type Person = { id: string; name: string; tree: string; branch: string; generation: number; birthDate: string | null; deathDate: string | null; role: string | null; places: string[]; parents: string[]; partners: Partner[]; children: string[]; siblings: string[]; related: { id: string; label?: string }[]; sources: string[]; notes: string };
type Source = { id: string; tree: string; file: string; image: string; title: string; readability: string; people: string[]; summary: string };
type Tree = { id: string; title: string; subtitle: string; period: string; body: string };
const D = data as unknown as { trees: Tree[]; people: Person[]; sources: Source[] };
const P = new Map(D.people.map(p => [p.id, p])); const S = new Map(D.sources.map(s => [s.image, s]));
const BASE = import.meta.env.BASE_URL; const app = document.getElementById('app')!;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const img = (i: string) => BASE + 'images/' + i, th = (i: string) => BASE + 'thumbs/' + i;
const life = (p: Person) => [p.birthDate && '* ' + p.birthDate, p.deathDate && '† ' + p.deathDate].filter(Boolean).join('  ');
const pl = (id: string) => { const p = P.get(id); return p ? '<a class="chip" href="#/p/' + id + '">' + esc(p.name) + '</a>' : esc(id); };
const st = { q: '', tree: '', branch: '', gen: '', sort: 'gen', g: { mode: '1', tree: '', branch: '', ep: true, em: true, es: true, er: true } };
let hist: string[] = [];
// Theme
document.getElementById('theme')!.onclick = () => { const r = document.documentElement; const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; r.dataset.theme = dark ? 'light' : 'dark'; localStorage.setItem('theme', r.dataset.theme); };
// Lightbox
const lb = document.getElementById('lb')!;
function openLb(i: string) { const s = S.get(i); lb.hidden = false; lb.innerHTML = '<div class="lbb"><span>' + esc(s ? s.file + ' – ' + s.title : i) + '</span><span><button id="lz">🔍 Zoom</button> <a href="' + img(i) + '" target="_blank" style="color:#fff">Original</a> <button id="lx">✕</button></span></div><div class="lbi"><img src="' + img(i) + '" alt="' + esc(i) + '"></div>'; lb.querySelector('#lx')!.addEventListener('click', () => (lb.hidden = true)); const im = lb.querySelector('img')!; lb.querySelector('#lz')!.addEventListener('click', () => im.classList.toggle('z')); im.onclick = () => im.classList.toggle('z'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') lb.hidden = true; });
document.addEventListener('click', e => { const t = (e.target as HTMLElement).closest('[data-lb]') as HTMLElement | null; if (t) { e.preventDefault(); openLb(t.dataset.lb!); } });
const thumbs = (imgs: string[]) => '<div class="thumbs">' + imgs.map(i => { const s = S.get(i); return '<figure><img loading="lazy" src="' + th(i) + '" data-lb="' + i + '" alt="' + esc(i) + '"><figcaption><a href="#/s/' + encodeURIComponent(i) + '">' + esc(s?.file ?? i) + '</a><br><span class="mut">' + esc(s?.title ?? '') + '</span></figcaption></figure>'; }).join('') + '</div>';
const opts = (vals: (string | number)[], cur: string, all: string) => '<option value="">' + all + '</option>' + vals.map(v => '<option' + (String(v) === cur ? ' selected' : '') + '>' + v + '</option>').join('');
const uniq = <T,>(a: T[]) => [...new Set(a)].sort() as T[];
// Personen
function people() {
  const q = st.q.toLowerCase();
  let L = D.people.filter(p => (!q || (p.name + ' ' + p.places.join(' ') + ' ' + (p.role ?? '') + ' ' + p.notes).toLowerCase().includes(q)) && (!st.tree || p.tree === st.tree) && (!st.branch || p.branch === st.branch) && (!st.gen || String(p.generation) === st.gen));
  L = L.sort((a, b) => st.sort === 'name' ? a.name.localeCompare(b.name, 'de') : a.generation - b.generation || a.name.localeCompare(b.name, 'de'));
  app.innerHTML = D.trees.map(t => '<div class="card"><h1>' + esc(t.title) + '</h1><div class="mut">' + esc(t.subtitle) + ' · ' + esc(t.period) + '</div></div>').join('') +
    '<div class="bar"><input id="q" type="search" placeholder="Name, Ort, Notiz suchen…" value="' + esc(st.q) + '"></div><details class="f"' + (st.tree || st.branch || st.gen ? ' open' : '') + '><summary>Filter & Sortierung</summary><div>' +
    '<select id="ft">' + opts(uniq(D.people.map(p => p.tree)), st.tree, 'Alle Stammbäume') + '</select><select id="fb">' + opts(uniq(D.people.map(p => p.branch)), st.branch, 'Alle Zweige') + '</select><select id="fg">' + opts([...new Set(D.people.map(p => p.generation))].sort((a, b) => a - b), st.gen, 'Alle Generationen') + '</select><select id="fs"><option value="gen">nach Generation</option><option value="name"' + (st.sort === 'name' ? ' selected' : '') + '>nach Name</option></select></div></details>' +
    '<p class="mut">' + L.length + ' von ' + D.people.length + ' Personen</p><div class="list">' + L.map(p => '<a class="row" href="#/p/' + p.id + '"><b>' + esc(p.name) + '</b><br><small>Gen. ' + p.generation + ' · ' + esc(p.branch) + (life(p) ? ' · ' + esc(life(p)) : '') + '</small></a>').join('') + '</div>';
  const q1 = app.querySelector('#q') as HTMLInputElement; q1.oninput = () => { st.q = q1.value; const pos = q1.selectionStart; people(); const n = app.querySelector('#q') as HTMLInputElement; n.focus(); n.setSelectionRange(pos, pos); };
  for (const [s, k] of [['#ft', 'tree'], ['#fb', 'branch'], ['#fg', 'gen'], ['#fs', 'sort']] as const) (app.querySelector(s) as HTMLSelectElement).onchange = e => { (st as any)[k] = (e.target as HTMLSelectElement).value; people(); };
}
function person(id: string) {
  const p = P.get(id); if (!p) return (app.innerHTML = '<p>Person nicht gefunden.</p>');
  const prev = hist.length > 1 ? hist[hist.length - 2] : '';
  app.innerHTML = '<div class="back"><a class="chip" href="#/">← Alle Personen</a>' + (prev && prev !== location.hash ? '<a class="chip" href="#" id="bk">← Zurück</a>' : '') + '<a class="chip" href="#/graph/' + id + '">🕸️ Im Graph anzeigen</a></div>' +
    '<div class="card"><h1>' + esc(p.name) + '</h1><div class="mut">Stammbaum ' + esc(p.tree) + ' · Zweig ' + esc(p.branch) + ' · Generation ' + p.generation + '</div>' + (p.role ? '<p><i>' + esc(p.role) + '</i></p>' : '') +
    '<p><b>Geboren:</b> ' + esc(p.birthDate ?? '–') + '<br><b>Gestorben:</b> ' + esc(p.deathDate ?? '–') + (p.places.length ? '<br><b>Orte:</b> ' + esc(p.places.join(', ')) : '') + '</p><h2>Details</h2><p>' + esc(p.notes || '–') + '</p></div>' +
    '<div class="card"><h2>Familie</h2>' + [['Eltern', p.parents], ['Kinder', p.children], ['Geschwister', p.siblings]].filter(x => x[1].length).map(([t, l]) => '<p><b>' + t + ':</b><br>' + (l as string[]).map(pl).join('') + '</p>').join('') +
    p.partners.map(q => '<p><b>Partner/in:</b> ' + (q.id ? pl(q.id) : esc(q.name ?? '?')) + ' <span class="mut">' + esc([q.marriageDate && 'Heirat ' + q.marriageDate, q.marriagePlace].filter(Boolean).join(', ')) + '</span></p>').join('') +
    p.related.map(r => '<p><b>' + esc(r.label ?? 'Verwandt') + ':</b> ' + pl(r.id) + '</p>').join('') + '</div><div class="card"><h2>Quellen (Originalfotos)</h2>' + thumbs(p.sources) + '</div>';
  const bk = app.querySelector('#bk'); if (bk) bk.addEventListener('click', e => { e.preventDefault(); hist.pop(); history.back(); });
}
// Graph
type E = [string, string, string];
function edges(ids: Set<string>) { const out: E[] = []; const seen = new Set<string>(); const add = (a: string, b: string, c: string) => { const k = [a, b].sort().join() + c; if (ids.has(a) && ids.has(b) && !seen.has(k)) { seen.add(k); out.push([a, b, c]); } };
  for (const id of ids) { const p = P.get(id)!; if (st.g.ep) p.children.forEach(c => add(id, c, 'p')); if (st.g.em) p.partners.forEach(q => q.id && add(id, q.id, 'm')); if (st.g.es) p.siblings.forEach(s => add(id, s, 's')); if (st.g.er) p.related.forEach(r => add(id, r.id, 'r')); } return out; }
const nb = (id: string) => { const p = P.get(id)!; return { up: p.parents, side: [...p.partners.map(q => q.id!).filter(Boolean), ...p.siblings, ...p.related.map(r => r.id)], down: p.children }; };
const pass = (id: string) => { const p = P.get(id); return !!p && (!st.g.tree || p.tree === st.g.tree) && (!st.g.branch || p.branch === st.g.branch); };
function svgOf(pos: Map<string, [number, number]>, sel: string, W: number, H: number, nw = 120) {
  const es = edges(new Set(pos.keys()));
  return '<svg id="g" viewBox="0 0 ' + W + ' ' + H + '" style="height:' + Math.min(H, 640) + 'px;max-height:75vh">' + '<g id="vp">' + es.map(([a, b, c]) => { const [x1, y1] = pos.get(a)!, [x2, y2] = pos.get(b)!; return '<line class="e-' + c + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke-width="1.5"/>'; }).join('') +
    [...pos].map(([id, [x, y]]) => { const p = P.get(id)!; const n = p.name.length > 18 ? p.name.slice(0, 17) + '…' : p.name; return '<g class="n' + (id === sel ? ' sel' : '') + '" data-id="' + id + '"><rect x="' + (x - nw / 2) + '" y="' + (y - 17) + '" width="' + nw + '" height="34" rx="8"/><text x="' + x + '" y="' + (y - 2) + '" text-anchor="middle">' + esc(n) + '</text><text x="' + x + '" y="' + (y + 11) + '" text-anchor="middle" style="font-size:9px;fill:var(--mut)">' + esc(p.birthDate ? String(p.birthDate).slice(0, 14) : 'Gen. ' + p.generation) + '</text></g>'; }).join('') + '</g></svg>';
}
function graph(id?: string) {
  const g = st.g; if (!id && g.mode !== 'all') id = D.people[0].id;
  const pos = new Map<string, [number, number]>(); let W = 380, H = 560;
  if (g.mode === 'all') {
    const gens = [...new Set(D.people.map(p => p.generation))].sort((a, b) => a - b); const by = gens.map(n => D.people.filter(p => p.generation === n && pass(p.id)).sort((a, b) => a.branch.localeCompare(b.branch) || a.name.localeCompare(b.name)));
    W = Math.max(400, Math.max(...by.map(l => l.length)) * 135 + 40); H = gens.length * 90 + 40; by.forEach((l, gi) => l.forEach((p, i) => pos.set(p.id, [W / 2 + (i - (l.length - 1) / 2) * 135, 50 + gi * 90])));
  } else {
    const c = id!; const n = nb(c); const row = (l: string[], y: number, w = W) => { l = l.filter(pass).filter(x => !pos.has(x)); const step = Math.min(130, (w - 40) / Math.max(1, l.length)); const nw = Math.max(1, l.length); l.forEach((x, i) => pos.set(x, [W / 2 + (i - (nw - 1) / 2) * step, y])); };
    if (g.mode === '1') { const cols = (l: string[]) => Math.ceil(l.length / 3); pos.set(c, [W / 2, 270]); const put = (l: string[], y0: number, dir: number) => { l = l.filter(pass).filter(x => !pos.has(x)); l.forEach((x, i) => { const r = Math.floor(i / 3), k = i % 3, cnt = Math.min(3, l.length - r * 3); pos.set(x, [W / 2 + (k - (cnt - 1) / 2) * 125, y0 + dir * r * 48]); }); return cols(l); };
      put(n.up, 150, -1); const side = n.side.filter(pass); side.forEach((x, i) => { if (!pos.has(x)) pos.set(x, [i % 2 ? W - 62 : 62, 270 + Math.floor(i / 2) * 44 + (i > 1 ? 20 : 0)]); }); put(n.down, 400, 1); H = 560;
      [...pos.values()].forEach(([, y]) => (H = Math.max(H, y + 40)));
    } else { W = 1000; H = 620; pos.set(c, [W / 2, 310]); row(n.up, 170); row(n.side, 310 + 0); pos.delete(c); pos.set(c, [W / 2, 310]); row(n.down, 450);
      const l2u = n.up.flatMap(x => P.has(x) ? nb(x).up : []), l2d = n.down.flatMap(x => P.has(x) ? nb(x).down : []); row(l2u, 50); row(l2d, 570);
      const restSide = [...n.up, ...n.down].flatMap(x => P.has(x) ? nb(x).side : []); restSide.filter(pass).filter(x => !pos.has(x)).forEach((x, i) => pos.set(x, [70 + (i % 2) * (W - 140), 110 + i * 40])); [...pos.values()].forEach(([, y]) => (H = Math.max(H, y + 40))); }
    if (!pos.has(c)) pos.set(c, [W / 2, 270]);
  }
  const sel = id ?? '';
  const ck = (k: 'ep' | 'em' | 'es' | 'er', l: string) => '<label class="chip"><input type="checkbox" data-k="' + k + '"' + ((g as any)[k] ? ' checked' : '') + '> ' + l + '</label>';
  const sp = sel ? P.get(sel) : undefined;
  app.innerHTML = '<div class="bar"><select id="gm"><option value="1">Fokus 1 Stufe</option><option value="2"' + (g.mode === '2' ? ' selected' : '') + '>Fokus 2 Stufen</option><option value="all"' + (g.mode === 'all' ? ' selected' : '') + '>Gesamtgraph (Generationen)</option></select><select id="gp">' + D.people.slice().sort((a, b) => a.name.localeCompare(b.name, 'de')).map(p => '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></div>' +
    '<details class="f"><summary>Filter & Kanten</summary><div><select id="gt">' + opts(uniq(D.people.map(p => p.tree)), g.tree, 'Alle Stammbäume') + '</select><select id="gb">' + opts(uniq(D.people.map(p => p.branch)), g.branch, 'Alle Zweige') + '</select></div><p>' + ck('ep', 'Eltern–Kind') + ck('em', '<span style="color:#c0392b">Ehe</span>') + ck('es', '<span style="color:#2e86c1">Geschwister</span>') + ck('er', '<span style="color:#8e44ad">Weitere</span>') + '</p></details>' +
    '<div class="bar"><button id="zi">＋</button><button id="zo">－</button><button id="zr">⟲</button><span class="mut">Ziehen zum Verschieben, Tippen zum Auswählen</span></div>' + svgOf(pos, sel, W, H) +
    (sp ? '<div class="card"><b>' + esc(sp.name) + '</b><div class="mut">Gen. ' + sp.generation + ' · ' + esc(sp.branch) + ' ' + esc(life(sp)) + '</div><div class="bar" style="margin-top:.5rem"><a class="chip" href="#/graph/' + sp.id + '">🎯 Fokussieren</a><a class="chip" href="#/p/' + sp.id + '">📄 Vollprofil öffnen</a></div></div>' : '');
  const svg = app.querySelector('#g') as SVGSVGElement; let vb = [0, 0, W, H]; const setVb = () => svg.setAttribute('viewBox', vb.join(' '));
  const zoom = (f: number) => { const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2; vb[2] *= f; vb[3] *= f; vb[0] = cx - vb[2] / 2; vb[1] = cy - vb[3] / 2; setVb(); };
  if (g.mode === 'all' && sel && pos.has(sel)) { const [x, y] = pos.get(sel)!; vb = [x - 300, y - 250, 600, 500]; setVb(); }
  (app.querySelector('#zi') as HTMLElement).onclick = () => zoom(0.8); (app.querySelector('#zo') as HTMLElement).onclick = () => zoom(1.25); (app.querySelector('#zr') as HTMLElement).onclick = () => { vb = [0, 0, W, H]; setVb(); };
  svg.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
  let drag: [number, number] | null = null, moved = false;
  svg.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; moved = false; });
  svg.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (!moved) return; const s = vb[2] / svg.clientWidth; vb[0] -= dx * s; vb[1] -= dy * s; drag = [e.clientX, e.clientY]; setVb(); });
  svg.addEventListener('pointerup', e => { const n = (e.target as Element).closest('.n') as HTMLElement | null; drag = null; if (!moved && n) { const nid = n.dataset.id!; if (g.mode === 'all') { app.querySelectorAll('.n.sel').forEach(x => x.classList.remove('sel')); location.hash = '#/graph/' + nid; } else location.hash = '#/graph/' + nid; } });
  const re = () => graph(sel || undefined);
  (app.querySelector('#gm') as HTMLSelectElement).onchange = e => { g.mode = (e.target as HTMLSelectElement).value; re(); };
  (app.querySelector('#gp') as HTMLSelectElement).onchange = e => { location.hash = '#/graph/' + (e.target as HTMLSelectElement).value; };
  (app.querySelector('#gt') as HTMLSelectElement).onchange = e => { g.tree = (e.target as HTMLSelectElement).value; re(); };
  (app.querySelector('#gb') as HTMLSelectElement).onchange = e => { g.branch = (e.target as HTMLSelectElement).value; re(); };
  app.querySelectorAll('input[data-k]').forEach(c => ((c as HTMLInputElement).onchange = e => { (g as any)[(c as HTMLElement).dataset.k!] = (e.target as HTMLInputElement).checked; re(); }));
}
// Stammbaum
function tree() {
  const gens = [...new Set(D.people.map(p => p.generation))].sort((a, b) => a - b);
  const pos = new Map<string, [number, number]>(); const by = gens.map(n => D.people.filter(p => p.generation === n).sort((a, b) => a.branch.localeCompare(b.branch) || a.name.localeCompare(b.name)));
  const W = Math.max(...by.map(l => l.length)) * 135 + 40, H = gens.length * 90 + 40; by.forEach((l, gi) => l.forEach((p, i) => pos.set(p.id, [W / 2 + (i - (l.length - 1) / 2) * 135, 50 + gi * 90])));
  const sv = st.g; const keep = { ...sv }; Object.assign(sv, { ep: true, em: true, es: false, er: false }); const s = svgOf(pos, '', W, H); Object.assign(sv, keep);
  app.innerHTML = '<h1>Stammbaum & Generationen</h1><div class="card"><b>Generationen-Übersicht</b><p>' + by.map((l, i) => '<a class="chip" data-gen="gen' + gens[i] + '" href="javascript:void 0">Gen. ' + gens[i] + ' · ' + l.length + '</a>').join('') + '</p></div>' +
    '<div class="desk" style="overflow:auto">' + s.replace(/style="[^"]*"/, 'style="width:' + W + 'px;max-width:none;height:' + H + 'px"') + '</div><div class="mob">' + by.map((l, i) => '<div class="gen" id="gen' + gens[i] + '"><h2>Generation ' + gens[i] + '</h2><div class="list">' + l.map(p => '<a class="row" href="#/p/' + p.id + '"><b>' + esc(p.name) + '</b><br><small>' + esc(p.branch) + ' ' + esc(life(p)) + (p.parents.length ? ' · Kind von ' + esc(p.parents.map(x => P.get(x)?.name ?? x).join(' & ')) : '') + '</small></a>').join('') + '</div></div>').join('') + '</div>';
  app.querySelectorAll('[data-gen]').forEach(c => c.addEventListener('click', () => { const t = document.getElementById((c as HTMLElement).dataset.gen!); if (t && t.offsetParent) t.scrollIntoView({ behavior: 'smooth' }); }));
  app.querySelectorAll('.desk .n').forEach(n => n.addEventListener('click', () => (location.hash = '#/p/' + (n as HTMLElement).dataset.id)));
  const dk = app.querySelector('.desk') as HTMLElement; dk.scrollLeft = (W - dk.clientWidth) / 2;
}
// Quellen
let sq = '';
function sources() {
  const q = sq.toLowerCase(); const L = D.sources.filter(s => !q || (s.file + ' ' + s.title + ' ' + s.summary + ' ' + s.people.map(i => P.get(i)?.name).join(' ')).toLowerCase().includes(q));
  app.innerHTML = '<h1>Quellen & Originalfotos</h1>' + D.trees.map(t => '<details class="card"><summary><b>Hinweise zum Stammbaum ' + esc(t.title) + '</b></summary><div style="white-space:pre-wrap">' + esc(t.body) + '</div></details>').join('') + '<div class="bar"><input id="sq" type="search" placeholder="Foto, Inhalt, Person suchen…" value="' + esc(sq) + '"></div><p class="mut">' + L.length + ' von ' + D.sources.length + ' Fotos</p>' + thumbs(L.map(s => s.image));
  const i = app.querySelector('#sq') as HTMLInputElement; i.oninput = () => { sq = i.value; const p = i.selectionStart; sources(); const n = app.querySelector('#sq') as HTMLInputElement; n.focus(); n.setSelectionRange(p, p); };
}
function source(i: string) { const s = S.get(i); if (!s) return (app.innerHTML = '<p>Quelle nicht gefunden.</p>');
  app.innerHTML = '<div class="back"><a class="chip" href="#/sources">← Alle Quellen</a></div><div class="card"><h1>' + esc(s.title) + '</h1><div class="mut">' + esc(s.file) + ' · Lesbarkeit: ' + esc(s.readability) + '</div><p><img src="' + th(i) + '" data-lb="' + i + '" style="max-width:100%;max-height:60vh;border-radius:.6rem;cursor:zoom-in" alt="' + esc(s.file) + '"></p><h2>Inhalt</h2><p>' + esc(s.summary) + '</p><h2>Genannte Personen</h2><p>' + (s.people.map(pl).join('') || '–') + '</p></div>'; }
function route() {
  const h = location.hash || '#/'; if (hist[hist.length - 1] !== h) hist.push(h); const [, a, b] = h.split('/');
  document.querySelectorAll('.tabs a').forEach(x => x.classList.toggle('on', (x as HTMLElement).dataset.t === ({ p: 'p', '': 'p', graph: 'graph', tree: 'tree', sources: 'sources', s: 'sources' } as any)[a ?? '']));
  const id = b && decodeURIComponent(b);
  if (a === 'p' && id) person(id); else if (a === 'graph') graph(id || undefined); else if (a === 'tree') tree(); else if (a === 'sources') sources(); else if (a === 's' && id) source(id); else people();
  if (!(a === 'tree' && location.hash.includes('#gen'))) window.scrollTo(0, 0);
}
addEventListener('hashchange', route); route();
