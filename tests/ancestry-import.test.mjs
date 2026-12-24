import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { load, validate } from '../scripts/lib.mjs';

const c = load();
const byId = new Map(c.people.map(p => [p.data.id, p.data]));
const notesOf = new Map(c.people.map(p => [p.data.id, p.body]));
const SRC = 'fuerlinger/ancestry-de-fuerlinger-familienstammbaum';
const has = (a, k, b) => (k === 'partners' ? (a.partners || []).map(x => x.id) : a[k] || []).includes(b);
const byName = name => c.people.map(p => p.data).filter(p => p.name === name);
const one = name => { const l = byName(name); assert.equal(l.length, 1, name + ': erwartet genau 1 Person, gefunden ' + l.length); return l[0]; };

test('Ancestry.de: Gesamtzahl Personen und Quellen', () => {
  assert.equal(c.people.length, 1359, '929 bestehende + 430 neue Personen aus Ancestry.de');
  const byTree = c.people.reduce((acc, p) => { acc[p.data.tree] = (acc[p.data.tree] || 0) + 1; return acc; }, {});
  assert.equal(byTree.fuerlinger, 1240);
  assert.equal(byTree.leitner, 119);
  assert.equal(c.sources.length, 151, '150 bestehende + 1 Ancestry.de-Quelle');
  const tree = c.trees.find(t => t.data.id === 'fuerlinger');
  assert.equal(tree.data.persons, 1240);
});

test('Ancestry.de: Quellenseite vorhanden und mit Personen verknüpft', () => {
  const src = c.sources.find(s => s.data.key === SRC);
  assert.ok(src, 'Ancestry.de-Quelle fehlt');
  assert.equal(src.data.tree, 'fuerlinger');
  assert.match(src.data.title, /Ancestry\.de – Fürlinger-Familienstammbaum \(Export 24\.12\.2026, Stand 15\.01\.2026\)/);
  assert.ok(src.data.people.length >= 430, 'Quelle nennt die importierten Personen');
  for (const id of src.data.people) {
    assert.ok(byId.has(id), 'Quelle nennt unbekannte Person ' + id);
    assert.ok(byId.get(id).sources.includes(SRC), id + ' verweist nicht auf die Ancestry.de-Quelle');
  }
  const tree = c.trees.find(t => t.data.id === 'fuerlinger');
  assert.match(tree.body, /ancestry-de-fuerlinger-familienstammbaum\.md/);
});

test('Ancestry.de: Kinder von Alexandra Fürlinger & Wolfgang Leitner neu erfasst', () => {
  const mira = one('Mira Fürlinger');
  const timon = one('Timon Johann Elvis');
  for (const k of [mira, timon]) {
    assert.ok(has(k, 'parents', 'f-ego-004'), k.name + ' -> Mutter Alexandra');
    assert.ok(has(k, 'parents', 'l-wolfgang-leitner'), k.name + ' -> Vater Wolfgang');
    assert.ok(has(byId.get('f-ego-004'), 'children', k.id));
    assert.ok(has(byId.get('l-wolfgang-leitner'), 'children', k.id));
    assert.ok(k.sources.includes(SRC));
  }
  assert.equal(mira.birthDate, '06.10.2019, Freistadt, LKH');
  assert.match(timon.birthDate, /^15\.10\.2015/);
  assert.ok(has(mira, 'siblings', timon.id) && has(timon, 'siblings', mira.id));
  // Brücke bleibt Lebensgemeinschaft
  const alex = byId.get('f-ego-004');
  assert.equal(alex.partners.find(x => x.id === 'l-wolfgang-leitner').marriageDate, 'Lebensgemeinschaft');
  // Wolfgang Leitner (Leitner-Baum) erhält fehlendes Geburtsdatum
  assert.match(byId.get('l-wolfgang-leitner').birthDate, /^26\.03\.1986/);
});

test('Ancestry.de: Familie von Daniela Fürlinger (Walchshofer) ergänzt', () => {
  const bernhard = one('Bernhard Walchshofer');
  const jonas = one('Jonas Walchshofer');
  assert.ok(has(byId.get('f-ego-003'), 'partners', bernhard.id));
  assert.ok(has(bernhard, 'partners', 'f-ego-003'));
  assert.ok(has(jonas, 'parents', 'f-ego-003') && has(jonas, 'parents', bernhard.id));
  assert.equal(jonas.birthDate && jonas.birthDate.slice(0, 10), '11.12.2018');
  assert.equal(bernhard.birthDate && bernhard.birthDate.slice(0, 10), '15.10.1973');
  one('Leopold Walchshofer');
  one('Elfriede Hintringer');
});

test('Ancestry.de: Vorfahren der Familie Ther/Baumgartner ergänzt, Issue-#6-Daten unverändert', () => {
  const franzTher = one('Franz Ther');
  const rosina = one('Rosina Ther, geb. Hummler');
  const anton = byId.get('f-issue6-anton-ther');
  assert.ok(has(anton, 'parents', franzTher.id) && has(anton, 'parents', rosina.id));
  assert.ok(has(franzTher, 'children', anton.id) && has(rosina, 'children', anton.id));
  const franzB = byName('Franz Baumgartner').find(p => (p.birthDate || '').startsWith('06.10.1926'));
  const luise = one('Luise Baumgartner, geb. Jakober');
  const inge = byId.get('f-issue6-inge-ther');
  assert.ok(franzB, 'Franz Baumgartner *1926');
  assert.ok(has(inge, 'parents', franzB.id) && has(inge, 'parents', luise.id));
  // Issue #6 bleibt unverändert
  assert.equal(byId.get('f-issue6-daniela-fuerlinger-ther').birthDate, '30.08.1986');
  assert.equal(byId.get('f-issue6-lea-marie-fuerlinger').birthDate, '07.06.2018');
  assert.equal(byId.get('f-issue6-finja-sophie-fuerlinger').birthDate, '29.07.2021');
  assert.equal(anton.partners.find(x => x.id === inge.id) != null, true);
  assert.equal(inge.birthName, 'Baumgartner');
  // fehlende Geburtsdaten von Anton und Inge ergänzt
  assert.match(anton.birthDate, /^26\.07\.1950/);
  assert.match(inge.birthDate, /^02\.06\.1958/);
  // Hochzeitsort Gmunden ergänzt, Datum unverändert
  const jp = byId.get('f-ego-005').partners.find(x => x.id === 'f-issue6-daniela-fuerlinger-ther');
  assert.equal(jp.marriageDate, '06.08.2016');
  assert.equal(jp.marriagePlace, 'Gmunden');
});

