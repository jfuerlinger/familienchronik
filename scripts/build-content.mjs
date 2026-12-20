import fs from 'node:fs';
import path from 'node:path';
import { load, validate, sourceKey, ROOT } from './lib.mjs';
const c = load();
const errs = validate(c);
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
const strip = b => b.replace(/^# .*\n/, '');
const notes = b => { const m = b.match(/## Details\n\n([\s\S]*?)\n\n## /); return m ? m[1].trim() : ''; };
const out = {
  trees: c.trees.map(t => ({ ...t.data, body: strip(t.body).split('\n## Quellen')[0] })),
  people: c.people.map(p => ({ ...p.data, notes: notes(p.body) })),
  sources: c.sources.map(s => ({ ...s.data, key: sourceKey(s.data), summary: (s.body.match(/## Inhalt\n\n([\s\S]*?)\n\n## /) || [, ''])[1] }))
};
fs.writeFileSync(path.join(ROOT, 'src/content.json'), JSON.stringify(out));
console.log('Inhalt gebaut: ' + out.trees.length + ' Stammbäume, ' + out.people.length + ' Personen, ' + out.sources.length + ' Quellen');
