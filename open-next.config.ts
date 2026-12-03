import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

// The app never revalidates cached pages: prerendered shells come from the build, and all user data
// is read at request time. A read-only cache from Workers static assets is enough (no R2 needed).
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
