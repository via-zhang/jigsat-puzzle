import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Everything the page may load. GitHub Pages cannot send custom headers, so the
 * policy ships as a <meta> tag. It is added to builds only: the dev server relies
 * on inline scripts for hot reloading.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' blob: data: https://planetarycomputer.microsoft.com https://services.arcgisonline.com",
  "connect-src 'self' https://planetarycomputer.microsoft.com",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const contentSecurityPolicy = (): Plugin => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
      injectTo: 'head-prepend',
    },
  ],
});

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/jigsat-puzzle/' : '/',
  server: {
    port: 3000,
    // Local machine only. Use `npm run dev -- --host` to test from a phone on a trusted network.
    host: 'localhost',
  },
  build: {
    // Keep fonts and images as files, so the policy needs no data: exception for fonts.
    assetsInlineLimit: 0,
  },
  plugins: [react(), contentSecurityPolicy()],
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
}));
