import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev` uses the database started by ./start.sh. Another port: BBM_LOCAL=http://localhost:8081 npm run dev
const local = process.env.BBM_LOCAL || 'http://localhost:8080';
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/auth/v1': local, '/rest/v1': local, '/config.js': local } }
});
