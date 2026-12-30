import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import remoteControl from './rc-server/vitePlugin.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), remoteControl()],
})
