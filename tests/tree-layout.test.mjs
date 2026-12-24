import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CARD_W,
  CARD_H,
  computeTreeLayout,
  formatLevelLabel,
  computeCenterTransform,
  computeFitTransform,
  buildGoogleMapsUrl,
  splitDateAndPlace,
  pickDefaultFocusId,
  collectPersonPlaces,
  filterPeopleByTree,
} from '../src/tree-layout.mjs';

const contentPath = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src/content.json');
const content = JSON.parse(fs.readFileSync(contentPath, 'utf8'));
const byId = new Map(content.people.map(p => [p.id, p]));

test('filterPeopleByTree filtert korrekt nach Alle (1359), Fürlinger (1240) und Leitner (119)', () => {
  assert.equal(filterPeopleByTree(content.people, '').length, 1359);
  assert.equal(filterPeopleByTree(content.people, 'all').length, 1359);
  assert.equal(filterPeopleByTree(content.people, 'fuerlinger').length, 1240);
  assert.equal(filterPeopleByTree(content.people, 'leitner').length, 119);
});

test('pickDefaultFocusId wählt eine Person mit Vorfahren und Nachkommen', () => {
  const focusId = pickDefaultFocusId(content.people);
  assert.ok(focusId && byId.has(focusId), 'Default-Fokus muss existieren');
  const p = byId.get(focusId);
  assert.ok(p.parents.length > 0, 'Default-Fokus soll Vorfahren (Ebenen davor) haben');
  assert.ok(p.children.length > 0, 'Default-Fokus soll Nachkommen (Ebenen danach) haben');
});

test('computeTreeLayout: überlappungsfrei & valide Kanten für beide Linien (Fürlinger & Leitner) und alle Modi', () => {
  const defaultId = pickDefaultFocusId(content.people);
  const sampleIds = [...new Set([
    defaultId,
    'f-ego-001',
    'f-ego-004',
    'l-wolfgang-leitner',
    'f-s2-i001',
    'p-simon-leitner',
    'p-michael-2-leitner',
    'p-josef-leitner-1905',
  ])];

  for (const id of sampleIds) {
    assert.ok(byId.has(id), 'Pflicht-Testperson existiert: ' + id);
  }

  for (const id of sampleIds) {
    for (const mode of ['hourglass', 'ancestors', 'descendants']) {
      for (const showSiblings of [false, true]) {
        const layout = computeTreeLayout(byId, {
          focusId: id,
          mode,
          ancDepth: 4,
          descDepth: 3,
          showSiblings,
        });

        assert.ok(layout.nodes.length >= 1, id + ' (' + mode + '): mindestens 1 Knoten');
        const nodeMap = new Map(layout.nodes.map(n => [n.key, n]));
        const focusNode = layout.nodes.find(n => n.isFocus);
        assert.ok(focusNode, id + ': Fokus-Knoten existiert');
        assert.equal(focusNode.y, 0, id + ': Fokus-Knoten liegt auf y=0');

        // Keine Überlappungen
        for (let i = 0; i < layout.nodes.length; i++) {
          const a = layout.nodes[i];
          for (let j = i + 1; j < layout.nodes.length; j++) {
            const b = layout.nodes[j];
            const overlapX = a.x < b.x + CARD_W + 4 && a.x + CARD_W + 4 > b.x;
            const overlapY = a.y < b.y + CARD_H + 4 && a.y + CARD_H + 4 > b.y;
            assert.ok(!(overlapX && overlapY), 'Überlappung bei ' + id + ' (' + mode + '): ' + a.key + ' vs ' + b.key);
          }
        }

        // Valide Kanten
        for (const e of layout.edges) {
          assert.ok(nodeMap.has(e.fromKey), 'fromKey existiert: ' + e.fromKey);
          assert.ok(nodeMap.has(e.toKey), 'toKey existiert: ' + e.toKey);
          assert.ok(typeof e.path === 'string' && e.path.startsWith('M '), 'SVG-Pfad startet mit M');
          const fromN = nodeMap.get(e.fromKey);
          const toN = nodeMap.get(e.toKey);
          if (e.kind === 'partner') {
            assert.equal(fromN.y, toN.y, 'Partner auf derselben Y-Ebene');
          } else if (e.kind === 'parent-child') {
            assert.ok(fromN.y < toN.y, 'Eltern streng oberhalb von Kindern');
          }
        }

        // Ebenen sortiert und enthalten Ebene 0
        assert.ok(Array.isArray(layout.levels) && layout.levels.length >= 1);
        for (let i = 1; i < layout.levels.length; i++) {
          assert.ok(layout.levels[i - 1].level < layout.levels[i].level);
        }
        assert.ok(layout.levels.some(lv => lv.level === 0));
      }
    }
  }
});

test('Brücken-Layout: Alexandra Fürlinger (f-ego-004) zeigt Wolfgang Leitner (l-wolfgang-leitner) als Partner auf Ebene 0', () => {
  const layout = computeTreeLayout(byId, {
    focusId: 'f-ego-004',
    mode: 'hourglass',
    ancDepth: 3,
    descDepth: 2,
    showSiblings: true,
  });
  const alexNode = layout.nodes.find(n => n.personId === 'f-ego-004');
  const wolfNode = layout.nodes.find(n => n.personId === 'l-wolfgang-leitner');
  assert.ok(alexNode && wolfNode, 'Alexandra und Wolfgang beide im Layout sichtbar');
  assert.equal(alexNode.level, 0);
  assert.equal(wolfNode.level, 0);
  const partnerEdge = layout.edges.find(e => e.kind === 'partner' && e.fromKey === alexNode.key && e.toKey === wolfNode.key);
  assert.ok(partnerEdge, 'Partner-Kante Alexandra ↔ Wolfgang vorhanden');
});

