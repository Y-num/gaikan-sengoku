import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base を相対にしておくと、dist をどのパスに置いても動く
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
