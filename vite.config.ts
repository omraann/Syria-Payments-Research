import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The admin (with charts) is lazy-loaded, so the public survey bundle stays small.
export default defineConfig({
  plugins: [react()],
  build: { target: 'es2019', chunkSizeWarningLimit: 700 },
});
