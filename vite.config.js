import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig({
  plugins: [basicSsl()],
  server: { host: true },
  preview: { host: true },
  build: {
    rolldownOptions: {
      input: { main: 'index.html', legal: 'legal.html' },
    },
  },
});
