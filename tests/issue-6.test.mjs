import test from 'node:test';
import assert from 'node:assert/strict';
import { load, validate } from '../scripts/lib.mjs';
const c = load();
const byId = new Map(c.people.map(p => [p.data.id, p.data]));
const has = (a, k, b) => (k === 'partners' ? (a.partners || []).map(x => x.id) : a[k] || []).includes(b);

test('Issue #6: Familie von Josef Fürlinger (f-ego-005) ist erfasst', () => {
  const josef = byId.get('f-ego-005');
  const dani = byId.get('f-issue6-daniela-fuerlinger-ther');
  const anton = byId.get('f-issue6-anton-ther');
  const inge = byId.get('f-issue6-inge-ther');
  const lea = byId.get('f-issue6-lea-marie-fuerlinger');
  const finja = byId.get('f-issue6-finja-sophie-fuerlinger');
  for (const p of [dani, anton, inge, lea, finja]) assert.ok(p, 'Person fehlt');
  assert.equal(dani.birthDate, '30.08.1986');
  assert.equal(lea.birthDate, '07.06.2018');
  assert.equal(finja.birthDate, '29.07.2021');
  const jp = (josef.partners || []).find(x => x.id === dani.id);
  assert.ok(jp, 'Josef -> Daniela');
  assert.equal(jp.marriageDate, '06.08.2016');
  assert.equal((dani.partners || []).find(x => x.id === 'f-ego-005')?.marriageDate, '06.08.2016');
  assert.ok(has(dani, 'parents', anton.id) && has(dani, 'parents', inge.id));
  assert.ok(has(anton, 'children', dani.id) && has(inge, 'children', dani.id));
  assert.ok(has(anton, 'partners', inge.id) && has(inge, 'partners', anton.id));
  assert.equal(inge.birthName, 'Baumgartner');
  for (const k of [lea, finja]) {
    assert.ok(has(k, 'parents', 'f-ego-005') && has(k, 'parents', dani.id));
    assert.ok(has(josef, 'children', k.id) && has(dani, 'children', k.id));
  }
  assert.ok(has(lea, 'siblings', finja.id) && has(finja, 'siblings', lea.id));
});

test('Issue #6: Quelle "GitHub Issue #6" verknüpft Personen bidirektional', () => {
  const src = c.sources.find(s => s.data.key === 'fuerlinger/github-issue-6');
  assert.ok(src, 'Quellenseite fehlt');
  assert.match(src.data.file, /GitHub Issue #6/);
  for (const id of ['f-ego-005', 'f-issue6-daniela-fuerlinger-ther', 'f-issue6-anton-ther', 'f-issue6-inge-ther', 'f-issue6-lea-marie-fuerlinger', 'f-issue6-finja-sophie-fuerlinger']) {
    assert.ok(src.data.people.includes(id), id + ' in Quelle');
    assert.ok(byId.get(id).sources.includes('fuerlinger/github-issue-6'), id + ' verweist auf Quelle');
  }
  assert.deepEqual(validate(c), []);
});

test('Issue #6: Zweig "ther" im Stammbaum-Canvas beschriftet', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/stammbaum-canvas.ts', import.meta.url), 'utf8');
  assert.match(src, /BRANCH_COLORS[\s\S]*?\bther:/);
  assert.match(src, /BRANCH_LABELS[\s\S]*?\bther: 'Ther'/);
});
