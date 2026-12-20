import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [react()],
    // The furniture's 3D models sit in @areaform/objects' own folder, found from its code's address:
    // Vite's pre-bundling would move the code away from them.
    optimizeDeps: { exclude: ['@areaform/objects'] },
    // three.js is one big chunk, loaded only when 3D opens.
    build: { chunkSizeWarningLimit: 1000 },
});
