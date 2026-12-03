import { createVuetify } from 'vuetify'

export default defineNuxtPlugin((app) => {
  app.vueApp.use(createVuetify({
    theme: {
      defaultTheme: 'bbm',
      themes: { bbm: { dark: false, colors: { primary: '#306BD9', secondary: '#222222', surface: '#FFFFFF', background: '#F5F6F8', error: '#D93025', 'on-surface': '#222222' } } },
    },
    defaults: { VBtn: { rounded: 'lg', class: 'text-none' }, VChip: { rounded: 'pill' } },
  }))
})
