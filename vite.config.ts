import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const apiTarget = `http://localhost:${process.env.API_PORT ?? 8787}`;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // @solana/web3.js expects a global Buffer in the browser.
    alias: { buffer: 'buffer/' },
  },
  define: {
    global: 'globalThis',
  },
  optimizeDeps: {
    include: ['buffer'],
  },
  server: {
    port: 5173,
    proxy: { '/api': apiTarget },
  },
  // `npm run build && npm run preview` needs the API too, or Solana lookups and chat return 404.
  preview: {
    port: 4173,
    proxy: { '/api': apiTarget },
  },
});
