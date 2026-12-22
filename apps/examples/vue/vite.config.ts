import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [vue()],
    // three.js is one big chunk, loaded only when 3D opens.
    build: { chunkSizeWarningLimit: 1000 },
});
