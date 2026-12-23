import { defineConfig, fontProviders } from 'astro/config'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  site: 'https://saisuseelmohan-web.github.io',
  trailingSlash: 'ignore',
  integrations: [react(), sitemap()],
  build: { inlineStylesheets: 'always' },
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Anek Spark',
      cssVariable: '--font-anek',
      fallbacks: ['Arial Black', 'sans-serif'],
      options: {
        variants: [{ src: ['./src/assets/fonts/anek-spark-wdth.woff2'], weight: 800, style: 'normal', stretch: '100% 125%' }],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Atkinson Spark',
      cssVariable: '--font-atkinson',
      fallbacks: ['Verdana', 'sans-serif'],
      options: {
        variants: [{ src: ['./src/assets/fonts/atkinson-spark.woff2'], weight: '400 700', style: 'normal' }],
      },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
    build: { chunkSizeWarningLimit: 1200 },
  },
})
