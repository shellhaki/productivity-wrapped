import type { NextConfig } from 'next';

// Cache Components (partial prerendering) is off on purpose: the app caches nothing at the page
// level, and on Cloudflare Workers (OpenNext) resuming a partially prerendered route breaks
// hydration ("Expected the resume to render <io>..."). Every page reads its data on the client.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;

// Gives `next dev` access to Cloudflare bindings (wrangler.jsonc). No effect on builds.
if (process.env.NODE_ENV === 'development' && process.env.CF_DEV === '1') {
  import('@opennextjs/cloudflare').then((m) => m.initOpenNextCloudflareForDev());
}
