export const languages = { en: 'English', es: 'Español' } as const;
export type Lang = keyof typeof languages;
export const defaultLang: Lang = 'en';

export const ui = {
  en: {
    'meta.description':
      'Esteban Ramírez — Senior Full-Stack Developer with 12+ years of experience building web products with React, TypeScript, Go, and more.',
    'skip': 'Skip to main content',
    'nav.stack': 'Stack',
    'nav.experience': 'Experience',
    'nav.recommendations': 'Recommendations',
    'nav.projects': 'Projects',
    'nav.education': 'Education',
    'nav.contact': 'Contact',
    'nav.home': 'Home',
    'nav.open': 'Open menu',
    'theme.toLight': 'Switch to light theme',
    'theme.toDark': 'Switch to dark theme',
    'lang.switch': 'Leer en español',
    'lang.label': 'ES',
    'hero.role': 'Senior Full-Stack Developer',
    'hero.line':
      'Twelve years building for the web. React, TypeScript, and Go by day, mentoring and teaching always.',
    'hero.location': 'Costa Rica',
    'hero.scroll': 'Scroll to explore',
    'intro.heading': 'Hola, I’m Esteban.',
    'intro.p1':
      'For twelve years I’ve built software for companies like Hewlett-Packard, TradeStation, and SweetRush, from WordPress sites for global brands to Go microservices moving financial data.',
    'intro.p2':
      'For four of those years I was also a university professor. Teaching Programming I to someone who has never written a line of code teaches you something no framework can: how to make the complex feel simple. I bring that to every team as a mentor, a tech lead, and the person who writes the docs nobody asked for but everyone uses.',
    'stack.title': 'What I work with',
    'stack.hint': 'Bigger name, deeper mastery. Select any technology for the story behind it.',
    'stack.dialogLabel': 'Technology details',
    'stack.visit': 'Documentation',
    'stack.close': 'Close',
    'prof.expert': 'Expert',
    'prof.advanced': 'Advanced',
    'prof.intermediate': 'Intermediate',
    'prof.familiar': 'Familiar',
    'exp.title': 'Where I’ve been',
    'exp.present': 'Present',
    'recs.title': 'In their words',
    'recs.viewAll': 'Read them on LinkedIn',
    'projects.title': 'Selected work',
    'projects.live': 'Live',
    'projects.inProgress': 'In progress',
    'projects.visit': 'Visit site',
    'projects.source': 'Source',
    'edu.title': 'Education',
    'contact.title': 'Say hello',
    'contact.copy':
      'Whether you’re hiring, building something, or just want to talk shop, my inbox is open.',
    'contact.cta': 'Write me',
    'footer.note': 'Powered by Astro & GSAP',
    'footer.rights': 'Esteban Ramírez',
  },
  es: {
    'meta.description':
      'Esteban Ramírez — Desarrollador Full-Stack Senior con más de 12 años de experiencia construyendo productos web con React, TypeScript, Go y más.',
    'skip': 'Saltar al contenido principal',
    'nav.stack': 'Stack',
    'nav.experience': 'Experiencia',
    'nav.recommendations': 'Recomendaciones',
    'nav.projects': 'Proyectos',
    'nav.education': 'Formación',
    'nav.contact': 'Contacto',
    'nav.home': 'Inicio',
    'nav.open': 'Abrir menú',
    'theme.toLight': 'Cambiar a tema claro',
    'theme.toDark': 'Cambiar a tema oscuro',
    'lang.switch': 'Read in English',
    'lang.label': 'EN',
    'hero.role': 'Desarrollador Full-Stack Senior',
    'hero.line':
      'Doce años construyendo para la web. React, TypeScript y Go de día, mentoría y enseñanza siempre.',
    'hero.location': 'Costa Rica',
    'hero.scroll': 'Bajá para explorar',
    'intro.heading': 'Hola, soy Esteban.',
    'intro.p1':
      'Llevo doce años construyendo software para empresas como Hewlett-Packard, TradeStation y SweetRush, desde sitios WordPress para marcas globales hasta microservicios en Go que mueven datos financieros.',
    'intro.p2':
      'Cuatro de esos años fui además profesor universitario. Enseñar Programación I a alguien que nunca ha escrito una línea de código te enseña algo que ningún framework puede: hacer que lo complejo se sienta simple. Eso llevo a cada equipo como mentor, tech lead y la persona que escribe la documentación que nadie pidió pero todos usan.',
    'stack.title': 'Con qué trabajo',
    'stack.hint': 'Cuanto más grande el nombre, más profundo el dominio. Elegí cualquier tecnología para conocer su historia.',
    'stack.dialogLabel': 'Detalle de la tecnología',
    'stack.visit': 'Documentación',
    'stack.close': 'Cerrar',
    'prof.expert': 'Experto',
    'prof.advanced': 'Avanzado',
    'prof.intermediate': 'Intermedio',
    'prof.familiar': 'Familiar',
    'exp.title': 'Dónde he estado',
    'exp.present': 'Actualidad',
    'recs.title': 'En sus palabras',
    'recs.viewAll': 'Leelas en LinkedIn',
    'projects.title': 'Trabajo seleccionado',
    'projects.live': 'En producción',
    'projects.inProgress': 'En curso',
    'projects.visit': 'Ver sitio',
    'projects.source': 'Código',
    'edu.title': 'Formación',
    'contact.title': 'Hablemos',
    'contact.copy':
      'Si estás contratando, construyendo algo, o solo querés hablar de código, mi correo está abierto.',
    'contact.cta': 'Escribime',
    'footer.note': 'Impulsado por Astro y GSAP',
    'footer.rights': 'Esteban Ramírez',
  },
} as const;

export type UIKey = keyof (typeof ui)['en'];

export function getLangFromUrl(url: URL): Lang {
  const [, first] = url.pathname.split('/');
  if (first in languages) return first as Lang;
  return defaultLang;
}

export function useTranslations(lang: Lang) {
  return function t(key: UIKey): string {
    return ui[lang][key] ?? ui[defaultLang][key];
  };
}

/** Path helper: prefixes non-default locales. localePath('en','#stack') → '/#stack'; ('es','#stack') → '/es/#stack' */
export function localePath(lang: Lang, hash = ''): string {
  const base = lang === defaultLang ? '/' : `/${lang}/`;
  return `${base}${hash}`;
}

/** Pick a translated field from a content JSON item: pick(item, 'description', 'es') → item.description_es ?? item.description */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function pick(item: Record<string, any>, field: string, lang: Lang): any {
  if (lang !== defaultLang) {
    const localized = item[`${field}_${lang}`];
    if (localized !== undefined) return localized;
  }
  return item[field];
}
