# Esteban Ramírez — Personal Portfolio

Esteban Ramírez's personal portfolio and résumé. Built to demonstrate the technologies it claims — GSAP-orchestrated scroll narrative, bilingual EN/ES, and Awwwards-level craft with dev discipline.

## Stack

- **[Astro](https://astro.build)** — static site generator
- **[GSAP](https://gsap.com) + Lenis** — scroll choreography
- **TypeScript** — type-safe throughout
- **Vanilla CSS** — OKLCH color tokens, fluid type scale, no framework

## Design system

"Brasa" — a craftsman's workshop at night. Deep espresso backgrounds, ember amber accent, Bricolage Grotesque variable font.

| Command           | Action                                    |
| :---------------- | :---------------------------------------- |
| `npm install`     | Install dependencies                      |
| `npm run dev`     | Start dev server at `localhost:4321`      |
| `npm run build`   | Type-check + build to `./dist/`           |
| `npm run preview` | Preview production build locally          |

## Project structure

```text
src/
├── assets/          # Images and static assets
├── components/      # Astro components
├── data/            # Content data (experience, projects, stack)
├── i18n/            # EN/ES translations
├── layouts/         # Page layouts
├── pages/           # Routes
└── scripts/         # GSAP animations and scroll scenes
```

## Deployment

Hosted on Cloudflare Workers:

- `www.eramweb.dev` — static build (`wrangler.jsonc`). Build: `npm run build`; deploy: `npx wrangler deploy`
- `eramweb.dev` — redirects to `www` (`redirect/`). Deploy: `npx wrangler deploy -c redirect/wrangler.jsonc`
