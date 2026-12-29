import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Configure the Vite development and production pipeline for the web client.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Forward API calls to the local Express server during development
      '/api': 'http://localhost:3000',
      '/health': 'http://localhost:3000',
      '/ready': 'http://localhost:3000',
    },
  },
});
