import { defineConfig } from 'vite';

// Relative asset paths, so the built game works from any folder or a
// GitHub Pages sub-path, not just the site root.
export default defineConfig({
  base: './',
});
