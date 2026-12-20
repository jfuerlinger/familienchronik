import { buildPersonIssueUrl } from './issue-link.mjs';
import {
  CARD_W,
  CARD_H,
  computeTreeLayout,
  computeCenterTransform,
  computeFitTransform,
  buildGoogleMapsUrl,
  splitDateAndPlace,
  pickDefaultFocusId,
  collectPersonPlaces,
  filterPeopleByTree,
  type TreeMode,
  type TreeLayoutResult,
} from './tree-layout.mjs';

export interface PartnerRef {
  id: string | null;
  name: string | null;
  marriageDate: string | null;
  marriagePlace: string | null;
  note?: string | null;
}

export interface CanvasPerson {
  id: string;
  name: string;
  birthName?: string | null;
  tree: string;
  branch: string;
  generation: number;
  birthDate: string | null;
  birthPlace?: string | null;
  deathDate: string | null;
  deathPlace?: string | null;
  occupation?: string | null;
  role: string | null;
  places: string[];
  parents: string[];
  partners: PartnerRef[];
  children: string[];
  siblings: string[];
  related: { id: string; label?: string }[];
  sources: string[];
  notes: string;
}

export interface CanvasSource {
  id: string;
  tree: string;
  key: string;
  file: string;
  image: string | null;
  title: string;
  readability: string;
  people: string[];
  summary: string;
}

interface MountOptions {
  container: HTMLElement;
  people: CanvasPerson[];
  peopleById: Map<string, CanvasPerson>;
  treesById?: Map<string, { id: string; title?: string }>;
  sourcesByKey: Map<string, CanvasSource>;
  initialFocusId?: string;
  thumbUrl: (img: string) => string;
  onFocusChange?: (id: string) => void;
}

const TREE_COLORS: Record<string, string> = {
  fuerlinger: '#1d4ed8',
  leitner: '#8a4b1f',
};

const TREE_LABELS: Record<string, string> = {
  fuerlinger: 'Fürlinger',
  leitner: 'Leitner',
};

const BRANCH_COLORS: Record<string, string> = {
  fuerlinger: '#1d4ed8',
  schiefer_pree: '#0f766e',
  wurm_gstoettner: '#0369a1',
  birngruber: '#4338ca',
  ther: '#be185d',
  leitner: '#8a4b1f',
  danninger: '#b45309',
  gusenleitner: '#2f855a',
  leopoldseder: '#7e22ce',
  hoelzl: '#a16207',
  umfeld: '#64748b',
};

const BRANCH_LABELS: Record<string, string> = {
  fuerlinger: 'Fürlinger',
  schiefer_pree: 'Schiefer / Pree',
  wurm_gstoettner: 'Wurm / Gstöttner',
  birngruber: 'Birngruber',
  ther: 'Ther',
  leitner: 'Leitner',
  danninger: 'Danninger',
  gusenleitner: 'Gusenleitner',
  leopoldseder: 'Leopoldseder',
  hoelzl: 'Hölzl',
  umfeld: 'Umfeld',
};

const QUICK_STARTS = [
  { id: 'f-ego-001', label: 'Josef Fürlinger (*1955)', tree: 'fuerlinger' },
  { id: 'f-ego-004', label: 'Alexandra & Wolfgang', tree: 'bridge' },
  { id: 'p-michael-2-leitner', label: 'Michael II. Leitner', tree: 'leitner' },
  { id: 'p-simon-leitner', label: 'Simon Leitner (1613)', tree: 'leitner' },
];

const TARGET_ICON = '<svg class="sb-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="4.5"/><path d="M8 1.5v2.2M8 12.3v2.2M1.5 8h2.2M12.3 8h2.2"/></svg>';

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const mapsLinkHtml = (place: string, extraClass = ''): string => {
  const url = buildGoogleMapsUrl(place);
  if (!url) return esc(place);
  return (
    '<a class="sb-map-link' + (extraClass ? ' ' + extraClass : '') + '" href="' +
    esc(url) +
    '" target="_blank" rel="noopener noreferrer" title="In Google Maps öffnen: ' +
    esc(place) +
    '">📍 <span>' +
    esc(place) +
    '</span> <span class="sb-ext" aria-hidden="true">↗</span></a>'
  );
};

const formatDateWithOptionalMap = (raw: string | null | undefined): string => {
  if (!raw) return '–';
  const { datePart, placePart } = splitDateAndPlace(raw);
  if (datePart && placePart) {
    return esc(datePart) + ', ' + mapsLinkHtml(placePart, 'sb-map-inline');
  }
  if (placePart && !datePart) {
    return mapsLinkHtml(placePart, 'sb-map-inline');
  }
  return esc(raw);
};

