import { defineConfig, fontProviders } from 'astro/config'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  site: 'https://saisuseelmohan-web.github.io',
  trailingSlash: 'ignore',
  integrations: [react(), sitemap()],
  build: { inlineStylesheets: 'always' },
  // One family in two weights: Anek Latin by Ek Type, Mumbai. A wider cut for headings, a normal one for text.
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Anek Heading',
      cssVariable: '--font-heading',
      fallbacks: ['Arial', 'sans-serif'],
      options: { variants: [{ src: ['./src/assets/fonts/anek-heading.woff2'], weight: 600, style: 'normal' }] },
    },
    {
      provider: fontProviders.local(),
      name: 'Anek Text',
      cssVariable: '--font-text',
      fallbacks: ['Arial', 'sans-serif'],
      options: { variants: [{ src: ['./src/assets/fonts/anek-text.woff2'], weight: '400 600', style: 'normal' }] },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
    // Older iPhones, iPads and Macs cannot move past Safari 15, so the code is written for it.
    build: { target: ['safari15', 'ios15', 'chrome99', 'firefox100'], cssTarget: ['safari15', 'ios15', 'chrome99', 'firefox100'], chunkSizeWarningLimit: 1200 },
  },
})
