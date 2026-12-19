import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  root: 'playground',
  server: { port: 5400, host: '127.0.0.1' },
})
