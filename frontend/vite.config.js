import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // MapLibre v6 carga su worker con new URL('./maplibre-gl-worker.mjs', import.meta.url);
  // el pre-empaquetado de Vite rompe esa ruta, así que se excluye.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  // Sin proxy — todos los datos se sirven como estáticos desde /data/ y /tiles/
})
