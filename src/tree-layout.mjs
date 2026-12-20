export const CARD_W = 216;
export const CARD_H = 82;
export const PARTNER_GAP = 28;
export const H_GAP = 28;
export const V_GAP = 84;
export const ROW_PITCH = CARD_H + V_GAP;

function getPartnerIds(person, byId) {
  const seen = new Set();
  const res = [];
  for (const pt of person.partners || []) {
    const pid = typeof pt === "string" ? pt : pt?.id;
    if (pid && pid !== person.id && !seen.has(pid) && byId.has(pid)) {
      seen.add(pid);
      res.push(pid);
    }
  }
  return res;
}

function getParentIds(person, byId) {
  const seen = new Set();
  const res = [];
  for (const pid of person.parents || []) {
    if (pid && pid !== person.id && !seen.has(pid) && byId.has(pid)) {
      seen.add(pid);
      res.push(pid);
    }
  }
  return res;
}

function getChildIds(person, byId) {
  const seen = new Set();
  const res = [];
  for (const cid of person.children || []) {
    if (cid && cid !== person.id && !seen.has(cid) && byId.has(cid)) {
      seen.add(cid);
      res.push(cid);
    }
  }
  return res;
}

function getSiblingIds(person, byId) {
  const seen = new Set();
  const res = [];
  for (const sid of person.siblings || []) {
    if (sid && sid !== person.id && !seen.has(sid) && byId.has(sid)) {
      seen.add(sid);
      res.push(sid);
    }
  }
  return res;
}

