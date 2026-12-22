import { access } from 'node:fs/promises';
import path from 'node:path';
import terser from '@rollup/plugin-terser';
import html from './scripts/rollup-plugin-html.mjs';

const configFallback = () => ({
  name: 'config-fallback',
  async resolveId(source, importer) {
    if (!importer) return null;
    if (source !== './config.js' && source !== '../config.js') return null;
    const resolved = path.resolve(path.dirname(importer), source);
    if (!resolved.endsWith(path.join('src', 'js', 'config.js'))) return null;
    try {
      await access(resolved);
      return resolved;
    } catch {
      return resolved.replace(/config\.js$/, 'config.example.js');
    }
  },
});

export default {
  input: 'src/js/main.js',
  output: {
    dir: 'dist',
    format: 'es',
    entryFileNames: '[name]-[hash].js',
    chunkFileNames: '[name]-[hash].js',
    assetFileNames: '[name]-[hash][extname]',
    sourcemap: false,
  },
  plugins: [
    configFallback(),
    terser({
      format: {
        comments: false,
      },
    }),
    html({
      template: 'src/index.html',
      css: 'src/styles/main.css',
      assets: [
        'src/icon.svg',
        'src/assets/themes/pokemon-light.webp',
        'src/assets/themes/pokemon-dark.webp',
        'src/assets/themes/mario-light.webp',
        'src/assets/themes/mario-dark.webp',
      ],
      manifest: 'src/manifest.webmanifest',
    }),
  ],
};
