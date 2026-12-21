/**
 * Resolves the Vite base path.
 * Defaults to '/familienchronik/' for GitHub Pages and supports
 * VITE_BASE='/' for root-domain Docker / Proxmox hosting.
 */
export function resolveBase(env = process.env) {
  const raw = (env?.VITE_BASE ?? '').trim();
  if (!raw) return '/familienchronik/';
  if (raw === '/') return '/';
  const withLeading = raw.startsWith('/') ? raw : '/' + raw;
  return withLeading.endsWith('/') ? withLeading : withLeading + '/';
}
