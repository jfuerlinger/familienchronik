import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const main = fs.readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
test('Navigation: Stammbaum, Graph, Personen, Quellen', () => {
  const nav = html.match(/<nav class="tabs">([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...nav.matchAll(/data-t="(\w+)"/g)].map(m => m[1]), ['tree', 'graph', 'p', 'sources']);
  assert.match(nav, /href="#\/p" data-t="p"/);
});
test('Startroute ohne Hash zeigt den Stammbaum', () => {
  assert.match(main, /const isTree = a === 'tree' \|\| !a;/);
  assert.ok(!main.includes('href="#/">← Alle Personen'));
});
