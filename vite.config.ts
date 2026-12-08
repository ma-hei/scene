import { defineConfig } from 'vite'

// Its own port, so it can run next to red-dot/ (5173).
export default defineConfig({
  server: { port: 5174, strictPort: true },
})
