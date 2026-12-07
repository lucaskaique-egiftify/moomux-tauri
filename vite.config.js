// Builds the whole app into dist/. tools/build-about.mjs and tools/build-mermaid.mjs add their pages after.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const root = fileURLToPath(new URL("ui", import.meta.url));

export default defineConfig({
  root,
  base: "./",
  define: { "import.meta.dev": "false" },
  // A linked local package must not bring its own copies.
  resolve: { dedupe: ["vue", "reka-ui"] },
  plugins: [vue(), {
    // The UI tests open dist/index.html from a file: URL, where Chrome refuses module scripts.
    // Emit one classic script instead; `defer` keeps the run-after-parse order of a trailing script.
    name: "classic-script",
    enforce: "post",
    transformIndexHtml: html => html.replace(' type="module" crossorigin', " defer").replace(' crossorigin href', " href"),
  }],
  build: {
    outDir: fileURLToPath(new URL("dist", import.meta.url)),
    emptyOutDir: true,
    modulePreload: false,
    minify: false,
    // Inline SVG marks like esbuild's dataurl loader did; fonts stay files.
    assetsInlineLimit: file => file.endsWith(".svg"),
    cssCodeSplit: false,
    license: { fileName: "LICENSE.md" },
    rollupOptions: {
      output: { format: "iife", inlineDynamicImports: true, entryFileNames: "app.js", assetFileNames: file => file.names[0].endsWith(".css") ? "app.css" : "[name]-[hash][extname]" },
    },
  },
});
