import test from 'node:test';
import assert from 'node:assert/strict';
import { load, validate } from '../scripts/lib.mjs';
const c = load();
test('alle Markdown-Dateien parsbar und mit id', () => {
  for (const k of ['trees', 'people', 'sources']) for (const f of c[k]) assert.ok(f.data && f.data.id, f.file);
  assert.ok(c.people.length >= 118); assert.ok(c.sources.length >= 143);
});
test('IDs eindeutig', () => { const ids = c.people.map(p => p.data.id); assert.equal(new Set(ids).size, ids.length); });
test('Querverweise konsistent, Bilder vorhanden (0 Fehler)', () => { assert.deepEqual(validate(c), []); });
test('Markdown-Links der Personen zeigen auf existierende Dateien', async () => {
  const fs = await import('node:fs'); const path = await import('node:path');
  for (const f of [...c.people, ...c.sources, ...c.trees]) {
    const raw = fs.readFileSync(f.file, 'utf8');
    for (const [, l] of raw.matchAll(/\]\((\.[^)]+)\)/g)) assert.ok(fs.existsSync(path.join(path.dirname(f.file), l)), f.file + ' -> ' + l);
  }
});
