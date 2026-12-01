const baseURL = process.env.NUXT_APP_BASE_URL || '/bobaedream/nuxt-community/'
const siteBase = baseURL.replace(/nuxt-community\/$/, '')

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  ssr: false,
  devtools: { enabled: false },
  css: [
    '~/assets/css/main.css',
    '~/../../public/community/hupu-board-navigation.css',
    '~/../../public/community/community-layout-align.css',
    '~/../../public/community/board-order-panel.css',
  ],
  app: {
    baseURL,
    head: {
      htmlAttrs: { lang: 'ko' },
      title: '보배드림 커뮤니티',
      link: [{ rel: 'icon', type: 'image/svg+xml', href: `${siteBase}assets/bbm/favicon.svg` }],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#ffffff' },
        { name: 'description', content: '보배드림 커뮤니티 모바일 게시판과 글쓰기' },
      ],
    },
  },
  runtimeConfig: {
    public: {
      communityApiBase: process.env.NUXT_PUBLIC_COMMUNITY_API_BASE || '',
      bbmApi: process.env.NUXT_PUBLIC_BBM_API || '',
    },
  },
  nitro: { preset: 'static' },
  typescript: { strict: true, typeCheck: true },
})