export function computeTreeLayout(byId, opts) {
  const {
    focusId,
    mode = "hourglass",
    ancDepth = 3,
    descDepth = 2,
    showSiblings = false,
  } = opts;

  const focus = byId.get(focusId);
  if (!focus) {
    return { nodes: [], edges: [], levels: [], bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0 }, focusCenter: { x: 0, y: 0 } };
  }

  const nodes = [];
  const edges = [];

  // 1. Build Focus Unit at y = 0 (Focus person + partners to the right)
  const focusPartnerIds = getPartnerIds(focus, byId);
  const focusKey = `focus:${focus.id}`;
  const focusX = 0;
  const focusY = 0;

  const focusParents = getParentIds(focus, byId);
  const focusChildren = getChildIds(focus, byId);
  const showAnc = mode === "hourglass" || mode === "ancestors";
  const showDesc = mode === "hourglass" || mode === "descendants";

  nodes.push({
    key: focusKey,
    personId: focus.id,
    x: focusX,
    y: focusY,
    level: 0,
    role: "focus",
    isFocus: true,
    moreAncestors: showAnc && ancDepth > 0 ? 0 : focusParents.length,
    moreDescendants: showDesc && descDepth > 0 ? 0 : focusChildren.length,
  });

  const partnerKeys = [];
  let curPartnerX = focusX + CARD_W + PARTNER_GAP;
  for (let i = 0; i < focusPartnerIds.length; i++) {
    const pid = focusPartnerIds[i];
    const pObj = byId.get(pid);
    const pKey = `focus-partner:${pid}:${i}`;
    partnerKeys.push(pKey);
    const pParents = getParentIds(pObj, byId);
    const pExtraChildren = getChildIds(pObj, byId).filter((c) => !focusChildren.includes(c));
    nodes.push({
      key: pKey,
      personId: pid,
      x: curPartnerX,
      y: focusY,
      level: 0,
      role: "partner",
      isFocus: false,
      moreAncestors: pParents.length,
      moreDescendants: showDesc && descDepth > 0 ? pExtraChildren.length : getChildIds(pObj, byId).length,
    });
    const prevX = i === 0 ? focusX : curPartnerX - CARD_W - PARTNER_GAP;
    const prevKey = i === 0 ? focusKey : partnerKeys[i - 1];
    const yMid = focusY + CARD_H / 2;
    edges.push({
      id: `edge-partner-${prevKey}-${pKey}`,
      kind: "partner",
      fromKey: prevKey,
      toKey: pKey,
      path: `M ${prevX + CARD_W} ${yMid} L ${curPartnerX} ${yMid}`,
      midX: prevX + CARD_W + PARTNER_GAP / 2,
      midY: yMid,
    });
    curPartnerX += CARD_W + PARTNER_GAP;
  }

  // Optional Siblings at y = 0 to the left of Focus
  const siblingNodes = [];
  if (showSiblings) {
    const sibIds = getSiblingIds(focus, byId).filter((sid) => !focusPartnerIds.includes(sid));
    let sibRightEdge = focusX - H_GAP * 1.5;
    for (let i = 0; i < sibIds.length; i++) {
      const sid = sibIds[i];
      const sObj = byId.get(sid);
      const sx = sibRightEdge - CARD_W;
      const sKey = `sibling:${sid}:${i}`;
      const sNode = {
        key: sKey,
        personId: sid,
        x: sx,
        y: focusY,
        level: 0,
        role: "sibling",
        isFocus: false,
        moreAncestors: 0,
        moreDescendants: getChildIds(sObj, byId).length,
      };
      nodes.push(sNode);
      siblingNodes.push(sNode);
      sibRightEdge = sx - H_GAP;
    }
  }

  // 2. Ancestors Tree (going UP, level = -1, -2, ..., -ancDepth)
  if (showAnc && ancDepth > 0 && focusParents.length > 0) {
    function buildAncTree(personId, depthLeft, pathSet, branchTag) {
      const person = byId.get(personId);
      const rawParents = getParentIds(person, byId).filter((pid) => !pathSet.has(pid));
      if (depthLeft <= 0 || rawParents.length === 0) {
        return {
          personId,
          key: `anc:${personId}:${branchTag}`,
          width: CARD_W,
          parents: [],
          moreAncestors: rawParents.length,
        };
      }
      const nextSet = new Set(pathSet);
      nextSet.add(personId);
      const parentTrees = rawParents.map((pid, idx) =>
        buildAncTree(pid, depthLeft - 1, nextSet, `${branchTag}.${idx}`)
      );
      const gap = parentTrees.length === 2 ? PARTNER_GAP : H_GAP;
      const totalW =
        parentTrees.reduce((acc, t) => acc + t.width, 0) +
        (parentTrees.length - 1) * gap;
      return {
        personId,
        key: `anc:${personId}:${branchTag}`,
        width: Math.max(CARD_W, totalW),
        parents: parentTrees,
        moreAncestors: 0,
      };
    }

    const topParentTrees = focusParents.map((pid, idx) =>
      buildAncTree(pid, ancDepth - 1, new Set([focus.id]), `r${idx}`)
    );
    const topGap = topParentTrees.length === 2 ? PARTNER_GAP : H_GAP;
    const totalAncW =
      topParentTrees.reduce((acc, t) => acc + t.width, 0) +
      (topParentTrees.length - 1) * topGap;

    // Align parents' center directly above focus card center (focusX + CARD_W / 2)
    const ancStartX = focusX + CARD_W / 2 - totalAncW / 2;

    function placeAncTree(tree, leftX, level) {
      const y = level * ROW_PITCH;
      const nodeX = leftX + (tree.width - CARD_W) / 2;
      const pObj = byId.get(tree.personId);
      nodes.push({
        key: tree.key,
        personId: tree.personId,
        x: nodeX,
        y,
        level,
        role: "ancestor",
        isFocus: false,
        moreAncestors: tree.moreAncestors,
        moreDescendants: Math.max(0, getChildIds(pObj, byId).length - 1),
      });

      if (tree.parents.length > 0) {
        const gap = tree.parents.length === 2 ? PARTNER_GAP : H_GAP;
        const innerW =
          tree.parents.reduce((acc, t) => acc + t.width, 0) +
          (tree.parents.length - 1) * gap;
        let curX = leftX + (tree.width - innerW) / 2;
        const placedParents = [];
        for (const pt of tree.parents) {
          const placed = placeAncTree(pt, curX, level - 1);
          placedParents.push(placed);
          curX += pt.width + gap;
        }
        connectParentsToChild(placedParents, { key: tree.key, x: nodeX, y });
      }
      return { key: tree.key, x: nodeX, y };
    }

    function connectParentsToChild(parentPlacements, childPlacement) {
      const childTopX = childPlacement.x + CARD_W / 2;
      const childTopY = childPlacement.y;
      const parentY = parentPlacements[0].y;
      const parentBottomY = parentY + CARD_H;
      const midY = parentBottomY + V_GAP / 2;

      if (parentPlacements.length === 2) {
        const p1 = parentPlacements[0];
        const p2 = parentPlacements[1];
        const pMidY = parentY + CARD_H / 2;
        const p1Right = p1.x + CARD_W;
        const p2Left = p2.x;
        const coupleMidX = (p1Right + p2Left) / 2;
        edges.push({
          id: `edge-anc-partner-${p1.key}-${p2.key}`,
          kind: "partner",
          fromKey: p1.key,
          toKey: p2.key,
          path: `M ${p1Right} ${pMidY} L ${p2Left} ${pMidY}`,
          midX: coupleMidX,
          midY: pMidY,
        });
        edges.push({
          id: `edge-anc-pc-${p1.key}-${childPlacement.key}`,
          kind: "parent-child",
          fromKey: p1.key,
          toKey: childPlacement.key,
          path: `M ${coupleMidX} ${pMidY} L ${coupleMidX} ${midY} L ${childTopX} ${midY} L ${childTopX} ${childTopY}`,
        });
      } else {
        for (const p of parentPlacements) {
          const px = p.x + CARD_W / 2;
          edges.push({
            id: `edge-anc-pc-${p.key}-${childPlacement.key}`,
            kind: "parent-child",
            fromKey: p.key,
            toKey: childPlacement.key,
            path: `M ${px} ${parentBottomY} L ${px} ${midY} L ${childTopX} ${midY} L ${childTopX} ${childTopY}`,
          });
        }
      }
    }

    let curTopX = ancStartX;
    const placedTopParents = [];
    for (const pt of topParentTrees) {
      const placed = placeAncTree(pt, curTopX, -1);
      placedTopParents.push(placed);
      curTopX += pt.width + topGap;
    }

    // Connect top parents to focus (and siblings if shown)
    connectParentsToChild(placedTopParents, { key: focusKey, x: focusX, y: focusY });
    if (siblingNodes.length > 0 && placedTopParents.length > 0) {
      const anchorParent = placedTopParents[0];
      const busY = anchorParent.y + CARD_H + V_GAP / 2;
      const focusTopX = focusX + CARD_W / 2;
      for (const sn of siblingNodes) {
        const sx = sn.x + CARD_W / 2;
        edges.push({
          id: `edge-sib-pc-${anchorParent.key}-${sn.key}`,
          kind: "parent-child",
          fromKey: anchorParent.key,
          toKey: sn.key,
          path: `M ${focusTopX} ${busY} L ${sx} ${busY} L ${sx} ${sn.y}`,
        });
      }
    }
  } else if (siblingNodes.length > 0) {
    // No parents rendered, connect siblings with subtle dashed sibling rail above y=0
    const railY = focusY - 22;
    const focusTopX = focusX + CARD_W / 2;
    for (const sn of siblingNodes) {
      const sx = sn.x + CARD_W / 2;
      edges.push({
        id: `edge-sib-rail-${focusKey}-${sn.key}`,
        kind: "sibling",
        fromKey: focusKey,
        toKey: sn.key,
        path: `M ${focusTopX} ${focusY} L ${focusTopX} ${railY} L ${sx} ${railY} L ${sx} ${sn.y}`,
      });
    }
  }

  // 3. Descendants Tree (going DOWN, level = +1, +2, ..., +descDepth)
  if (showDesc && descDepth > 0 && focusChildren.length > 0) {
    function buildDescTree(personId, depthLeft, pathSet, branchTag) {
      const person = byId.get(personId);
      const partners = getPartnerIds(person, byId).filter((pid) => !pathSet.has(pid));
      const unitCount = 1 + partners.length;
      const unitW = unitCount * CARD_W + (unitCount - 1) * PARTNER_GAP;

      const nextSet = new Set(pathSet);
      nextSet.add(personId);
      partners.forEach((pid) => nextSet.add(pid));

      const rawChildren = getChildIds(person, byId).filter((cid) => !nextSet.has(cid));
      if (depthLeft <= 0 || rawChildren.length === 0) {
        return {
          personId,
          key: `desc:${personId}:${branchTag}`,
          partners,
          unitW,
          width: unitW,
          children: [],
          moreDescendants: rawChildren.length,
        };
      }
      const childTrees = rawChildren.map((cid, idx) =>
        buildDescTree(cid, depthLeft - 1, nextSet, `${branchTag}.${idx}`)
      );
      const childrenW =
        childTrees.reduce((acc, t) => acc + t.width, 0) +
        (childTrees.length - 1) * H_GAP;
      return {
        personId,
        key: `desc:${personId}:${branchTag}`,
        partners,
        unitW,
        width: Math.max(unitW, childrenW),
        children: childTrees,
        moreDescendants: 0,
      };
    }

    const baseVisited = new Set([focus.id, ...focusPartnerIds]);
    const childTrees = focusChildren
      .filter((cid) => !baseVisited.has(cid))
      .map((cid, idx) => buildDescTree(cid, descDepth - 1, baseVisited, `c${idx}`));

    if (childTrees.length > 0) {
      const totalDescW =
        childTrees.reduce((acc, t) => acc + t.width, 0) +
        (childTrees.length - 1) * H_GAP;

      // Anchor point below focus couple (midpoint between focus and first partner, or focus center)
      const stemX =
        focusPartnerIds.length > 0
          ? focusX + CARD_W + PARTNER_GAP / 2
          : focusX + CARD_W / 2;
      const stemStartY =
        focusPartnerIds.length > 0 ? focusY + CARD_H / 2 : focusY + CARD_H;
      const descStartX = stemX - totalDescW / 2;

      function placeDescTree(tree, leftX, level) {
        const y = level * ROW_PITCH;
        const unitLeftX = leftX + (tree.width - tree.unitW) / 2;
        const pObj = byId.get(tree.personId);

        nodes.push({
          key: tree.key,
          personId: tree.personId,
          x: unitLeftX,
          y,
          level,
          role: "descendant",
          isFocus: false,
          moreAncestors: 0,
          moreDescendants: tree.moreDescendants,
        });

        let prevKey = tree.key;
        let prevX = unitLeftX;
        for (let i = 0; i < tree.partners.length; i++) {
          const pid = tree.partners[i];
          const ptObj = byId.get(pid);
          const ptKey = `${tree.key}:pt${i}:${pid}`;
          const ptX = prevX + CARD_W + PARTNER_GAP;
          const yMid = y + CARD_H / 2;
          nodes.push({
            key: ptKey,
            personId: pid,
            x: ptX,
            y,
            level,
            role: "partner",
            isFocus: false,
            moreAncestors: getParentIds(ptObj, byId).length,
            moreDescendants: 0,
          });
          edges.push({
            id: `edge-desc-partner-${prevKey}-${ptKey}`,
            kind: "partner",
            fromKey: prevKey,
            toKey: ptKey,
            path: `M ${prevX + CARD_W} ${yMid} L ${ptX} ${yMid}`,
            midX: prevX + CARD_W + PARTNER_GAP / 2,
            midY: yMid,
          });
          prevKey = ptKey;
          prevX = ptX;
        }

        if (tree.children.length > 0) {
          const childrenW =
            tree.children.reduce((acc, t) => acc + t.width, 0) +
            (tree.children.length - 1) * H_GAP;
          let curX = leftX + (tree.width - childrenW) / 2;
          const childMidY = y + CARD_H + V_GAP / 2;
          const parentStemX =
            tree.partners.length > 0
              ? unitLeftX + CARD_W + PARTNER_GAP / 2
              : unitLeftX + CARD_W / 2;
          const parentStemY =
            tree.partners.length > 0 ? y + CARD_H / 2 : y + CARD_H;

          for (const ct of tree.children) {
            const placedChild = placeDescTree(ct, curX, level + 1);
            const cTopX = placedChild.x + CARD_W / 2;
            edges.push({
              id: `edge-desc-pc-${tree.key}-${placedChild.key}`,
              kind: "parent-child",
              fromKey: tree.key,
              toKey: placedChild.key,
              path: `M ${parentStemX} ${parentStemY} L ${parentStemX} ${childMidY} L ${cTopX} ${childMidY} L ${cTopX} ${placedChild.y}`,
            });
            curX += ct.width + H_GAP;
          }
        }

        return { key: tree.key, x: unitLeftX, y };
      }

      let curChildX = descStartX;
      const firstBusY = focusY + CARD_H + V_GAP / 2;
      for (const ct of childTrees) {
        const placedChild = placeDescTree(ct, curChildX, 1);
        const cTopX = placedChild.x + CARD_W / 2;
        edges.push({
          id: `edge-root-pc-${focusKey}-${placedChild.key}`,
          kind: "parent-child",
          fromKey: focusKey,
          toKey: placedChild.key,
          path: `M ${stemX} ${stemStartY} L ${stemX} ${firstBusY} L ${cTopX} ${firstBusY} L ${cTopX} ${placedChild.y}`,
        });
        curChildX += ct.width + H_GAP;
      }
    }
  }

  // Compute bounds
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const n of nodes) {
    if (n.x < minX) minX = n.x;
    if (n.x + CARD_W > maxX) maxX = n.x + CARD_W;
    if (n.y < minY) minY = n.y;
    if (n.y + CARD_H > maxY) maxY = n.y + CARD_H;
  }

  const focusCenter = {
    x: focusPartnerIds.length > 0 ? focusX + CARD_W + PARTNER_GAP / 2 : focusX + CARD_W / 2,
    y: focusY + CARD_H / 2,
  };

  const levelSet = new Map();
  for (const n of nodes) {
    if (!levelSet.has(n.level)) {
      levelSet.set(n.level, n.y);
    }
  }
  const levels = [...levelSet.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([level, y]) => ({
      level,
      y,
      label: formatLevelLabel(level),
    }));

  return {
    nodes,
    edges,
    levels,
    bounds: {
      minX,
      maxX,
      minY,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
    focusCenter,
  };
}


