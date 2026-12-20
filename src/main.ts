import './style.css';
import data from './content.json';
import { buildPersonIssueUrl } from './issue-link.mjs';
import { mountStammbaumCanvas, renderMapsLink } from './stammbaum-canvas';
type Partner = { id: string | null; name: string | null; marriageDate: string | null; marriagePlace: string | null; note?: string | null };
type Person = { id: string; name: string; birthName?: string | null; tree: string; branch: string; generation: number; birthDate: string | null; birthPlace?: string | null; deathDate: string | null; deathPlace?: string | null; occupation?: string | null; role: string | null; places: string[]; parents: string[]; partners: Partner[]; children: string[]; siblings: string[]; related: { id: string; label?: string }[]; sources: string[]; notes: string };
type Source = { id: string; tree: string; key: string; file: string; image: string | null; title: string; readability: string; people: string[]; summary: string };
type Tree = { id: string; title: string; subtitle: string; period: string; body: string };
const D = data as unknown as { trees: Tree[]; people: Person[]; sources: Source[] };
const P = new Map(D.people.map(p => [p.id, p]));
const TREES = new Map(D.trees.map(t => [t.id, t]));
const S = new Map(D.sources.map(s => [s.key, s]));
const BASE = import.meta.env.BASE_URL; const app = document.getElementById('app')!;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const img = (i: string) => BASE + 'images/' + i, th = (i: string) => BASE + 'thumbs/' + i;
const life = (p: Person) => [p.birthDate && '* ' + p.birthDate, p.deathDate && '† ' + p.deathDate].filter(Boolean).join('  ');
const pl = (id: string) => { const p = P.get(id); return p ? '<a class="chip" href="#/p/' + id + '">' + esc(p.name) + '</a>' : esc(id); };
const TREE_BADGE: Record<string, string> = { fuerlinger: '<span class="tbadge tbadge-f">Fürlinger</span>', leitner: '<span class="tbadge tbadge-l">Leitner</span>' };
const fuerCount = D.people.filter(p => p.tree === 'fuerlinger').length;
const leitCount = D.people.filter(p => p.tree === 'leitner').length;
const st = { q: '', tree: '', branch: '', gen: '', sort: 'gen', limit: 150, g: { mode: '1', tree: '', branch: '', ep: true, em: true, es: true, er: true } };
let hist: string[] = [];

document.getElementById('theme')!.onclick = () => { const r = document.documentElement; const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; r.dataset.theme = dark ? 'light' : 'dark'; localStorage.setItem('theme', r.dataset.theme); };

