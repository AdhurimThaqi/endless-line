import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig({
  // Relative URLs, so the build works in any folder (GitLab Pages serves it under /<project>/).
  base: './',
  plugins: [basicSsl()],
  server: { host: true },
  preview: { host: true },
  build: {
    rolldownOptions: {
      input: { main: 'index.html', legal: 'legal.html' },
    },
  },
});
