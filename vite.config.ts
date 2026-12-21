import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const WASM_PACKAGES = ['@jsquash/avif', '@jsquash/jpeg', '@jsquash/jxl', '@jsquash/oxipng', '@jsquash/png', '@jsquash/webp', 'libheif-js'];

export default defineConfig({
  plugins: [react()],
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 1500 },
  worker: { format: 'es' },
  // WASM codec packages load their .wasm with `new URL(..., import.meta.url)`; they must not be pre-bundled.
  optimizeDeps: { exclude: WASM_PACKAGES },
});
