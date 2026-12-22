import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [react()],
    // three.js is one big chunk, loaded only when 3D opens.
    build: { chunkSizeWarningLimit: 1000 },
});
