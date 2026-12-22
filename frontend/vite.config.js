import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
var srcDir = decodeURIComponent(new URL('./src', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@': srcDir,
        },
    },
    server: {
        port: 5173,
        proxy: {
            '/api': {
                target: 'http://localhost:8000',
                changeOrigin: true,
            },
        },
    },
});