export function formatLevelLabel(level) {
  if (level === 0) return "0 · Zentriert";
  if (level === -1) return "−1 · Eltern";
  if (level === -2) return "−2 · Großeltern";
  if (level === -3) return "−3 · Urgroßeltern";
  if (level === -4) return "−4 · Alteltern";
  if (level < -4) return `−${Math.abs(level)} · Vorfahren`;
  if (level === 1) return "+1 · Kinder";
  if (level === 2) return "+2 · Enkel";
  if (level === 3) return "+3 · Urenkel";
  return `+${level} · Nachkommen`;
}

export function computeCenterTransform(focusCenter, viewportWidth, viewportHeight, rightPanelWidth = 0, zoom = 0.96) {
  const visibleW = Math.max(200, viewportWidth - Math.max(0, rightPanelWidth));
  return {
    zoom,
    tx: visibleW / 2 - focusCenter.x * zoom,
    ty: viewportHeight / 2 - focusCenter.y * zoom,
  };
}

export function computeFitTransform(bounds, viewportWidth, viewportHeight, rightPanelWidth = 0, padX = 56, padY = 56) {
  const visibleW = Math.max(200, viewportWidth - Math.max(0, rightPanelWidth));
  const availW = Math.max(160, visibleW - padX * 2);
  const availH = Math.max(160, viewportHeight - padY * 2);
  const scaleX = availW / Math.max(1, bounds.width);
  const scaleY = availH / Math.max(1, bounds.height);
  const zoom = Math.max(0.22, Math.min(1.08, Math.min(scaleX, scaleY)));
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  return {
    zoom,
    tx: visibleW / 2 - cx * zoom,
    ty: viewportHeight / 2 - cy * zoom,
  };
}


