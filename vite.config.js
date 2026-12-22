import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative paths, so the app works at any address, including a GitHub Pages subfolder.
export default defineConfig({ base: './', plugins: [react()] })