const lb = document.getElementById('lb')!;
function openLb(i: string) { const s = S.get(i); lb.hidden = false; lb.innerHTML = '<div class="lbb"><span>' + esc(s ? s.file + ' – ' + s.title : i) + '</span><span><button id="lz">🔍 Zoom</button> <a href="' + img(i) + '" target="_blank" style="color:#fff">Original</a> <button id="lx">✕</button></span></div><div class="lbi"><img src="' + img(i) + '" alt="' + esc(i) + '"></div>'; lb.querySelector('#lx')!.addEventListener('click', () => (lb.hidden = true)); const im = lb.querySelector('img')!; lb.querySelector('#lz')!.addEventListener('click', () => im.classList.toggle('z')); im.onclick = () => im.classList.toggle('z'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') lb.hidden = true; });
document.addEventListener('click', e => { const t = (e.target as HTMLElement).closest('[data-lb]') as HTMLElement | null; if (t) { e.preventDefault(); openLb(t.dataset.lb!); } });

const sourceGrid = (keys: string[]) => {
  if (!keys.length) return '<p class="mut">Keine Quellen hinterlegt.</p>';
  return '<div class="thumbs">' + keys.map(k => {
    const s = S.get(k);
    if (s && s.image) {
      return '<figure><img loading="lazy" src="' + th(s.image) + '" data-lb="' + esc(s.image) + '" alt="' + esc(s.file) + '"><figcaption><a href="#/s/' + encodeURIComponent(k) + '">' + esc(s.file) + '</a><br><span class="mut">' + esc(s.title) + '</span></figcaption></figure>';
    }
    return '<figure class="doc-fig"><a class="doc-tile" href="#/s/' + encodeURIComponent(k) + '"><span class="doc-ico">📄</span><span class="doc-file">' + esc(s?.file ?? k) + '</span></a><figcaption><a href="#/s/' + encodeURIComponent(k) + '">' + esc(s?.title ?? k) + '</a><br><span class="mut">' + esc((s?.people.length ?? 0) + ' Personen') + '</span></figcaption></figure>';
  }).join('') + '</div>';
};

const opts = (vals: (string | number)[], cur: string, all: string) => '<option value="">' + all + '</option>' + vals.map(v => '<option' + (String(v) === cur ? ' selected' : '') + '>' + v + '</option>').join('');
const uniq = <T,>(a: T[]) => [...new Set(a)].sort() as T[];
const linePills = (cur: string, cls = 'line-pills') =>
  '<div class="' + cls + '" role="group" aria-label="Linie wählen">' +
  '<button type="button" class="lp-btn' + (cur === '' ? ' on' : '') + '" data-lp="">Alle (' + D.people.length + ')</button>' +
  '<button type="button" class="lp-btn lp-f' + (cur === 'fuerlinger' ? ' on' : '') + '" data-lp="fuerlinger">Fürlinger (' + fuerCount + ')</button>' +
  '<button type="button" class="lp-btn lp-l' + (cur === 'leitner' ? ' on' : '') + '" data-lp="leitner">Leitner (' + leitCount + ')</button>' +
  '</div>';

function people() {
  const q = st.q.toLowerCase();
  let L = D.people.filter(p => (!q || (p.name + ' ' + p.places.join(' ') + ' ' + (p.role ?? '') + ' ' + p.notes + ' ' + p.branch + ' ' + p.tree).toLowerCase().includes(q)) && (!st.tree || p.tree === st.tree) && (!st.branch || p.branch === st.branch) && (!st.gen || String(p.generation) === st.gen));
  L = L.sort((a, b) => st.sort === 'name' ? a.name.localeCompare(b.name, 'de') : a.generation - b.generation || a.name.localeCompare(b.name, 'de'));
  const shown = L.slice(0, st.limit);
  app.innerHTML =
    '<div class="tree-cards">' + D.trees.map(t => '<div class="card tree-card tree-card-' + esc(t.id) + '"><h1>' + esc(t.title) + '</h1><div class="mut">' + esc(t.subtitle) + ' · ' + esc(t.period) + '</div></div>').join('') + '</div>' +
    linePills(st.tree) +
    '<div class="bar"><input id="q" type="search" placeholder="Name, Ort, Notiz suchen…" value="' + esc(st.q) + '"></div><details class="f"' + (st.branch || st.gen ? ' open' : '') + '><summary>Weitere Filter & Sortierung</summary><div>' +
    '<select id="ft">' + opts(uniq(D.people.map(p => p.tree)), st.tree, 'Alle Stammbäume') + '</select>' +
    '<select id="fb">' + opts(uniq(D.people.filter(p => !st.tree || p.tree === st.tree).map(p => p.branch)), st.branch, 'Alle Zweige') + '</select>' +
    '<select id="fg">' + opts(uniq(D.people.map(p => p.generation)).sort((a, b) => a - b), st.gen, 'Alle Generationen') + '</select>' +
    '<select id="fs"><option value="gen"' + (st.sort === 'gen' ? ' selected' : '') + '>Sort: Generation</option><option value="name"' + (st.sort === 'name' ? ' selected' : '') + '>Sort: Name</option></select></div></details>' +
    '<p class="mut">' + (shown.length < L.length ? shown.length + ' von ' + L.length + ' Treffern (' + D.people.length + ' gesamt)' : L.length + ' von ' + D.people.length + ' Personen') + '</p>' +
    '<div class="list">' + shown.map(p => '<a class="row row-' + esc(p.tree) + '" href="#/p/' + p.id + '"><div class="row-head"><b>' + esc(p.name) + '</b>' + (TREE_BADGE[p.tree] || '') + '</div><small>Gen. ' + p.generation + ' · ' + esc(p.branch) + (life(p) ? ' · ' + esc(life(p)) : '') + '</small></a>').join('') + '</div>' +
    (shown.length < L.length ? '<p style="text-align:center;margin:1rem 0"><button id="more-p" type="button">Weitere ' + Math.min(200, L.length - shown.length) + ' Personen laden (' + (L.length - shown.length) + ' verbleibend)</button></p>' : '');
  const q1 = app.querySelector('#q') as HTMLInputElement; q1.oninput = () => { st.q = q1.value; st.limit = 150; const pos = q1.selectionStart; people(); const n = app.querySelector('#q') as HTMLInputElement; n.focus(); n.setSelectionRange(pos, pos); };
  app.querySelectorAll<HTMLButtonElement>('[data-lp]').forEach(b => b.onclick = () => { st.tree = b.dataset.lp || ''; st.branch = ''; st.limit = 150; people(); });
  for (const [s, k] of [['#ft', 'tree'], ['#fb', 'branch'], ['#fg', 'gen'], ['#fs', 'sort']] as const) (app.querySelector(s) as HTMLSelectElement).onchange = e => { (st as any)[k] = (e.target as HTMLSelectElement).value; st.limit = 150; people(); };
  app.querySelector('#more-p')?.addEventListener('click', () => { st.limit += 200; people(); });
}

function person(id: string) {
  const p = P.get(id); if (!p) return (app.innerHTML = '<p>Person nicht gefunden.</p>');
  const prev = hist.length > 1 ? hist[hist.length - 2] : '';
  app.innerHTML = '<div class="back"><a class="chip" href="#/p">← Alle Personen</a>' + (prev && prev !== location.hash ? '<a class="chip" href="#" id="bk">← Zurück</a>' : '') + '<a class="chip" href="#/tree/' + id + '">🌳 Im Stammbaum zentrieren</a><a class="chip" href="#/graph/' + id + '">🕸️ Im Graph anzeigen</a><a class="chip issue-link" href="' + esc(buildPersonIssueUrl(p, P, TREES)) + '" target="_blank" rel="noopener noreferrer" title="Öffnet ein vorausgefülltes GitHub-Issue zu dieser Person">✏️ Änderung per GitHub-Issue melden ↗</a></div>' +
    '<div class="card"><h1>' + esc(p.name) + ' ' + (TREE_BADGE[p.tree] || '') + '</h1><div class="mut">Stammbaum ' + esc(p.tree) + ' · Zweig ' + esc(p.branch) + ' · Generation ' + p.generation + '</div>' + (p.role ? '<p><i>' + esc(p.role) + '</i></p>' : '') +
    '<p><b>Geboren:</b> ' + esc(p.birthDate ?? '–') + '<br><b>Gestorben:</b> ' + esc(p.deathDate ?? '–') + (p.places.length ? '<br><b>Orte:</b> ' + p.places.map(pl => renderMapsLink(pl)).join(' ') : '') + '</p><h2>Details</h2><p>' + esc(p.notes || '–') + '</p></div>' +
    '<div class="card"><h2>Familie</h2>' + [['Eltern', p.parents], ['Kinder', p.children], ['Geschwister', p.siblings]].filter(x => x[1].length).map(([t, l]) => '<p><b>' + t + ':</b><br>' + (l as string[]).map(pl).join('') + '</p>').join('') +
    p.partners.map(q => '<p><b>Partner/in:</b> ' + (q.id ? pl(q.id) : esc(q.name ?? '?')) + ' <span class="mut">' + [q.marriageDate ? esc(q.marriageDate) : '', q.marriagePlace ? renderMapsLink(q.marriagePlace) : '', q.note ? esc(q.note) : ''].filter(Boolean).join(', ') + '</span></p>').join('') +
    p.related.map(r => '<p><b>' + esc(r.label ?? 'Verwandt') + ':</b> ' + pl(r.id) + '</p>').join('') + '</div><div class="card"><h2>Quellen</h2>' + sourceGrid(p.sources) + '</div>';
  const bk = app.querySelector('#bk'); if (bk) bk.addEventListener('click', e => { e.preventDefault(); hist.pop(); history.back(); });
}

type E = [string, string, string];
function edges(ids: Set<string>) { const out: E[] = []; const seen = new Set<string>(); const add = (a: string, b: string, c: string) => { const k = [a, b].sort().join() + c; if (ids.has(a) && ids.has(b) && !seen.has(k)) { seen.add(k); out.push([a, b, c]); } };
  for (const id of ids) { const p = P.get(id)!; if (st.g.ep) p.children.forEach(c => add(id, c, 'p')); if (st.g.em) p.partners.forEach(q => q.id && add(id, q.id, 'm')); if (st.g.es) p.siblings.forEach(s => add(id, s, 's')); if (st.g.er) p.related.forEach(r => add(id, r.id, 'r')); } return out; }
function neigh(id: string, hops: number) { const s = new Set([id]); let f = [id]; for (let i = 0; i < hops; i++) { const n: string[] = []; for (const x of f) { const p = P.get(x); if (!p) continue; for (const y of [...p.parents, ...p.children, ...p.siblings, ...p.partners.map(q => q.id).filter(Boolean) as string[], ...p.related.map(r => r.id)]) if (!s.has(y)) { s.add(y); n.push(y); } } f = n; } return s; }
function graph(focusId?: string) {
  const focus = focusId && P.has(focusId) ? focusId : (st.g.tree === 'leitner' ? 'p-michael-2-leitner' : 'f-ego-001');
  if (focusId && st.g.mode === 'all') st.g.mode = '1';
  let sub = st.g.mode === 'all' ? D.people.filter(p => (!st.g.tree || p.tree === st.g.tree) && (!st.g.branch || p.branch === st.g.branch)) : [...neigh(focus, Number(st.g.mode))].map(i => P.get(i)!).filter(Boolean);
  let capped = false;
  if (sub.length > 180) { sub = sub.slice(0, 180); capped = true; }
  const ids = new Set(sub.map(p => p.id)), E = edges(ids);
  const byGen = new Map<number, Person[]>(); sub.forEach(p => byGen.set(p.generation, [...(byGen.get(p.generation) ?? []), p]));
  const gens = [...byGen.keys()].sort((a, b) => a - b); const pos = new Map<string, [number, number]>();
  const W = 138, H = 34, GX = 18, GY = 54;
  gens.forEach((g, r) => byGen.get(g)!.sort((a, b) => a.name.localeCompare(b.name, 'de')).forEach((p, c) => pos.set(p.id, [c * (W + GX) + 20, r * (H + GY) + 20])));
  const maxW = Math.max(600, ...[...pos.values()].map(v => v[0] + W + 40)), maxH = Math.max(360, gens.length * (H + GY) + 40);
  const focusP = P.get(focus);
  app.innerHTML = '<h1>Beziehungsgraph</h1>' + linePills(st.g.tree) +
    '<div class="bar">' +
    '<select id="gm"><option value="1"' + (st.g.mode === '1' ? ' selected' : '') + '>1-Hop um Person</option><option value="2"' + (st.g.mode === '2' ? ' selected' : '') + '>2-Hops um Person</option><option value="all"' + (st.g.mode === 'all' ? ' selected' : '') + '>Ausschnitt / Linie</option></select>' +
    '<select id="gb">' + opts(uniq(D.people.filter(p => !st.g.tree || p.tree === st.g.tree).map(p => p.branch)), st.g.branch, 'Alle Zweige') + '</select>' +
    '<button id="gf">Einpassen</button></div>' +
    '<div class="bar" style="font-size:.85rem">' + [['ep', 'Eltern-Kind'], ['em', 'Partner'], ['es', 'Geschwister'], ['er', 'Verwandt']].map(([k, l]) => '<label><input type="checkbox" id="' + k + '"' + ((st.g as any)[k] ? ' checked' : '') + '> ' + l + '</label>').join(' ') + '</div>' +
    '<p class="mut">' + sub.length + ' Personen, ' + E.length + ' Kanten' + (focusP ? ' · Fokus: ' + esc(focusP.name) : '') + (capped ? ' (auf 180 Knoten begrenzt – für alle ' + D.people.length + ' Personen nutze den Tab „Stammbaum“)' : '') + '</p>' +
    '<div class="desk"><svg id="g" height="620" viewBox="0 0 ' + maxW + ' ' + maxH + '"><g id="vp">' +
    E.map(([a, b, c]) => { const [x1, y1] = pos.get(a)!, [x2, y2] = pos.get(b)!; return '<line class="e-' + c + '" x1="' + (x1 + W / 2) + '" y1="' + (y1 + H / 2) + '" x2="' + (x2 + W / 2) + '" y2="' + (y2 + H / 2) + '"/>'; }).join('') +
    sub.map(p => { const [x, y] = pos.get(p.id)!; return '<g class="n' + (p.id === focus ? ' sel' : '') + '" data-id="' + p.id + '" transform="translate(' + x + ',' + y + ')"><rect width="' + W + '" height="' + H + '" rx="8"/><text x="8" y="21">' + esc(p.name.slice(0, 19)) + '</text></g>'; }).join('') +
    '</g></svg></div><div class="mob"><p class="mut">Tipp: Im Tab „Stammbaum“ kannst du mobil frei zoomen und ziehen.</p>' + gens.map(g => '<div class="gen"><b>Generation ' + g + '</b><br>' + byGen.get(g)!.map(p => '<a class="chip" href="#/p/' + p.id + '">' + esc(p.name) + '</a>').join('') + '</div>').join('') + '</div>';
  app.querySelectorAll<HTMLButtonElement>('[data-lp]').forEach(b => b.onclick = () => { st.g.tree = b.dataset.lp || ''; st.g.branch = ''; graph(); });
  (app.querySelector('#gm') as HTMLSelectElement).onchange = e => { st.g.mode = (e.target as HTMLSelectElement).value; graph(focus); };
  (app.querySelector('#gb') as HTMLSelectElement).onchange = e => { st.g.branch = (e.target as HTMLSelectElement).value; st.g.mode = 'all'; graph(focus); };
  for (const k of ['ep', 'em', 'es', 'er'] as const) (app.querySelector('#' + k) as HTMLInputElement).onchange = e => { st.g[k] = (e.target as HTMLInputElement).checked; graph(focus); };
  const svg = app.querySelector('#g') as SVGSVGElement, vp = app.querySelector('#vp') as SVGGElement;
  let tx = 0, ty = 0, sc = 1, drag = false, sx = 0, sy = 0; const apply = () => vp.setAttribute('transform', 'translate(' + tx + ',' + ty + ') scale(' + sc + ')');
  (app.querySelector('#gf') as HTMLButtonElement).onclick = () => { tx = 0; ty = 0; sc = 1; apply(); };
  svg.onwheel = e => { e.preventDefault(); sc = Math.min(4, Math.max(0.3, sc * (e.deltaY < 0 ? 1.12 : 0.9))); apply(); };
  svg.onpointerdown = e => { if ((e.target as Element).closest('.n')) return; drag = true; sx = e.clientX - tx; sy = e.clientY - ty; svg.setPointerCapture(e.pointerId); };
  svg.onpointermove = e => { if (!drag) return; tx = e.clientX - sx; ty = e.clientY - sy; apply(); };
  svg.onpointerup = () => (drag = false);
  svg.querySelectorAll('.n').forEach(n => n.addEventListener('click', () => (location.hash = '#/p/' + (n as HTMLElement).dataset.id)));
}

let cleanupTree: (() => void) | null = null;
function tree(focusId?: string) {
  if (cleanupTree) { cleanupTree(); cleanupTree = null; }
  cleanupTree = mountStammbaumCanvas({ treesById: TREES,
    container: app,
    people: D.people,
    peopleById: P,
    sourcesByKey: S,
    initialFocusId: focusId,
    thumbUrl: th,
    onFocusChange: (id) => {
      const targetHash = '#/tree/' + encodeURIComponent(id);
      if (location.hash !== targetHash) history.replaceState(null, '', targetHash);
    },
  });
}

let sq = '';
let sTree = '';
function sources() {
  const q = sq.toLowerCase();
  const L = D.sources.filter(s => (!sTree || s.tree === sTree) && (!q || (s.file + ' ' + s.title + ' ' + s.summary + ' ' + s.people.map(i => P.get(i)?.name).join(' ')).toLowerCase().includes(q)));
  const photoCount = D.sources.filter(s => Boolean(s.image)).length;
  const docCount = D.sources.length - photoCount;
  app.innerHTML = '<h1>Quellen & Originalfotos</h1>' +
    D.trees.map(t => '<details class="card"><summary><b>Hinweise zum Stammbaum ' + esc(t.title) + '</b></summary><div style="white-space:pre-wrap">' + esc(t.body) + '</div></details>').join('') +
    '<div class="line-pills" role="group" aria-label="Quellen nach Linie">' +
      '<button type="button" class="lp-btn' + (sTree === '' ? ' on' : '') + '" data-slp="">Alle (' + D.sources.length + ')</button>' +
      '<button type="button" class="lp-btn lp-f' + (sTree === 'fuerlinger' ? ' on' : '') + '" data-slp="fuerlinger">Fürlinger-Dateien (' + docCount + ')</button>' +
      '<button type="button" class="lp-btn lp-l' + (sTree === 'leitner' ? ' on' : '') + '" data-slp="leitner">Leitner-Fotos (' + photoCount + ')</button>' +
    '</div>' +
    '<div class="bar"><input id="sq" type="search" placeholder="Quelle, Foto, Inhalt, Person suchen…" value="' + esc(sq) + '"></div>' +
    '<p class="mut">' + L.length + ' von ' + D.sources.length + ' Quellen</p>' +
    sourceGrid(L.map(s => s.key));
  const i = app.querySelector('#sq') as HTMLInputElement; i.oninput = () => { sq = i.value; const p = i.selectionStart; sources(); const n = app.querySelector('#sq') as HTMLInputElement; n.focus(); n.setSelectionRange(p, p); };
  app.querySelectorAll<HTMLButtonElement>('[data-slp]').forEach(b => b.onclick = () => { sTree = b.dataset.slp || ''; sources(); });
}

function source(key: string) {
  const s = S.get(key); if (!s) return (app.innerHTML = '<p>Quelle nicht gefunden.</p>');
  const preview = s.image
    ? '<p><img src="' + th(s.image) + '" data-lb="' + esc(s.image) + '" style="max-width:100%;max-height:60vh;border-radius:.6rem;cursor:zoom-in" alt="' + esc(s.file) + '"></p>'
    : '<p class="mut">📄 Genealogische Quelldatei (kein Scan/Foto hinterlegt)</p>';
  const peopleChips = s.people.slice(0, 120).map(pl).join('') + (s.people.length > 120 ? '<p class="mut">… und ' + (s.people.length - 120) + ' weitere Personen</p>' : '');
  app.innerHTML = '<div class="back"><a class="chip" href="#/sources">← Alle Quellen</a></div><div class="card"><h1>' + esc(s.title) + '</h1><div class="mut">' + esc(s.file) + ' · ' + esc(s.readability) + '</div>' + preview + '<h2>Inhalt</h2><p>' + esc(s.summary) + '</p><h2>Genannte Personen (' + s.people.length + ')</h2><p>' + (peopleChips || '–') + '</p></div>';
}

function route() {
  const h = location.hash || '#/'; if (hist[hist.length - 1] !== h) hist.push(h); const [, a, b] = h.split('/');
  document.querySelectorAll('.tabs a').forEach(x => x.classList.toggle('on', (x as HTMLElement).dataset.t === ({ p: 'p', '': 'tree', graph: 'graph', tree: 'tree', sources: 'sources', s: 'sources' } as any)[a ?? '']));
  const id = b && decodeURIComponent(b);
  const isTree = a === 'tree' || !a;
  document.body.classList.toggle('tree-mode', isTree);
  if (!isTree && cleanupTree) { cleanupTree(); cleanupTree = null; }
  if (a === 'p' && id) person(id); else if (a === 'graph') graph(id || undefined); else if (isTree) tree(id || undefined); else if (a === 'sources') sources(); else if (a === 's' && id) source(id); else people();
  if (!isTree) window.scrollTo(0, 0);
}
addEventListener('hashchange', route); route();
