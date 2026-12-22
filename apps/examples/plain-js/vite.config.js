import { defineConfig } from 'vite';

export default defineConfig({
    // three.js is one big chunk, loaded only when 3D opens.
    build: { chunkSizeWarningLimit: 1000 },
});
