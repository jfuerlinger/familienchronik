import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { resolveBase } from '../src/base-config.mjs';

test('resolveBase defaults to /familienchronik/ for GitHub Pages', () => {
  assert.equal(resolveBase({}), '/familienchronik/');
  assert.equal(resolveBase({ VITE_BASE: '' }), '/familienchronik/');
  assert.equal(resolveBase({ VITE_BASE: '   ' }), '/familienchronik/');
});

test('resolveBase supports root domain base / for Proxmox/Docker hosting', () => {
  assert.equal(resolveBase({ VITE_BASE: '/' }), '/');
});

test('resolveBase normalizes leading and trailing slashes for custom subpaths', () => {
  assert.equal(resolveBase({ VITE_BASE: 'chronik' }), '/chronik/');
  assert.equal(resolveBase({ VITE_BASE: '/chronik' }), '/chronik/');
  assert.equal(resolveBase({ VITE_BASE: '/chronik/' }), '/chronik/');
});

test('Dockerfile and nginx.conf configure multi-stage root build and /health endpoint', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  const nginxConf = fs.readFileSync(path.join(root, 'nginx.conf'), 'utf8');

  assert.match(dockerfile, /VITE_BASE=\//);
  assert.match(dockerfile, /FROM nginx:alpine/i);
  assert.match(dockerfile, /HEALTHCHECK/);
  assert.match(nginxConf, /location\s*=\s*\/health/);
  assert.match(nginxConf, /return 200/);
});
