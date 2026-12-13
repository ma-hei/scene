import { defineConfig } from 'vite'

// A fixed port: 5174 (Vite would otherwise take the first free one from 5173).
export default defineConfig({
  server: { port: 5174, strictPort: true },
})
