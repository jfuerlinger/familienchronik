import test from 'node:test';
import assert from 'node:assert/strict';
import { load, validate } from '../scripts/lib.mjs';
const c = load();

test('alle Markdown-Dateien parsbar und mit id', () => {
  for (const k of ['trees', 'people', 'sources']) for (const f of c[k]) assert.ok(f.data && f.data.id, f.file);
  assert.equal(c.trees.length, 2, 'Beide Stammbäume (leitner & fuerlinger) vorhanden');
  assert.deepEqual(c.trees.map(t => t.data.id).sort(), ['fuerlinger', 'leitner']);
  assert.equal(c.people.length, 1359, 'Exakt 1359 Personen (1240 Fürlinger + 119 Leitner)');
  const byTree = c.people.reduce((acc, p) => { acc[p.data.tree] = (acc[p.data.tree] || 0) + 1; return acc; }, {});
  assert.equal(byTree.fuerlinger, 1240, 'Exakt 1240 Fürlinger-Personen');
  assert.equal(byTree.leitner, 119, 'Exakt 119 Leitner-Personen');
  assert.ok(c.sources.length >= 150, 'Mindestens 149 Quellen (143 Leitner-Fotos + 7 Fürlinger/Brücken-Quellen)');
});

test('IDs eindeutig', () => {
  const ids = c.people.map(p => p.data.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('Querverweise konsistent, Bilder vorhanden (0 Fehler)', () => {
  assert.deepEqual(validate(c), []);
});

test('Brücke Alexandra Fürlinger ↔ Wolfgang Leitner bidirektional als Lebensgemeinschaft verknüpft', () => {
  const byId = new Map(c.people.map(p => [p.data.id, p.data]));
  const alex = byId.get('f-ego-004');
  const wolf = byId.get('l-wolfgang-leitner');
  assert.ok(alex, 'f-ego-004 (Alexandra Fürlinger) existiert');
  assert.ok(wolf, 'l-wolfgang-leitner (Wolfgang Leitner) existiert');
  assert.equal(alex.tree, 'fuerlinger');
  assert.equal(wolf.tree, 'leitner');
  const alexToWolf = (alex.partners || []).find(pt => pt.id === 'l-wolfgang-leitner');
  const wolfToAlex = (wolf.partners || []).find(pt => pt.id === 'f-ego-004');
  assert.ok(alexToWolf, 'Alexandra verweist auf Wolfgang als Partner');
  assert.ok(wolfToAlex, 'Wolfgang verweist auf Alexandra als Partnerin');
  assert.equal(alexToWolf.marriageDate, 'Lebensgemeinschaft');
  assert.equal(wolfToAlex.marriageDate, 'Lebensgemeinschaft');
});

test('Markdown-Links der Personen zeigen auf existierende Dateien', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  for (const f of [...c.people, ...c.sources, ...c.trees]) {
    const raw = fs.readFileSync(f.file, 'utf8');
    for (const [, l] of raw.matchAll(/\]\((\.[^)]+)\)/g)) {
      assert.ok(fs.existsSync(path.join(path.dirname(f.file), l)), f.file + ' -> ' + l);
    }
  }
});