export function buildGoogleMapsUrl(place) {
  if (typeof place !== "string") return null;
  const trimmed = place.trim();
  if (!trimmed) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

export function splitDateAndPlace(raw) {
  if (typeof raw !== "string") return { datePart: "", placePart: "" };
  const s = raw.trim();
  if (!s) return { datePart: "", placePart: "" };
  const m = s.match(/^((?:ca\.\s*|um\s*|vor\s*|nach\s*)?(?:\d{1,2}\.\d{1,2}\.\d{4}|\d{4})(?:\s*\[[^\]]+\])?)\s*,\s*(.+)$/);
  if (m) {
    return { datePart: m[1].trim(), placePart: m[2].trim() };
  }
  if (/^(?:ca\.\s*|um\s*|vor\s*|nach\s*)?(?:\d{1,2}\.\d{1,2}\.\d{4}|\d{4})/.test(s)) {
    return { datePart: s, placePart: "" };
  }
  return { datePart: "", placePart: s };
}


export function filterPeopleByTree(people, treeId) {
  if (!Array.isArray(people)) return [];
  if (!treeId || treeId === "all") return people;
  return people.filter((p) => p.tree === treeId);
}

export function pickDefaultFocusId(people) {
  if (!Array.isArray(people) || people.length === 0) return null;
  for (const prefId of ["f-ego-001", "p-josef-leitner-1905"]) {
    const preferred = people.find((p) => p.id === prefId);
    if (preferred && (preferred.parents || []).length > 0 && (preferred.children || []).length > 0) {
      return preferred.id;
    }
  }
  const withBoth = people
    .filter((p) => (p.parents || []).length > 0 && (p.children || []).length > 0)
    .sort((a, b) => {
      const scoreA = (a.parents?.length || 0) + (a.children?.length || 0) + (a.sources?.length || 0);
      const scoreB = (b.parents?.length || 0) + (b.children?.length || 0) + (b.sources?.length || 0);
      return scoreB - scoreA;
    });
  if (withBoth.length > 0) return withBoth[0].id;
  return people[0].id;
}

export function collectPersonPlaces(person) {
  if (!person) return [];
  const seen = new Set();
  const out = [];
  const push = (place, label) => {
    if (typeof place !== "string") return;
    const trimmed = place.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    const url = buildGoogleMapsUrl(trimmed);
    if (!url) return;
    seen.add(key);
    out.push({ place: trimmed, label, url });
  };
  if (person.birthPlace) push(person.birthPlace, "Geburtsort");
  if (person.deathPlace) push(person.deathPlace, "Sterbeort");
  for (const pl of person.places || []) push(pl, "Ort / Adresse");
  for (const pt of person.partners || []) {
    if (pt && typeof pt === "object" && pt.marriagePlace) {
      push(pt.marriagePlace, "Heiratsort");
    }
  }
  return out;
}
