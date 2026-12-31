import { defineConfig, loadEnv } from 'vite';
import { cwd, env } from 'node:process';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ command, mode }) => {
  const settings = loadEnv(mode, cwd());
  // A preview must never submit the new payment contract to the old public API.
  const preview = env.VERCEL_ENV === 'preview';
  const url = (preview ? settings.VITE_PREVIEW_API_URL : settings.VITE_API_URL)
    ?.trim()
    .replace(/\/$/, '');
  if (url && !/^https?:\/\/[^/]+\/api$/.test(url))
    throw new Error('Use an API origin followed by /api');
  if (!url && env.VERCEL_ENV === 'production') throw new Error('Set VITE_API_URL before deploying');
  const tourOnly = command === 'build' && !url;
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'import.meta.env.VITE_TOUR_ONLY': JSON.stringify(tourOnly),
      'import.meta.env.VITE_API_URL': JSON.stringify(url || 'http://localhost:5000/api'),
    },
  };
});
