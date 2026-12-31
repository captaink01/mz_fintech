import { defineConfig, loadEnv } from 'vite';
import { cwd } from 'node:process';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ command, mode }) => {
  const { VITE_API_URL: url } = loadEnv(mode, cwd());
  if (command === 'build' && (!url || !/^https?:\/\/[^/]+\/api$/.test(url))) {
    throw new Error('Set VITE_API_URL to your API origin followed by /api before building');
  }
  return { plugins: [react(), tailwindcss()] };
});
