import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Budujemy jeden samodzielny plik HTML (dane z indeksami wbudowane), żeby aplikację
// można było otworzyć bez serwera albo opublikować jako stronę.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 5000 },
});
