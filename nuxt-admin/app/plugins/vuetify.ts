import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'

export default defineNuxtPlugin((app) => {
  const vuetify = createVuetify({
    components,
    directives,
    icons: { defaultSet: 'mdi', aliases, sets: { mdi } },
    theme: {
      defaultTheme: 'bbm',
      themes: {
        bbm: {
          dark: false,
          colors: {
            primary: '#306BD9',
            secondary: '#222222',
            background: '#F4F5F7',
            surface: '#FFFFFF',
            error: '#D93025',
            success: '#1E6B35',
            warning: '#8A5300',
          },
        },
      },
    },
    defaults: {
      VBtn: { rounded: 'lg', class: 'text-none', style: 'letter-spacing:0' },
      VChip: { rounded: 'pill' },
      VTextField: { variant: 'outlined', density: 'comfortable', hideDetails: 'auto' },
      VSelect: { variant: 'outlined', density: 'comfortable', hideDetails: 'auto' },
    },
  })
  app.vueApp.use(vuetify)
})
