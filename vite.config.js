import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' => chạy được ở mọi đường dẫn (GitHub Pages /study-toeic/, hoặc host khác)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          antd: ['antd', '@ant-design/icons', 'dayjs'],
        },
      },
    },
  },
})
