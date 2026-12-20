export const CARD_W: number;
export const CARD_H: number;
export const PARTNER_GAP: number;
export const H_GAP: number;
export const V_GAP: number;
export const ROW_PITCH: number;

export type TreeMode = "hourglass" | "ancestors" | "descendants";

export interface TreePersonLike {
  id: string;
  name: string;
  tree?: string;
  birthPlace?: string | null;
  deathPlace?: string | null;
  places?: string[];
  parents?: string[];
  partners?: Array<string | { id?: string | null; name?: string | null; marriageDate?: string | null; marriagePlace?: string | null }>;
  children?: string[];
  siblings?: string[];
  sources?: string[];
}

export interface TreeLayoutNode {
  key: string;
  personId: string;
  x: number;
  y: number;
  level: number;
  role: string;
  isFocus: boolean;
  moreAncestors: number;
  moreDescendants: number;
}

export interface TreeLayoutEdge {
  id: string;
  kind: "partner" | "parent-child";
  fromKey: string;
  toKey: string;
  path: string;
  midX?: number;
  midY?: number;
}

export interface TreeLevelInfo {
  level: number;
  y: number;
  label: string;
}

export interface TreeBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
}

export interface TreeLayoutResult {
  nodes: TreeLayoutNode[];
  edges: TreeLayoutEdge[];
  levels: TreeLevelInfo[];
  bounds: TreeBounds;
  focusCenter: { x: number; y: number };
}

export interface TreeLayoutOptions {
  focusId: string;
  mode?: TreeMode;
  ancDepth?: number;
  descDepth?: number;
  showSiblings?: boolean;
}

export interface ViewportTransform {
  zoom: number;
  tx: number;
  ty: number;
}

export interface PlaceLink {
  place: string;
  label: string;
  url: string;
}

export function computeTreeLayout<T extends TreePersonLike>(
  byId: Map<string, T>,
  opts: TreeLayoutOptions
): TreeLayoutResult;

export function formatLevelLabel(level: number): string;

export function computeCenterTransform(
  focusCenter: { x: number; y: number },
  viewportWidth: number,
  viewportHeight: number,
  rightPanelWidth?: number,
  zoom?: number
): ViewportTransform;

export function computeFitTransform(
  bounds: TreeBounds,
  viewportWidth: number,
  viewportHeight: number,
  rightPanelWidth?: number,
  padX?: number,
  padY?: number
): ViewportTransform;

export function buildGoogleMapsUrl(place: string | null | undefined): string | null;
export function splitDateAndPlace(raw: string | null | undefined): { datePart: string; placePart: string };
export function filterPeopleByTree<T extends TreePersonLike>(people: T[], treeId: string): T[];
export function pickDefaultFocusId<T extends TreePersonLike>(people: T[]): string | null;
export function collectPersonPlaces(person: TreePersonLike | null | undefined): PlaceLink[];
