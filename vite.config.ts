import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'https://api.serverrafli.my.id',
        changeOrigin: true,
        secure: true,
      },
      '/storage': {
        target: 'https://api.serverrafli.my.id',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})
