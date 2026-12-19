import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { demoConfig } from '../../scripts/demo-vite.ts';

export default defineConfig(({ mode }) => ({
    ...demoConfig(mode, react(), 'PORT', 5173),
    // The playground is an app with React and the whole Editor, not a widget; what sites
    // download is measured by `pnpm size` (scripts/size/), so Vite's 500 KB warning is noise.
    build: { chunkSizeWarningLimit: 1024 },
}));
