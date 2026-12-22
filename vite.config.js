import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' => chạy được ở mọi đường dẫn (GitHub Pages /study-toeic/, hoặc host khác)
export default defineConfig({
  base: './',
  plugins: [react()],
})
