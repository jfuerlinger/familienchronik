import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPersonIssueUrl, ISSUE_NEW_URL } from '../src/issue-link.mjs';

const people = {
  a: { id: 'a', name: 'Jörg Fürlinger', tree: 'fuerlinger', branch: 'fuerlinger', generation: 3, birthDate: '01.02.1950', birthPlace: 'Reichenthal', deathDate: null, occupation: 'Bauer', places: ['Reichenthal', 'Linz'], parents: ['p'], partners: [{ id: 'q', marriageDate: '12.05.1975', marriagePlace: 'Linz' }, { id: null, name: 'Anna Müller' }], children: ['c'], notes: 'Kurz.' },
  p: { id: 'p', name: 'Vater Fürlinger' }, q: { id: 'q', name: 'Maria Öhler' }, c: { id: 'c', name: 'Kind Fürlinger' },
};
const trees = { fuerlinger: { id: 'fuerlinger', title: 'Chronik der Familie Fürlinger' } };
const parse = u => { const x = new URL(u); return { base: x.origin + x.pathname, title: x.searchParams.get('title'), body: x.searchParams.get('body'), x }; };

test('Basis-URL und Titel', () => {
  const r = parse(buildPersonIssueUrl(people.a, people, trees));
  assert.equal(ISSUE_NEW_URL, 'https://github.com/jfuerlinger/familienchronik/issues/new');
  assert.equal(r.base, ISSUE_NEW_URL);
  assert.equal(r.title, 'Korrektur/Ergänzung: Jörg Fürlinger (a)');
});

test('Body enthält Identifikation, derzeitigen Stand und Änderungsbereich', () => {
  const { body } = parse(buildPersonIssueUrl(people.a, people, trees));
  for (const s of ['## Person', '- **ID:** `a`', '- **Name:** Jörg Fürlinger', '- **Stammbaum:** Chronik der Familie Fürlinger (`fuerlinger`)', '- **Zweig:** fuerlinger', '- **Generation:** 3',
    '## Derzeitiger Stand', '- **Geburt:** 01.02.1950, Reichenthal', '- **Tod:** –', '- **Beruf / Titel:** Bauer', '- **Orte / Adressen:** Reichenthal, Linz',
    '- **Eltern:** Vater Fürlinger (`p`)', 'Maria Öhler (`q`), ⚭ 12.05.1975, Linz', 'Anna Müller', '- **Kinder:** Kind Fürlinger (`c`)', '- **Notizen:** Kurz.',
    '## Gewünschte Änderungen / Ergänzungen', '_Bitte hier die Korrekturen, fehlenden Daten oder Quellen eintragen:_']) assert.ok(body.includes(s), s);
});

test('kein labels / agent-ready Parameter', () => {
  const u = buildPersonIssueUrl(people.a, people, trees);
  assert.ok(!parse(u).x.searchParams.has('labels'));
  assert.ok(!u.includes('agent-ready'));
});

test('lange Notizen werden gekürzt, URL < 5000, Umlaute korrekt codiert', () => {
  const big = { ...people.a, notes: 'Ä'.repeat(20000) };
  const u = buildPersonIssueUrl(big, people, trees);
  assert.ok(u.length < 5000, String(u.length));
  assert.ok(!/[ÄÖÜäöüß]/.test(u));
  assert.ok(parse(u).body.includes('…'));
  assert.ok(u.includes('%C3%84'));
});

test('fehlende Werte werden als – dargestellt', () => {
  const { body } = parse(buildPersonIssueUrl({ id: 'z', name: 'X', tree: 'unbekannt', parents: [], partners: [], children: [] }, people, trees));
  assert.ok(body.includes('- **Eltern:** –') && body.includes('- **Partner:** –') && body.includes('- **Kinder:** –') && body.includes('- **Geburt:** –'));
});
