import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig({
  // Relative URLs, so the build works in any folder (GitLab Pages serves it under /<project>/).
  base: './',
  plugins: [basicSsl()],
  server: { host: true },
  preview: {
    host: true,
    // HTTP/1.1 only: Node's HTTP/2 server crashes the preview (ERR_HTTP2_INVALID_STREAM) when a
    // browser test closes a page while a model is still downloading.
    https: { ALPNProtocols: ['http/1.1'] },
  },
  build: {
    rolldownOptions: {
      input: { main: 'index.html', legal: 'legal.html' },
    },
  },
});
