import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// Every HTML page of the website is listed here so "npm run build" bundles all of them.
const page = (file) => fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  server: { port: 5173, open: true },
  build: {
    rollupOptions: {
      input: {
        home: page('./index.html'),
        library: page('./library.html'),
        studio: page('./studio.html'),
        gallery: page('./gallery.html'),
        addPages: page('./add-pages.html'),
      },
    },
  },
});
