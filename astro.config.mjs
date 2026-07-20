import { defineConfig } from 'astro/config';
import icon from "astro-icon";
import sitemap from "@astrojs/sitemap";

// https://astro.build/config
export default defineConfig({
  site: 'https://eramweb.dev',
  i18n: {
    defaultLocale: "en",
    locales: ["en", "es"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  redirects: {
    "/techs": "/#stack",
    "/experience": "/#experience",
    "/education": "/#education",
    "/projects": "/#projects",
  },
  integrations: [
    sitemap({
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en-US', es: 'es-CR' },
      },
    }),
    icon({
      iconDir: "src/assets/icons",
      include: {
        logos: ["*"],
      },
      svgoOptions: {
        plugins: [
          {
            name: "preset-default",
            params: {
              overrides: {
                cleanupIds: false,
                inlineStyles: {
                  onlyMatchedOnce: false,
                },
              },
            },
          },
        ],
      },
    })
  ],
  server: {
    port: 3000,
    open: true
  }
});