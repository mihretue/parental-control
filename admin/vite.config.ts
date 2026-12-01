import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development, /api goes to the local backend so no CORS setup is needed.
    proxy: { '/api': 'http://localhost:3000' },
  },
});
