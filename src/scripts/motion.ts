/**
 * Motion spine: Lenis smooth scroll + GSAP ScrollTrigger choreography.
 * Content is never hidden by default — every reveal is a `from`/`fromTo`
 * created only when motion is allowed, so reduced-motion and no-JS users
 * get the complete page instantly.
 */

export async function initMotion(): Promise<void> {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const [{ gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
    import('gsap'),
    import('gsap/ScrollTrigger'),
    import('lenis'),
  ]);

  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: 'power3.out', duration: 0.8 });

  // ── Smooth scroll ────────────────────────────────────
  const lenis = new Lenis({ lerp: 0.12 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Anchor navigation through Lenis (header offset included)
  document.addEventListener('click', (e) => {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href*="#"]');
    if (!link) return;
    const url = new URL(link.href, location.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    const target = document.querySelector<HTMLElement>(url.hash);
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(target, { offset: -56 });
    history.pushState(null, '', url.hash);
  });

  // Deep links (e.g. old /techs route redirects to /#stack)
  if (location.hash) {
    const target = document.querySelector<HTMLElement>(location.hash);
    if (target) lenis.scrollTo(target, { offset: -56, immediate: true });
  }

  // Trigger positions are computed before web fonts settle the layout;
  // recompute once they load so late-page triggers stay reachable.
  document.fonts.ready.then(() => ScrollTrigger.refresh());

  // ── Hero entrance (the one rehearsed moment) ────────
  document.fonts.ready.then(() => {
    gsap.fromTo(
      '[data-hero-line]',
      { yPercent: 112 },
      { yPercent: 0, duration: 1.15, ease: 'power4.out', stagger: 0.12 }
    );
    gsap.from('[data-hero-meta]', { autoAlpha: 0, y: 16, duration: 0.9, stagger: 0.18, delay: 0.5 });
    gsap.from('[data-hero-scroll]', { autoAlpha: 0, duration: 1, delay: 1.3 });
  });

  // ── Section titles ──────────────────────────────────
  document.querySelectorAll('[data-section-title]').forEach((title) => {
    gsap.from(title, {
      autoAlpha: 0,
      y: 28,
      scrollTrigger: { trigger: title, start: 'clamp(top 88%)', once: true },
    });
  });

  // ── Intro prose ─────────────────────────────────────
  const introBody = document.querySelector('[data-intro-body]');
  if (introBody) {
    gsap.from(introBody.children, {
      autoAlpha: 0,
      y: 24,
      stagger: 0.15,
      scrollTrigger: { trigger: introBody, start: 'clamp(top 85%)', once: true },
    });
  }

  // ── Stack: each domain's cascade rises into place ───
  document.querySelectorAll('[data-stack-group]').forEach((group) => {
    const items = group.querySelectorAll('[data-stack-item]');
    gsap.from(items, {
      autoAlpha: 0,
      y: 22,
      duration: 0.7,
      stagger: { amount: Math.min(0.5, items.length * 0.03) },
      scrollTrigger: { trigger: group, start: 'clamp(top 85%)', once: true },
    });
  });

  // ── Experience: the gold vine grows with scroll ─────
  const timeline = document.querySelector('[data-timeline]');
  if (timeline) {
    gsap.to('[data-timeline-progress]', {
      scaleY: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: timeline,
        start: 'top 70%',
        end: 'bottom 55%',
        scrub: 0.6,
      },
    });

    document.querySelectorAll('[data-timeline-entry]').forEach((entry) => {
      ScrollTrigger.create({
        trigger: entry,
        start: 'clamp(top 72%)',
        onEnter: () => entry.classList.add('is-lit'),
        onLeaveBack: () => entry.classList.remove('is-lit'),
      });
      gsap.from(entry, {
        autoAlpha: 0,
        x: -24,
        duration: 0.9,
        scrollTrigger: { trigger: entry, start: 'clamp(top 82%)', once: true },
      });
    });
  }

  // ── Recommendation cards ────────────────────────────
  const recCards = document.querySelectorAll('[data-rec]');
  if (recCards.length) {
    gsap.from(recCards, {
      autoAlpha: 0,
      y: 28,
      stagger: 0.15,
      scrollTrigger: { trigger: recCards[0], start: 'clamp(top 84%)', once: true },
    });
  }

  // ── Projects & education rows ───────────────────────
  document.querySelectorAll('[data-project]').forEach((project) => {
    gsap.from(project, {
      autoAlpha: 0,
      y: 32,
      scrollTrigger: { trigger: project, start: 'clamp(top 84%)', once: true },
    });
  });

  const eduRows = document.querySelectorAll('[data-edu-row]');
  if (eduRows.length) {
    gsap.from(eduRows, {
      autoAlpha: 0,
      y: 20,
      stagger: 0.12,
      scrollTrigger: { trigger: eduRows[0], start: 'clamp(top 86%)', once: true },
    });
  }

  // ── Contact: the gold band unfolds ──────────────────
  // The h2 already has its own [data-section-title] reveal; targeting it here
  // too would stack two from() tweens on one element and freeze it hidden.
  const contact = document.querySelector('[data-contact]');
  if (contact) {
    gsap.from(contact.querySelectorAll('.contact-copy, .contact-actions'), {
      autoAlpha: 0,
      y: 26,
      stagger: 0.12,
      scrollTrigger: { trigger: contact, start: 'clamp(top 78%)', once: true },
    });
  }
}
