import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Configuración simplificada: se quitaron los plugins internos de Figma Make, que solo
// sirven para la vista previa dentro de Figma.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 8100 },
})