test('Ancestry.de: fehlende Lebensdaten bestehender Personen ergänzt', () => {
  const cases = [
    ['f-ego-017', 'birthDate', '10.02.1975'],
    ['f-ego-018', 'birthDate', '10.04.1976'],
    ['f-ego-013', 'birthDate', '29.05.1956'],
    ['f-ego-007', 'deathDate', '03.11.2000'],
    ['f-s2-i626', 'deathDate', '02.11.2015'],
    ['f-ego-014', 'deathDate', '20.06.2022'],
    ['f-ego-047', 'birthDate', '03.01.1905'],
    ['f-s2-i367', 'deathDate', '11.12.2002'],
    ['f-ego-086', 'deathDate', '03.09.2024'],
    ['f-ego-016', 'deathDate', '27.10.2019'],
  ];
  for (const [id, k, v] of cases) assert.ok((byId.get(id)[k] || '').startsWith(v), id + ' ' + k + ' erwartet ' + v + ', ist ' + byId.get(id)[k]);
  // Ort ohne Datum: Datum vorangestellt, Ort bleibt erhalten
  assert.equal(byId.get('f-ego-002').birthDate, '07.03.1949, Liebenschlag bei Schenkenfelde');
  assert.match(byId.get('f-ego-012').birthDate, /Reichenthal/);
  // Beruf -> role nur wenn leer
  assert.match(byId.get('f-ego-027').role || '', /Sattler/);
  assert.equal(byId.get('f-ego-025').role, 'Rauchfangkehrermeister');
  // Quelle verknüpft
  for (const [id] of cases) assert.ok(byId.get(id).sources.includes(SRC), id + ' ohne Ancestry-Quelle');
});

test('Ancestry.de: Widersprüche nicht überschrieben, sondern dokumentiert', () => {
  assert.equal(byId.get('f-ego-012').birthDate, 'Reichenthal', 'Marianne: widersprüchliches Geburtsdatum nicht übernommen');
  assert.match(notesOf.get('f-ego-012'), /Ancestry\.de[^\]]*11\.07\.1953/);
  assert.equal(byId.get('f-s2-i051').deathDate, '21.11.1983');
  assert.equal(byId.get('f-s2-i240').deathDate, '17.08.1988');
  assert.equal(byId.get('f-ego-010').deathDate, '11.03.1962, Reichenthal');
  assert.match(notesOf.get('f-ego-010'), /Ancestry\.de[^\]]*22\.05\.1962/);
  assert.equal(byId.get('f-ego-016').birthDate, '05.07.1954, Schenkenfelden');
  assert.equal(byId.get('f-ego-029').birthDate, '14.09.1912, Steinschild');
  assert.equal(byId.get('f-ego-028').deathDate, '01.08.1947');
  const jp = byId.get('f-ego-001').partners.find(x => x.id === 'f-ego-002');
  assert.equal(jp.marriageDate, '12.05.1995', 'Eheschließung Josef & Annemarie nicht überschrieben');
  // fehlende Ehedaten ergänzt
  const w = byId.get('f-s2-i626').partners.find(x => x.id === 'f-ego-007');
  assert.equal(w.marriageDate, '12.05.1952');
  assert.equal(w.marriagePlace, 'Pöstlingberg');
});

test('Ancestry.de: Dubletten innerhalb des Exports nicht doppelt angelegt', () => {
  assert.equal(byName('Ludwig Denkmaier').length, 1);
  // 2. Engelbert Denkmayr (Hoferbe) als Dublette von f-ego-028 gewertet
  assert.equal(c.people.filter(p => /^Engelbert Denkma[iy]er$/.test(p.data.name)).length, 2, 'Engelbert sen. (f-ego-028) + jun. (f-ego-031)');
  assert.match(notesOf.get('f-ego-028'), /Hoferbe/);
});

test('Ancestry.de: Beziehungsintegrität, keine doppelten IDs', () => {
  assert.deepEqual(validate(c), []);
  const ids = c.people.map(p => p.data.id);
  assert.equal(new Set(ids).size, ids.length);
  const neu = c.people.map(p => p.data).filter(p => p.id.startsWith('f-anc-'));
  assert.equal(neu.length, 430);
  for (const p of neu) {
    assert.equal(p.tree, 'fuerlinger');
    assert.ok(p.sources.includes(SRC), p.id + ' ohne Quelle');
    assert.ok(Number.isInteger(p.generation) && p.generation >= 1, p.id + ' Generation');
    const rel = [...p.parents, ...p.children, ...p.siblings, ...p.partners.map(x => x.id)];
    assert.ok(rel.length > 0, p.id + ' ohne Beziehungen');
    assert.ok(!p.parents.includes(p.id) && !p.children.includes(p.id));
    assert.ok(fs.existsSync(new URL('../content/people/' + p.id + '.md', import.meta.url)));
  }
});