test('Sanduhr-Modus zeigt Ebenen davor (< 0), Zentrum (0) und Ebenen danach (> 0) für Fürlinger & Leitner', () => {
  for (const focusId of ['f-ego-001', 'p-josef-leitner-1905']) {
    const layout = computeTreeLayout(byId, {
      focusId,
      mode: 'hourglass',
      ancDepth: 3,
      descDepth: 2,
      showSiblings: true,
    });
    const nums = layout.levels.map(l => l.level);
    assert.ok(nums.some(n => n < 0), focusId + ': Ebenen davor (< 0) vorhanden');
    assert.ok(nums.includes(0), focusId + ': Ebene 0 vorhanden');
    assert.ok(nums.some(n => n > 0), focusId + ': Ebenen danach (> 0) vorhanden');
  }
});

test('formatLevelLabel formatiert alle Ebenen eindeutig auf Deutsch', () => {
  assert.equal(formatLevelLabel(-4), '−4 · Alteltern');
  assert.equal(formatLevelLabel(-3), '−3 · Urgroßeltern');
  assert.equal(formatLevelLabel(-2), '−2 · Großeltern');
  assert.equal(formatLevelLabel(-1), '−1 · Eltern');
  assert.equal(formatLevelLabel(0), '0 · Zentriert');
  assert.equal(formatLevelLabel(1), '+1 · Kinder');
  assert.equal(formatLevelLabel(2), '+2 · Enkel');
  assert.equal(formatLevelLabel(3), '+3 · Urenkel');
  assert.equal(formatLevelLabel(-5), '−5 · Vorfahren');
  assert.equal(formatLevelLabel(4), '+4 · Nachkommen');
});

test('computeCenterTransform & computeFitTransform berücksichtigen die rechte Detail-Panel-Breite', () => {
  const fc = { x: 108, y: 41 };
  const tClosed = computeCenterTransform(fc, 1440, 900, 0, 1.0);
  assert.equal(tClosed.tx + fc.x * tClosed.zoom, 720);
  assert.equal(tClosed.ty + fc.y * tClosed.zoom, 450);

  const tOpen = computeCenterTransform(fc, 1440, 900, 380, 1.0);
  assert.equal(tOpen.tx + fc.x * tOpen.zoom, (1440 - 380) / 2);
  assert.equal(tOpen.ty + fc.y * tOpen.zoom, 450);

  const bounds = { minX: -400, maxX: 600, minY: -300, maxY: 300, width: 1000, height: 600 };
  const fitOpen = computeFitTransform(bounds, 1440, 900, 380, 56, 56);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  assert.ok(Math.abs((fitOpen.tx + cx * fitOpen.zoom) - (1440 - 380) / 2) < 1e-6);
  assert.ok(Math.abs((fitOpen.ty + cy * fitOpen.zoom) - 450) < 1e-6);
  assert.ok(bounds.width * fitOpen.zoom <= (1440 - 380) - 112 + 1e-6);
});

test('buildGoogleMapsUrl & splitDateAndPlace erzeugen korrekte externe Google-Maps-URLs', () => {
  assert.equal(buildGoogleMapsUrl(''), null);
  assert.equal(buildGoogleMapsUrl('   '), null);
  assert.equal(buildGoogleMapsUrl(null), null);
  assert.equal(buildGoogleMapsUrl(undefined), null);
  assert.equal(
    buildGoogleMapsUrl('Unterzeiß 2'),
    'https://www.google.com/maps/search/?api=1&query=Unterzei%C3%9F%202'
  );
  assert.equal(
    buildGoogleMapsUrl('  Punkenhof 13 (Lasberg)  '),
    'https://www.google.com/maps/search/?api=1&query=Punkenhof%2013%20(Lasberg)'
  );
  assert.deepEqual(splitDateAndPlace('14.01.1981, Freistadt'), {
    datePart: '14.01.1981',
    placePart: 'Freistadt',
  });
  assert.deepEqual(splitDateAndPlace('ca. 1613 [unsicher: 1613?]'), {
    datePart: 'ca. 1613 [unsicher: 1613?]',
    placePart: '',
  });
});

test('collectPersonPlaces sammelt alle Orte inkl. Heiratsorte mit Google-Maps-Links', () => {
  const sample = {
    birthPlace: 'Freistadt',
    deathPlace: 'Lasberg',
    places: ['Unterzeiß 2', 'Punkenhof 13 (Lasberg)', 'Freistadt'],
    partners: [{ id: 'x', marriageDate: '08.02.1858', marriagePlace: 'Neumarkt' }],
  };
  const list = collectPersonPlaces(sample);
  assert.equal(list.length, 5);
  assert.ok(list.every(item => item.url.startsWith('https://www.google.com/maps/search/?api=1&query=')));
  assert.deepEqual(list.map(x => x.place), ['Freistadt', 'Lasberg', 'Unterzeiß 2', 'Punkenhof 13 (Lasberg)', 'Neumarkt']);
});

test('computeTreeLayout liefert bei unbekannter focusId ein leeres Layout', () => {
  const empty = computeTreeLayout(byId, { focusId: 'does-not-exist' });
  assert.deepEqual(empty.nodes, []);
  assert.deepEqual(empty.edges, []);
  assert.deepEqual(empty.levels, []);
});
