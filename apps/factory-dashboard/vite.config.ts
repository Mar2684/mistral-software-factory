import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  clearScreen: false,
  server: {
    port: 1422,
    strictPort: true,
    watch: {
      // sinon vite tente de watcher src-tauri/target (build scripts) -> EBUSY sous Windows
      ignored: ['**/src-tauri/target/**', '**/core/target/**', '**/node_modules/**', '**/dist/**', '**/.git/**'],
    },
  },
  envPrefix: ['VITE_', 'TAURI_'],
  build: { target: 'es2022', minify: true, sourcemap: false, outDir: 'dist', emptyOutDir: true },
})
