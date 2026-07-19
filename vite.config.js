import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

/*
  Vite baut src/theme.js (importiert src/main.css mit Tailwind v4)
  direkt nach assets/ — ohne Hash im Dateinamen, damit die Liquid-
  Referenzen ({{ 'theme.css' | asset_url }}) stabil bleiben.

  npm run dev   → Watch-Build (parallel zu `shopify theme dev` laufen lassen)
  npm run build → Produktions-Build (minifiziert)
*/
export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    outDir: 'assets',
    emptyOutDir: false, // assets/ enthält auch von Shopify verwaltete Dateien
    rollupOptions: {
      input: { theme: 'src/theme.js' },
      output: {
        format: 'iife',
        entryFileNames: 'theme.js',
        assetFileNames: (assetInfo) =>
          assetInfo.name && assetInfo.name.endsWith('.css') ? 'theme.css' : '[name][extname]',
      },
    },
  },
});
