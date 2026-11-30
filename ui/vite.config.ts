import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      adapter: adapter({
        // Removed public profile URLs (`/rph/<reg>`) and the sitemap that
        // published them must never reach a Function: Cloudflare answers an
        // excluded path with a static 404, so an old crawler walking 78k
        // profile URLs costs zero invocations instead of a day's quota.
        routes: {
          exclude: ['<all>', '/rph/*', '/sitemap.xml', '/sitemap/*']
        }
      }),
      // Native CSP: SvelteKit injects per-request nonces into the inline
      // scripts it renders AND sends the matching header itself. This is the
      // single source of CSP truth for HTML — do NOT also set
      // Content-Security-Policy in hooks.server.ts or _headers
      // (double policies brick hydration). Wildcard hosts keep this working
      // if Supabase/R2 URLs ever change.
      csp: {
        mode: 'auto',
        directives: {
          'default-src': ['self'],
          'script-src': ['self'],
          // Svelte transitions + inline style attributes need unsafe-inline;
          // SvelteKit appends nonces alongside it.
          'style-src': ['self', 'unsafe-inline'],
          // The R2 bucket is private; no public r2.dev image source is needed.
          'img-src': ['self', 'data:'],
          // wss: for Supabase realtime channel
          'connect-src': ['self', 'https://*.supabase.co', 'wss://*.supabase.co'],
          'font-src': ['self'],
          'object-src': ['none'],
          'base-uri': ['self'],
          'form-action': ['self'],
          'frame-ancestors': ['none']
        }
      }
    })
  ]
});
