// Builds the Vue screens and the shared glass-controls into ui/vendor/row-menu/.
// The esbuild step in `npm run build` then folds them into dist/app.js.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const root = fileURLToPath(new URL(".", import.meta.url));
const screens = resolve(root, "ui/screens");
const controls = createRequire(import.meta.url).resolve("glass-controls");

export default defineConfig({
  root,
  define: { "import.meta.dev": "false" },
  // A linked local package must not bring its own copies.
  resolve: { dedupe: ["vue", "reka-ui"] },
  plugins: [vue(), {
    name: "emit-tokens-css",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "tokens.css", source: readFileSync(resolve(controls, "../tokens.css")) });
    },
  }],
  build: {
    outDir: resolve(root, "ui/vendor/row-menu"),
    emptyOutDir: true,
    modulePreload: false,
    minify: "esbuild",
    license: { fileName: "LICENSE.md" },
    rollupOptions: {
      input: {
        menu: controls,
        "snippet-editor": resolve(screens, "snippet-editor-entry.js"),
        "recent-messages": resolve(screens, "recent-messages-entry.js"),
        computers: resolve(screens, "computers-entry.js"),
      },
      preserveEntrySignatures: "strict",
      output: { entryFileNames: "[name].js", chunkFileNames: "chunks/[name]-[hash].js" },
    },
  },
});
