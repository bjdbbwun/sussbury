import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    // IMPORTANT: do NOT inject server secrets into the client bundle.
    // Only VITE_ prefixed environment variables are exposed to the client via import.meta.env.
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // The libraries the app opens with are split by package, so a deploy
          // only invalidates the chunk that changed and the entry stays small.
          // Anything a screen reaches for later (jsQR, the OCR path, the owner
          // dashboard) is imported lazily and lands in its own chunk already.
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return;
            // Anything reached through a dynamic import keeps its own chunk and
            // must not be pulled in here: jsQR is fetched only when a person
            // checks a picture, and the OCR path never runs in the browser.
            if (id.includes('jsqr') || id.includes('tesseract')) return;
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'vendor-react';
            if (id.includes('react-router')) return 'vendor-router';
            if (id.includes('@supabase')) return 'vendor-supabase';
            if (id.includes('motion')) return 'vendor-motion';
            if (id.includes('lucide-react')) return 'vendor-icons';
            return;
          },
        },
      },
    },
  };
});