const shortLife = (p: CanvasPerson): string => {
  const parts: string[] = [];
  if (p.birthDate) parts.push('* ' + p.birthDate);
  if (p.deathDate) parts.push('† ' + p.deathDate);
  return parts.length ? parts.join(' · ') : 'Generation ' + p.generation;
};

export interface StammbaumState {
  focusId: string;
  selectedId: string | null;
  mode: TreeMode;
  ancDepth: number;
  descDepth: number;
  showSiblings: boolean;
  treeFilter: '' | 'fuerlinger' | 'leitner';
}

const persistedState: StammbaumState = {
  focusId: '',
  selectedId: null,
  mode: 'hourglass',
  ancDepth: 3,
  descDepth: 2,
  showSiblings: false,
  treeFilter: '',
};

export function renderMapsLink(place: string): string {
  return mapsLinkHtml(place);
}

export function mountStammbaumCanvas(opts: MountOptions): () => void {
  const { container, people, peopleById, sourcesByKey, thumbUrl, onFocusChange } = opts;

  const fuerlingerCount = people.filter(p => p.tree === 'fuerlinger').length;
  const leitnerCount = people.filter(p => p.tree === 'leitner').length;

  if (opts.initialFocusId && peopleById.has(opts.initialFocusId)) {
    persistedState.focusId = opts.initialFocusId;
  } else if (!persistedState.focusId || !peopleById.has(persistedState.focusId)) {
    persistedState.focusId = pickDefaultFocusId(people) || people[0]?.id || '';
  }

  let layout: TreeLayoutResult = {
    nodes: [],
    edges: [],
    levels: [],
    bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0 },
    focusCenter: { x: 0, y: 0 },
  };

  let tx = 0;
  let ty = 0;
  let zoom = 0.92;
  const MIN_ZOOM = 0.22;
  const MAX_ZOOM = 2.2;
  const DRAG_THRESHOLD = 5;

  const quickButtonsHtml = QUICK_STARTS.filter(q => peopleById.has(q.id))
    .map(q => '<button type="button" class="sb-quick-chip sb-quick-' + q.tree + '" data-quick-id="' + esc(q.id) + '">' + esc(q.label) + '</button>')
    .join('');

  container.innerHTML =
    '<section class="sb-shell" aria-label="Interaktiver Stammbaum">' +
      '<div class="sb-toolbar">' +
        '<div class="sb-search-wrap">' +
          '<input id="sb-search" class="sb-search" type="search" placeholder="Person suchen & zentrieren (' + people.length + ')…" autocomplete="off" aria-label="Person suchen" />' +
          '<div id="sb-search-results" class="sb-search-results" hidden></div>' +
        '</div>' +
        '<div class="sb-lines" role="group" aria-label="Linie wählen">' +
          '<button type="button" class="sb-line-btn" data-line="">Alle (' + people.length + ')</button>' +
          '<button type="button" class="sb-line-btn sb-line-fuerlinger" data-line="fuerlinger">Fürlinger (' + fuerlingerCount + ')</button>' +
          '<button type="button" class="sb-line-btn sb-line-leitner" data-line="leitner">Leitner (' + leitnerCount + ')</button>' +
        '</div>' +
        '<div class="sb-modes" role="group" aria-label="Ansichtsmodus">' +
          '<button type="button" class="sb-seg" data-mode="hourglass">Sanduhr</button>' +
          '<button type="button" class="sb-seg" data-mode="ancestors">Ahnentafel</button>' +
          '<button type="button" class="sb-seg" data-mode="descendants">Nachkommen</button>' +
        '</div>' +
        '<div class="sb-depths">' +
          '<label class="sb-depth-ctl" id="sb-anc-wrap"><span>Davor</span><select id="sb-anc-depth" aria-label="Ebenen davor"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option></select></label>' +
          '<label class="sb-depth-ctl" id="sb-desc-wrap"><span>Danach</span><select id="sb-desc-depth" aria-label="Ebenen danach"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></label>' +
          '<button type="button" id="sb-sib-btn" class="sb-toggle" aria-pressed="false" title="Geschwister der zentrierten Person anzeigen">Geschwister</button>' +
        '</div>' +
      '</div>' +
      '<div class="sb-quickbar" aria-label="Schnellstart">' +
        '<span class="sb-quick-lbl">Schnellstart:</span>' +
        '<div class="sb-quick-list">' + quickButtonsHtml + '</div>' +
        '<div id="sb-status" class="sb-status"></div>' +
      '</div>' +
      '<div class="sb-workspace">' +
        '<div id="sb-viewport" class="sb-viewport" tabindex="0" aria-label="Stammbaum-Canvas (Ziehen zum Verschieben, Scrollen zum Zoomen)">' +
          '<div id="sb-guides" class="sb-guides" aria-hidden="true"></div>' +
          '<div id="sb-stage" class="sb-stage">' +
            '<svg id="sb-edges" class="sb-edges" aria-hidden="true"></svg>' +
            '<div id="sb-nodes" class="sb-nodes"></div>' +
          '</div>' +
          '<div id="sb-levels" class="sb-levels" aria-hidden="true"></div>' +
          '<div class="sb-controls" role="group" aria-label="Zoom-Steuerung">' +
            '<button type="button" id="sb-zoom-out" title="Verkleinern" aria-label="Verkleinern">−</button>' +
            '<span id="sb-zoom-pct" class="sb-zoom-pct">100%</span>' +
            '<button type="button" id="sb-zoom-in" title="Vergrößern" aria-label="Vergrößern">+</button>' +
            '<button type="button" id="sb-fit" title="Gesamten Ausschnitt einpassen">Einpassen</button>' +
            '<button type="button" id="sb-center" title="Zentrierte Person in die Mitte rücken">' + TARGET_ICON + ' Fokus</button>' +
          '</div>' +
        '</div>' +
        '<aside id="sb-panel" class="sb-panel" hidden aria-label="Personendetails"></aside>' +
      '</div>' +
    '</section>';

  const viewport = container.querySelector('#sb-viewport') as HTMLElement;
  const stage = container.querySelector('#sb-stage') as HTMLElement;
  const edgesSvg = container.querySelector('#sb-edges') as unknown as SVGSVGElement;
  const nodesEl = container.querySelector('#sb-nodes') as HTMLElement;
  const levelsEl = container.querySelector('#sb-levels') as HTMLElement;
  const guidesEl = container.querySelector('#sb-guides') as HTMLElement;
  const panelEl = container.querySelector('#sb-panel') as HTMLElement;
  const statusEl = container.querySelector('#sb-status') as HTMLElement;
  const zoomPctEl = container.querySelector('#sb-zoom-pct') as HTMLElement;
  const searchInput = container.querySelector('#sb-search') as HTMLInputElement;
  const searchResultsEl = container.querySelector('#sb-search-results') as HTMLElement;
  const ancSelect = container.querySelector('#sb-anc-depth') as HTMLSelectElement;
  const descSelect = container.querySelector('#sb-desc-depth') as HTMLSelectElement;
  const ancWrap = container.querySelector('#sb-anc-wrap') as HTMLElement;
  const descWrap = container.querySelector('#sb-desc-wrap') as HTMLElement;
  const sibBtn = container.querySelector('#sb-sib-btn') as HTMLButtonElement;

  const isDesktop = () => window.innerWidth >= 900;
  const getRightPanelWidth = () => (!panelEl.hidden && isDesktop() ? panelEl.offsetWidth || 380 : 0);

  function applyTransform() {
    stage.style.transform = 'translate3d(' + tx + 'px, ' + ty + 'px, 0) scale(' + zoom + ')';
    zoomPctEl.textContent = Math.round(zoom * 100) + '%';

    const levelPills = levelsEl.querySelectorAll<HTMLElement>('.sb-level-pill');
    const guideLines = guidesEl.querySelectorAll<HTMLElement>('.sb-guide-line');
    layout.levels.forEach((lv, idx) => {
      const screenY = ty + (lv.y - 16) * zoom;
      const pill = levelPills[idx];
      if (pill) pill.style.transform = 'translate3d(0, ' + Math.round(screenY) + 'px, 0) translateY(-50%)';
      const line = guideLines[idx];
      if (line) line.style.transform = 'translate3d(0, ' + Math.round(screenY) + 'px, 0)';
    });
  }

  function centerOnFocus(targetZoom?: number) {
    const rect = viewport.getBoundingClientRect();
    const vw = rect.width || window.innerWidth;
    const vh = rect.height || Math.max(420, window.innerHeight - 180);
    const z = targetZoom ?? (vw < 700 ? 0.72 : 0.92);
    const t = computeCenterTransform(layout.focusCenter, vw, vh, getRightPanelWidth(), z);
    zoom = t.zoom;
    tx = t.tx;
    ty = t.ty;
    applyTransform();
  }

  function fitView() {
    const rect = viewport.getBoundingClientRect();
    const vw = rect.width || window.innerWidth;
    const vh = rect.height || Math.max(420, window.innerHeight - 180);
    const t = computeFitTransform(layout.bounds, vw, vh, getRightPanelWidth(), 64, 56);
    zoom = t.zoom;
    tx = t.tx;
    ty = t.ty;
    applyTransform();
  }

  function zoomAt(factor: number, clientX?: number, clientY?: number) {
    const rect = viewport.getBoundingClientRect();
    const cx = clientX !== undefined ? clientX - rect.left : (rect.width - getRightPanelWidth()) / 2;
    const cy = clientY !== undefined ? clientY - rect.top : rect.height / 2;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
    const scaleRatio = nextZoom / zoom;
    tx = cx - (cx - tx) * scaleRatio;
    ty = cy - (cy - ty) * scaleRatio;
    zoom = nextZoom;
    applyTransform();
  }

  function syncToolbar() {
    container.querySelectorAll<HTMLButtonElement>('.sb-line-btn').forEach(btn => {
      btn.classList.toggle('is-active', (btn.dataset.line || '') === persistedState.treeFilter);
    });
    container.querySelectorAll<HTMLButtonElement>('.sb-seg').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.mode === persistedState.mode);
    });
    container.querySelectorAll<HTMLButtonElement>('.sb-quick-chip').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.quickId === persistedState.focusId);
    });
    ancSelect.value = String(persistedState.ancDepth);
    descSelect.value = String(persistedState.descDepth);
    ancWrap.hidden = persistedState.mode === 'descendants';
    descWrap.hidden = persistedState.mode === 'ancestors';
    sibBtn.classList.toggle('is-active', persistedState.showSiblings);
    sibBtn.setAttribute('aria-pressed', String(persistedState.showSiblings));
    const pool = filterPeopleByTree(people, persistedState.treeFilter);
    searchInput.placeholder =
      persistedState.treeFilter === 'fuerlinger'
        ? 'Fürlinger durchsuchen (' + pool.length + ')…'
        : persistedState.treeFilter === 'leitner'
          ? 'Leitner durchsuchen (' + pool.length + ')…'
          : 'Person suchen & zentrieren (' + pool.length + ')…';
  }

  function renderPanel() {
    const selId = persistedState.selectedId;
    if (!selId || !peopleById.has(selId)) {
      panelEl.hidden = true;
      panelEl.innerHTML = '';
      updateSelectedCardHighlight();
      return;
    }

    const p = peopleById.get(selId)!;
    const treeColor = TREE_COLORS[p.tree] || '#8a4b1f';
    const treeLabel = TREE_LABELS[p.tree] || p.tree;
    const branchColor = BRANCH_COLORS[p.branch] || treeColor;
    const branchLabel = BRANCH_LABELS[p.branch] || p.branch;
    const places = collectPersonPlaces(p);
    const isCentered = p.id === persistedState.focusId;

    const relChip = (rid: string) => {
      const rp = peopleById.get(rid);
      if (!rp) return '';
      const dotColor = TREE_COLORS[rp.tree] || '#8a4b1f';
      return '<button type="button" class="sb-rel-chip" data-pick-person="' + esc(rid) + '"><span class="sb-dot" style="background:' + dotColor + '"></span>' + esc(rp.name) + '</button>';
    };

    const partnersHtml = p.partners.length
      ? p.partners
          .map(pt => {
            const link = pt.id && peopleById.has(pt.id) ? relChip(pt.id) : '<span class="sb-rel-text">' + esc(pt.name || '?') + '</span>';
            const metaParts: string[] = [];
            if (pt.marriageDate) metaParts.push('∞ ' + esc(pt.marriageDate));
            if (pt.marriagePlace) metaParts.push(mapsLinkHtml(pt.marriagePlace, 'sb-map-inline'));
            if (pt.note) metaParts.push(esc(pt.note));
            return '<div class="sb-partner-row">' + link + (metaParts.length ? '<div class="sb-partner-meta">' + metaParts.join(' · ') + '</div>' : '') + '</div>';
          })
          .join('')
      : '';

    const photoSources = p.sources.filter(k => Boolean(sourcesByKey.get(k)?.image));
    const docSources = p.sources.filter(k => !sourcesByKey.get(k)?.image);

    const sourcesHtml = p.sources.length
      ? '<div class="sb-sec"><div class="sb-sec-title">Quellen (' + p.sources.length + ')</div>' +
        (photoSources.length
          ? '<div class="sb-src-grid">' + photoSources.map(key => {
              const s = sourcesByKey.get(key);
              const imgPath = s?.image || key;
              return '<figure class="sb-src-card"><img loading="lazy" src="' + esc(thumbUrl(imgPath)) + '" data-lb="' + esc(imgPath) + '" alt="' + esc(s?.file || key) + '" /><figcaption><a href="#/s/' + encodeURIComponent(key) + '">' + esc(s?.file || key) + '</a></figcaption></figure>';
            }).join('') + '</div>'
          : '') +
        (docSources.length
          ? '<div class="sb-doc-list">' + docSources.map(key => {
              const s = sourcesByKey.get(key);
              return '<a class="sb-doc-chip" href="#/s/' + encodeURIComponent(key) + '">📄 <span>' + esc(s?.file || key) + '</span></a>';
            }).join('') + '</div>'
          : '') +
        '</div>'
      : '';

    panelEl.hidden = false;
    panelEl.innerHTML =
      '<div class="sb-panel-head" style="border-top: 4px solid ' + treeColor + '">' +
        '<div class="sb-panel-head-top">' +
          '<div class="sb-panel-badges">' +
            '<span class="sb-pill sb-pill-line" style="background:' + treeColor + ';border-color:' + treeColor + ';color:#fff">' + esc(treeLabel) + '</span>' +
            (branchLabel !== treeLabel ? '<span class="sb-pill" style="border-color:' + branchColor + ';color:' + branchColor + '">' + esc(branchLabel) + '</span>' : '') +
            '<span class="sb-pill">Gen. ' + p.generation + '</span>' +
          '</div>' +
          '<button type="button" id="sb-panel-close" class="sb-icon-btn" aria-label="Detailansicht schließen" title="Schließen">✕</button>' +
        '</div>' +
        '<h2 class="sb-panel-name">' + esc(p.name) + '</h2>' +
        (p.role ? '<p class="sb-panel-role">' + esc(p.role) + '</p>' : '') +
        '<div class="sb-panel-actions">' +
          '<button type="button" id="sb-panel-center" class="sb-btn-primary">' + TARGET_ICON + ' ' + (isCentered ? 'Zentriert' : 'Im Stammbaum zentrieren') + '</button>' +
          '<a class="sb-btn-secondary" href="#/p/' + esc(p.id) + '">📄 Vollansicht</a>' +
          '<a class="sb-btn-secondary issue-link" href="' + esc(buildPersonIssueUrl(p, peopleById, opts.treesById ?? new Map())) + '" target="_blank" rel="noopener noreferrer" title="Öffnet ein vorausgefülltes GitHub-Issue zu dieser Person">✏️ Änderung per GitHub-Issue melden ↗</a>' +
        '</div>' +
      '</div>' +
      '<div class="sb-panel-body">' +
        '<div class="sb-sec"><div class="sb-sec-title">Lebensdaten</div><dl class="sb-dl">' +
          '<div><dt>Geboren</dt><dd>' + formatDateWithOptionalMap(p.birthDate) + (p.birthPlace ? ' · ' + mapsLinkHtml(p.birthPlace, 'sb-map-inline') : '') + '</dd></div>' +
          '<div><dt>Gestorben</dt><dd>' + formatDateWithOptionalMap(p.deathDate) + (p.deathPlace ? ' · ' + mapsLinkHtml(p.deathPlace, 'sb-map-inline') : '') + '</dd></div>' +
        '</dl></div>' +
        (places.length
          ? '<div class="sb-sec"><div class="sb-sec-title">Orte & Adressen (Google Maps)</div><div class="sb-map-list">' + places.map(item => '<div class="sb-map-item">' + mapsLinkHtml(item.place) + '</div>').join('') + '</div></div>'
          : '') +
        '<div class="sb-sec"><div class="sb-sec-title">Familie</div>' +
          (p.parents.length ? '<div class="sb-rel-group"><span class="sb-rel-lbl">Eltern</span><div class="sb-rel-chips">' + p.parents.map(relChip).join('') + '</div></div>' : '') +
          (partnersHtml ? '<div class="sb-rel-group"><span class="sb-rel-lbl">Partner/in</span>' + partnersHtml + '</div>' : '') +
          (p.children.length ? '<div class="sb-rel-group"><span class="sb-rel-lbl">Kinder (' + p.children.length + ')</span><div class="sb-rel-chips">' + p.children.map(relChip).join('') + '</div></div>' : '') +
          (p.siblings.length ? '<div class="sb-rel-group"><span class="sb-rel-lbl">Geschwister (' + p.siblings.length + ')</span><div class="sb-rel-chips">' + p.siblings.map(relChip).join('') + '</div></div>' : '') +
          (p.related.length ? '<div class="sb-rel-group"><span class="sb-rel-lbl">Weitere Bezüge</span><div class="sb-rel-chips">' + p.related.map(r => relChip(r.id)).join('') + '</div></div>' : '') +
        '</div>' +
        (p.notes && p.notes !== '–' ? '<div class="sb-sec"><div class="sb-sec-title">Chronik-Notizen</div><p class="sb-notes">' + esc(p.notes) + '</p></div>' : '') +
        sourcesHtml +
      '</div>';

    panelEl.querySelector('#sb-panel-close')?.addEventListener('click', () => {
      persistedState.selectedId = null;
      renderPanel();
    });

    panelEl.querySelector('#sb-panel-center')?.addEventListener('click', () => {
      centerPerson(p.id, true);
    });

    panelEl.querySelectorAll<HTMLButtonElement>('[data-pick-person]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextId = btn.dataset.pickPerson!;
        const isVisible = layout.nodes.some(n => n.personId === nextId);
        if (isVisible) {
          selectPerson(nextId);
        } else {
          centerPerson(nextId, true);
        }
      });
    });

    updateSelectedCardHighlight();
  }

  function updateSelectedCardHighlight() {
    nodesEl.querySelectorAll<HTMLElement>('.sb-card').forEach(el => {
      el.classList.toggle('is-selected', el.dataset.personId === persistedState.selectedId);
    });
  }

  function renderTree(recenter = false) {
    layout = computeTreeLayout(peopleById, {
      focusId: persistedState.focusId,
      mode: persistedState.mode,
      ancDepth: persistedState.ancDepth,
      descDepth: persistedState.descDepth,
      showSiblings: persistedState.showSiblings,
    });

    const focusPerson = peopleById.get(persistedState.focusId);
    statusEl.textContent = focusPerson
      ? 'Zentrum: ' + focusPerson.name + ' (' + (TREE_LABELS[focusPerson.tree] || focusPerson.tree) + ') · ' + layout.nodes.length + ' Personen · ' + layout.levels.length + ' Ebenen'
      : '';

    const pad = 120;
    const minX = layout.bounds.minX - pad;
    const minY = layout.bounds.minY - pad;
    const w = Math.max(100, layout.bounds.width + pad * 2);
    const h = Math.max(100, layout.bounds.height + pad * 2);
    edgesSvg.setAttribute('viewBox', minX + ' ' + minY + ' ' + w + ' ' + h);
    edgesSvg.style.left = minX + 'px';
    edgesSvg.style.top = minY + 'px';
    edgesSvg.style.width = w + 'px';
    edgesSvg.style.height = h + 'px';

    edgesSvg.innerHTML = layout.edges
      .map(e => {
        const cls = e.kind === 'partner' ? 'sb-edge-partner' : 'sb-edge-pc';
        const ring =
          e.kind === 'partner' && e.midX !== undefined && e.midY !== undefined
            ? '<circle class="sb-partner-dot" cx="' + e.midX + '" cy="' + e.midY + '" r="3.5" />'
            : '';
        return '<path class="' + cls + '" d="' + e.path + '" fill="none" />' + ring;
      })
      .join('');

    nodesEl.innerHTML = layout.nodes
      .map(n => {
        const p = peopleById.get(n.personId);
        if (!p) return '';
        const treeColor = TREE_COLORS[p.tree] || '#8a4b1f';
        const color = BRANCH_COLORS[p.branch] || treeColor;
        const treeLabel = TREE_LABELS[p.tree] || p.tree;
        const branchLabel = BRANCH_LABELS[p.branch] || p.branch;
        const isSel = persistedState.selectedId === p.id;
        const cls = ['sb-card', 'sb-tree-' + p.tree, n.isFocus ? 'is-focus' : '', isSel ? 'is-selected' : '', n.role === 'partner' ? 'is-partner' : ''].filter(Boolean).join(' ');
        const firstPlace = p.places[0] || '';
        const footLabel = branchLabel === treeLabel ? treeLabel + ' · G' + p.generation : treeLabel + ' · ' + branchLabel;
        return '<div class="' + cls + '" data-person-id="' + esc(p.id) + '" style="left:' + n.x + 'px;top:' + n.y + 'px;width:' + CARD_W + 'px;height:' + CARD_H + 'px;--branch:' + color + ';--tree:' + treeColor + '" role="button" tabindex="0" aria-label="' + esc(p.name) + '">' +
          (n.moreAncestors > 0 ? '<button type="button" class="sb-more sb-more-top" data-center-id="' + esc(p.id) + '" title="' + n.moreAncestors + ' weitere Vorfahren anzeigen">+' + n.moreAncestors + ' ↑</button>' : '') +
          '<div class="sb-card-top"><span class="sb-card-name" title="' + esc(p.name) + '">' + esc(p.name) + '</span><button type="button" class="sb-card-center" data-center-id="' + esc(p.id) + '" title="Im Stammbaum zentrieren" aria-label="' + esc(p.name) + ' zentrieren">' + TARGET_ICON + '</button></div>' +
          '<div class="sb-card-life" title="' + esc(shortLife(p)) + '">' + esc(shortLife(p)) + '</div>' +
          '<div class="sb-card-foot"><span class="sb-card-branch" title="' + esc(footLabel) + ' · G' + p.generation + '">' + esc(footLabel) + '</span>' +
            (firstPlace ? '<span class="sb-card-place" title="' + esc(firstPlace) + '">📍 ' + esc(firstPlace) + '</span>' : p.sources.length ? '<span class="sb-card-place">📄 ' + p.sources.length + '</span>' : '') +
          '</div>' +
          (n.moreDescendants > 0 ? '<button type="button" class="sb-more sb-more-bot" data-center-id="' + esc(p.id) + '" title="' + n.moreDescendants + ' weitere Nachkommen anzeigen">+' + n.moreDescendants + ' ↓</button>' : '') +
        '</div>';
      })
      .join('');

    levelsEl.innerHTML = layout.levels
      .map(lv => '<div class="sb-level-pill' + (lv.level === 0 ? ' is-zero' : '') + '">' + esc(lv.label) + '</div>')
      .join('');
    guidesEl.innerHTML = layout.levels
      .map(lv => '<div class="sb-guide-line' + (lv.level === 0 ? ' is-zero' : '') + '"></div>')
      .join('');

    syncToolbar();
    if (recenter) centerOnFocus();
    else applyTransform();
  }

  function selectPerson(id: string) {
    if (!peopleById.has(id)) return;
    const wasClosed = panelEl.hidden;
    persistedState.selectedId = id;
    renderPanel();
    if (wasClosed && isDesktop()) centerOnFocus(zoom);
  }

  function centerPerson(id: string, openDetails = true) {
    if (!peopleById.has(id)) return;
    persistedState.focusId = id;
    if (openDetails) persistedState.selectedId = id;
    onFocusChange?.(id);
    renderPanel();
    renderTree(true);
  }

  let activePointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let startTx = 0;
  let startTy = 0;
  let isDragging = false;
  let captured = false;

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement;
    if (target.closest('.sb-controls') || target.closest('.sb-card-center') || target.closest('.sb-more')) return;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    startTx = tx;
    startTy = ty;
    isDragging = false;
    captured = false;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!isDragging && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      isDragging = true;
      viewport.classList.add('is-dragging');
      if (!captured) {
        try { viewport.setPointerCapture(e.pointerId); captured = true; } catch {}
      }
    }
    if (isDragging) {
      tx = startTx + dx;
      ty = startTy + dy;
      applyTransform();
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    if (captured) {
      try { viewport.releasePointerCapture(e.pointerId); } catch {}
    }
    viewport.classList.remove('is-dragging');
    const wasDrag = isDragging;
    activePointerId = null;
    isDragging = false;
    captured = false;
    if (wasDrag) e.preventDefault();
  };

  viewport.addEventListener('pointerdown', onPointerDown);
  viewport.addEventListener('pointermove', onPointerMove);
  viewport.addEventListener('pointerup', onPointerUp);
  viewport.addEventListener('pointercancel', onPointerUp);

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.0014);
    zoomAt(factor, e.clientX, e.clientY);
  };
  viewport.addEventListener('wheel', onWheel, { passive: false });

  nodesEl.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const centerBtn = target.closest<HTMLElement>('[data-center-id]');
    if (centerBtn) {
      e.stopPropagation();
      centerPerson(centerBtn.dataset.centerId!, true);
      return;
    }
    const card = target.closest<HTMLElement>('.sb-card');
    if (card && card.dataset.personId) selectPerson(card.dataset.personId);
  });

  nodesEl.addEventListener('dblclick', e => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.sb-card');
    if (card && card.dataset.personId) centerPerson(card.dataset.personId, true);
  });

  nodesEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = (e.target as HTMLElement).closest<HTMLElement>('.sb-card');
      if (card && card.dataset.personId) { e.preventDefault(); selectPerson(card.dataset.personId); }
    }
  });

  container.querySelectorAll<HTMLButtonElement>('.sb-line-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const line = (btn.dataset.line || '') as '' | 'fuerlinger' | 'leitner';
      persistedState.treeFilter = line;
      const cur = peopleById.get(persistedState.focusId);
      if (line && cur && cur.tree !== line) {
        const pool = filterPeopleByTree(people, line);
        const nextId = pickDefaultFocusId(pool);
        if (nextId) { centerPerson(nextId, false); return; }
      }
      syncToolbar();
      if (searchInput.value.trim()) updateSearchResults();
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.sb-quick-chip').forEach(btn => {
    btn.addEventListener('click', () => { centerPerson(btn.dataset.quickId!, true); });
  });

  container.querySelectorAll<HTMLButtonElement>('.sb-seg').forEach(btn => {
    btn.addEventListener('click', () => {
      persistedState.mode = btn.dataset.mode as TreeMode;
      renderTree(true);
    });
  });

  ancSelect.addEventListener('change', () => { persistedState.ancDepth = Number(ancSelect.value); renderTree(true); });
  descSelect.addEventListener('change', () => { persistedState.descDepth = Number(descSelect.value); renderTree(true); });
  sibBtn.addEventListener('click', () => { persistedState.showSiblings = !persistedState.showSiblings; renderTree(true); });

  container.querySelector('#sb-zoom-in')?.addEventListener('click', () => zoomAt(1.22));
  container.querySelector('#sb-zoom-out')?.addEventListener('click', () => zoomAt(1 / 1.22));
  container.querySelector('#sb-fit')?.addEventListener('click', () => fitView());
  container.querySelector('#sb-center')?.addEventListener('click', () => centerOnFocus());

  const updateSearchResults = () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      searchResultsEl.hidden = true;
      searchResultsEl.innerHTML = '';
      return;
    }
    const pool = filterPeopleByTree(people, persistedState.treeFilter);
    const matches: CanvasPerson[] = [];
    for (let i = 0; i < pool.length && matches.length < 14; i++) {
      const p = pool[i];
      const hay = (p.name + ' ' + (p.birthDate || '') + ' ' + p.places.join(' ') + ' ' + p.branch + ' ' + p.tree).toLowerCase();
      if (hay.includes(q)) matches.push(p);
    }
    if (!matches.length) {
      searchResultsEl.hidden = false;
      searchResultsEl.innerHTML = '<div class="sb-search-empty">Keine Person gefunden</div>';
      return;
    }
    searchResultsEl.hidden = false;
    searchResultsEl.innerHTML = matches
      .map(p => {
        const treeColor = TREE_COLORS[p.tree] || '#8a4b1f';
        const treeLabel = TREE_LABELS[p.tree] || p.tree;
        const bLabel = BRANCH_LABELS[p.branch] || p.branch; const sub = bLabel === treeLabel ? treeLabel : treeLabel + ' · ' + bLabel; return '<button type="button" class="sb-search-item" data-search-id="' + esc(p.id) + '"><strong><span class="sb-dot" style="background:' + treeColor + '"></span>' + esc(p.name) + '</strong><span>' + esc(sub) + ' · Gen. ' + p.generation + (p.birthDate ? ' · * ' + esc(p.birthDate) : '') + '</span></button>';
      })
      .join('');
  };

  searchInput.addEventListener('input', updateSearchResults);
  searchInput.addEventListener('focus', updateSearchResults);
  searchResultsEl.addEventListener('click', e => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-search-id]');
    if (!btn) return;
    const id = btn.dataset.searchId!;
    searchInput.value = '';
    searchResultsEl.hidden = true;
    centerPerson(id, true);
  });

  const onDocClick = (e: MouseEvent) => {
    if (!(e.target as HTMLElement).closest('.sb-search-wrap')) searchResultsEl.hidden = true;
  };
  document.addEventListener('click', onDocClick);

  const onResize = () => applyTransform();
  window.addEventListener('resize', onResize);

  renderPanel();
  renderTree(true);

  return () => {
    document.removeEventListener('click', onDocClick);
    window.removeEventListener('resize', onResize);
  };
}
