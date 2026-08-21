import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  // GH Pages project sites are served under /<repo>/ (not the domain root); set by CI only.
  base: process.env.GITHUB_PAGES ? '/duel-for-cardia/' : '/',
});