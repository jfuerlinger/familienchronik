import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load } from '../scripts/lib.mjs';
const c = load();
const byId = new Map(c.people.map(p => [p.data.id, p.data]));
const SRC = 'fuerlinger/github-issue-6';
const get = id => { const p = byId.get(id); assert.ok(p, id + ' existiert'); return p; };

test('Issue #6: Quellenseite "GitHub Issue #6" existiert und nennt alle Beteiligten', () => {
  const s = c.sources.find(x => x.data.key === SRC);
  assert.ok(s, 'Quelle ' + SRC + ' vorhanden');
  assert.match(s.data.title, /GitHub Issue #6/);
  assert.deepEqual([...s.data.people].sort(), ['f-anton-ther', 'f-daniela-fuerlinger-ther', 'f-ego-005', 'f-finja-fuerlinger', 'f-inge-ther', 'f-lea-fuerlinger']);
});

test('Issue #6: Josef ↔ Daniela verheiratet seit 06.08.2016 (bidirektional)', () => {
  const j = get('f-ego-005'), d = get('f-daniela-fuerlinger-ther');
  const jd = j.partners.find(x => x.id === 'f-daniela-fuerlinger-ther');
  const dj = d.partners.find(x => x.id === 'f-ego-005');
  assert.ok(jd && dj);
  assert.equal(jd.marriageDate, '06.08.2016'); assert.equal(dj.marriageDate, '06.08.2016');
  assert.equal(jd.marriagePlace, null); assert.equal(dj.marriagePlace, null);
  assert.ok(j.sources.includes(SRC));
});

test('Issue #6: Daniela Fürlinger-Ther, geb. Ther, * 30.08.1986, Eltern Anton & Inge Ther', () => {
  const d = get('f-daniela-fuerlinger-ther');
  assert.equal(d.name, 'Daniela Fürlinger-Ther, geb. Ther');
  assert.equal(d.birthName, 'Ther');
  assert.equal(d.birthDate, '30.08.1986');
  assert.equal(d.birthPlace, null, 'kein erfundener Geburtsort');
  assert.deepEqual(d.parents, ['f-anton-ther', 'f-inge-ther']);
  assert.deepEqual(d.children, ['f-lea-fuerlinger', 'f-finja-fuerlinger']);
  assert.equal(d.branch, 'ther'); assert.equal(d.generation, 13);
  const a = get('f-anton-ther'), i = get('f-inge-ther');
  assert.equal(a.name, 'Anton Ther'); assert.equal(i.name, 'Inge Ther, geb. Baumgartner'); assert.equal(i.birthName, 'Baumgartner');
  for (const p of [a, i]) { assert.deepEqual(p.children, ['f-daniela-fuerlinger-ther']); assert.equal(p.birthDate, null); assert.equal(p.generation, 12); assert.equal(p.branch, 'ther'); assert.ok(p.sources.includes(SRC)); }
  assert.ok(a.partners.some(x => x.id === 'f-inge-ther' && x.marriageDate === null));
  assert.ok(i.partners.some(x => x.id === 'f-anton-ther'));
});

test('Issue #6: Kinder Lea Marie (07.06.2018) und Finja Sophie (29.07.2021)', () => {
  const j = get('f-ego-005');
  assert.deepEqual(j.children, ['f-lea-fuerlinger', 'f-finja-fuerlinger']);
  const l = get('f-lea-fuerlinger'), f = get('f-finja-fuerlinger');
  assert.equal(l.name, 'Lea Marie Fürlinger'); assert.equal(l.birthDate, '07.06.2018');
  assert.equal(f.name, 'Finja Sophie Fürlinger'); assert.equal(f.birthDate, '29.07.2021');
  for (const k of [l, f]) {
    assert.deepEqual(k.parents, ['f-ego-005', 'f-daniela-fuerlinger-ther']);
    assert.equal(k.generation, 14); assert.equal(k.tree, 'fuerlinger'); assert.equal(k.birthPlace, null);
    assert.ok(k.sources.includes(SRC));
  }
  assert.deepEqual(l.siblings, ['f-finja-fuerlinger']); assert.deepEqual(f.siblings, ['f-lea-fuerlinger']);
});

test('Issue #6: Zweig "ther" im Stammbaum-Canvas beschriftet', () => {
  const src = fs.readFileSync(new URL('../src/stammbaum-canvas.ts', import.meta.url), 'utf8');
  assert.match(src, /BRANCH_COLORS[\s\S]*?\bther:/);
  assert.match(src, /BRANCH_LABELS[\s\S]*?\bther: 'Ther'/);
});
