import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// The page imports "@instinct/files", the runtime that only exists inside the
// Instinct Files host. For a standalone build it resolves to a small static
// stand-in, so the same source files work both places.
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@instinct/files': fileURLToPath(new URL('./instinct-files-shim.tsx', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
