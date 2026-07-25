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

    /*
      WICHTIG: cssCodeSplit muss false sein.
      Mit dem Default (true) und output.format 'iife' kann Vite kein
      CSS-Import-Statement erzeugen und schiebt das komplette kompilierte
      CSS stattdessen als document.createElement('style') in die theme.js.
      Ergebnis: assets/theme.css bleibt unverändert (veralteter Stand), das
      CSS wird doppelt geladen und die JS-injizierte Version gewinnt in der
      Kaskade. false erzwingt genau eine extrahierte CSS-Datei → theme.css.

      Kontrolle nach dem Build:
        assets/theme.css  beginnt mit "/*! tailwindcss v4..."
        assets/theme.js   enthält KEIN createElement("style")
    */
    cssCodeSplit: false,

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
