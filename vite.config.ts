import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The site's public address, with no trailing slash. Change it here once the
// domain is decided (or set SITE_URL when building). It feeds the canonical
// link, the social preview tags, the sitemap and robots.txt.
const SITE_URL = (process.env.SITE_URL ?? 'https://sanchai-kb.vercel.app').replace(/\/+$/, '')

/** Fills __SITE_URL__ in index.html and writes robots.txt + sitemap.xml at build time. */
function seo(): Plugin {
  return {
    name: 'sanchai-seo',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', SITE_URL),
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10)
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE_URL}/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>
  <url><loc>${SITE_URL}/Sanchai_KB_Resume.pdf</loc><lastmod>${today}</lastmod><priority>0.6</priority></url>
</urlset>
`,
      })
    },
  }
}

/** The site-wide headers from public/_headers, so `vite preview` behaves like the live host. */
function siteHeaders() {
  const block = readFileSync('public/_headers', 'utf8').split(/\r?\n\r?\n/).find((b) => /^\/\*\s*$/m.test(b)) ?? ''
  return Object.fromEntries(
    block
      .split(/\r?\n/)
      .filter((l) => /^\s+\S+:/.test(l))
      .map((l) => [l.trim().slice(0, l.trim().indexOf(':')), l.trim().slice(l.trim().indexOf(':') + 1).trim()]),
  )
}

export default defineConfig({
  preview: { headers: siteHeaders() },
  plugins: [react(), tailwindcss(), seo()],
  build: {
    rolldownOptions: {
      output: {
        // Libraries in their own files: they change far less often than the site,
        // so returning visitors keep them cached across updates.
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 3 },
            { name: 'r3f', test: /node_modules[\\/](@react-three|three-stdlib|meshoptimizer|maath|troika|zustand|its-fine|suspend-react)/, priority: 2 },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 4 },
          ],
        },
      },
    },
  },
})
