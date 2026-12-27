import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Port 3000 matches Supabase Auth's default Site URL, so email links land back here.
export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true },
})
