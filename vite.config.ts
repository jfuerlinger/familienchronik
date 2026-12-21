import { defineConfig } from 'vite';
import { resolveBase } from './src/base-config.mjs';

export default defineConfig({
  base: resolveBase(process.env),
});
