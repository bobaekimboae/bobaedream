// 보배드림 관리자(리뉴얼 관리자 스택: Nuxt 4.5 · Vue 3.5 · Vuetify 3.10 · Pinia · SCSS)
// GitHub Pages: /bobaedream/nuxt-admin/ 아래에 정적 파일로 배포한다.
const baseURL = process.env.NUXT_APP_BASE_URL || '/bobaedream/nuxt-admin/'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  ssr: false,
  devtools: { enabled: false },
  modules: ['@pinia/nuxt'],
  css: ['vuetify/styles', '~/assets/admin.scss'],
  build: { transpile: ['vuetify'] },
  app: {
    baseURL,
    head: {
      htmlAttrs: { lang: 'ko' },
      title: '보배드림 관리자',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'robots', content: 'noindex, nofollow' },
      ],
      link: [
        { rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css' },
      ],
    },
  },
  runtimeConfig: {
    public: {
      // 비어 있으면 브라우저 저장소(목업)로 동작, 값이 있으면 Laravel 관리자 API로 보낸다.
      adminApiBase: process.env.NUXT_PUBLIC_ADMIN_API_BASE || '',
    },
  },
  // GitHub Pages는 하위 폴더의 새로고침 주소를 못 받으므로 #/ 주소를 쓴다(nuxt-community와 같음).
  router: { options: { hashMode: true } },
  // 멀티 카테고리 목업은 서버 시더와 같은 초기값(../category-api/database/data/seed.json)을 읽는다
  vite: { server: { fs: { allow: ['..'] } } },
  nitro: { preset: 'static' },
  typescript: { strict: true },
})
