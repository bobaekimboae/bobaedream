import vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'

// 보배드림 임시 관리자(커뮤니티 인기글 지정). 관리자 스택: Nuxt 4.5.2 · Vue 3.5 · Vuetify 3.10.8 · Pinia · SCSS
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  ssr: false,
  router: { options: { hashMode: true } },
  modules: ['@pinia/nuxt'],
  css: ['@mdi/font/css/materialdesignicons.css', 'vuetify/styles', '~/assets/admin.scss'],
  build: { transpile: ['vuetify'] },
  app: {
    baseURL: process.env.NUXT_APP_BASE_URL || '/',
    buildAssetsDir: 'nx/',
    head: {
      title: '보배드림 커뮤니티 운영 관리 (시안)',
      htmlAttrs: { lang: 'ko' },
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }, { name: 'robots', content: 'noindex' }],
      link: [{ rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css' }],
    },
  },
  vite: {
    plugins: [vuetify({ autoImport: true })],
    vue: { template: { transformAssetUrls } },
  },
})
