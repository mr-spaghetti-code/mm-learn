import { defineConfig } from 'vite'

// Cache the WebGL runtime independently of changes to game rules and UI.
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
        },
      },
    },
  },
})
