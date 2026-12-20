export const ISSUE_NEW_URL = 'https://github.com/jfuerlinger/familienchronik/issues/new';
const MAX_URL = 4500;

const get = (coll, id) => (coll instanceof Map ? coll.get(id) : coll?.[id]);
const ref = (id, peopleById) => { const p = get(peopleById, id); return (p?.name || '?') + ' (`' + id + '`)'; };
const join = parts => parts.filter(Boolean).join(', ');

function buildBody(person, peopleById, treesById, notes) {
  const tree = get(treesById, person.tree);
  const partners = (person.partners || []).map(q => {
    if (typeof q === 'string') return ref(q, peopleById);
    const who = q.id ? ref(q.id, peopleById) : (q.name || '?');
    const m = join([q.marriageDate, q.marriagePlace]);
    return who + (m ? ', ⚭ ' + m : '');
  });
  const list = ids => (ids && ids.length ? ids.map(id => ref(id, peopleById)).join('; ') : '–');
  const L = ['## Person', '- **ID:** `' + person.id + '`', '- **Name:** ' + person.name];
  if (person.tree) L.push('- **Stammbaum:** ' + (tree?.title || tree?.name || person.tree) + ' (`' + person.tree + '`)');
  if (person.branch) L.push('- **Zweig:** ' + person.branch);
  if (person.generation != null) L.push('- **Generation:** ' + person.generation);
  L.push('', '## Derzeitiger Stand',
    '- **Geburt:** ' + (join([person.birthDate, person.birthPlace]) || '–'),
    '- **Tod:** ' + (join([person.deathDate, person.deathPlace]) || '–'));
  const occ = join([person.occupation, person.role]);
  if (occ) L.push('- **Beruf / Titel:** ' + occ);
  if (person.places?.length) L.push('- **Orte / Adressen:** ' + person.places.join(', '));
  L.push('- **Eltern:** ' + list(person.parents), '- **Partner:** ' + (partners.length ? partners.join('; ') : '–'), '- **Kinder:** ' + list(person.children));
  if (notes) L.push('- **Notizen:** ' + notes.replace(/\s+/g, ' '));
  L.push('', '## Gewünschte Änderungen / Ergänzungen', '_Bitte hier die Korrekturen, fehlenden Daten oder Quellen eintragen:_', '- ');
  return L.join('\n');
}

const toUrl = (title, body) => ISSUE_NEW_URL + '?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);

/** Link zum Anlegen eines vorausgefüllten GitHub-Issues zu einer Person (bewusst ohne Labels). */
export function buildPersonIssueUrl(person, peopleById, treesById) {
  const title = 'Korrektur/Ergänzung: ' + person.name + ' (' + person.id + ')';
  const full = (person.notes || '').trim();
  let url = toUrl(title, buildBody(person, peopleById, treesById, full));
  if (url.length <= MAX_URL) return url;
  let lo = 0, hi = full.length;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (toUrl(title, buildBody(person, peopleById, treesById, full.slice(0, mid) + ' …')).length <= MAX_URL) lo = mid; else hi = mid - 1; }
  url = toUrl(title, buildBody(person, peopleById, treesById, lo ? full.slice(0, lo).trimEnd() + ' …' : '…'));
  return url;
}
