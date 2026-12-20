import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
function walk(d) { return fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []) : []; }
export function parseMd(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('Kein Frontmatter: ' + file);
  return { data: yaml.load(m[1]), body: m[2].trim(), file: path.relative(ROOT, file) };
}
export function load() {
  const c = d => walk(path.join(ROOT, 'content', d)).sort().map(parseMd);
  return { trees: c('trees'), people: c('people'), sources: c('sources') };
}
export function sourceKey(s) {
  return s.image || s.key || (s.tree + '/' + s.id);
}
export function validate({ trees, people, sources }) {
  const errs = [];
  const T = new Set(trees.map(t => t.data.id)), P = new Map(people.map(p => [p.data.id, p.data])), S = new Set(sources.map(s => sourceKey(s.data)));
  const has = (p, k, id) => (k === 'partners' ? (p.partners || []).map(x => x.id) : (p[k] || [])).includes(id);
  for (const [id, p] of P) {
    if (!T.has(p.tree)) errs.push(id + ': unbekannter Stammbaum ' + p.tree);
    const chk = (k, inv) => (k === 'partners' ? (p.partners || []).map(x => x.id).filter(Boolean) : p[k] || []).forEach(o => {
      const q = P.get(o); if (!q) return errs.push(id + ': toter Link ' + k + ' -> ' + o);
      if (inv && !has(q, inv, id)) errs.push(id + ': ' + k + ' -> ' + o + ' nicht gegenseitig');
    });
    chk('parents', 'children'); chk('children', 'parents'); chk('partners', 'partners'); chk('siblings', 'siblings');
    (p.related || []).forEach(r => P.has(r.id) || errs.push(id + ': toter related-Link ' + r.id));
    (p.sources || []).forEach(s => { if (!S.has(s)) errs.push(id + ': Quelle ohne Quellenseite ' + s); });
  }
  for (const s of sources) {
    const d = s.data;
    if (d.image && !fs.existsSync(path.join(ROOT, 'public/images', d.image))) errs.push(d.id + ': Bild fehlt ' + d.image);
    (d.people || []).forEach(i => P.has(i) || errs.push(d.id + ': unbekannte Person ' + i));
  }
  return errs;
}
