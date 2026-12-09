import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Puerto 5173: es uno de los orígenes que el backend acepta por CORS por defecto
// (impactsense.cors.origenes en backend-api/src/main/resources/application.yml).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
