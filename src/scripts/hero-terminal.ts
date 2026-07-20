/**
 * Hero terminal — the DOM half of the hero scene. A ghost shell panel that
 * types a session about the owner. Markup and responsive positioning live
 * in Hero.astro (CSS reflows instantly on resize); this module only drives
 * the typing state machine and tells listeners when a command lands so the
 * canvas scene can fire pulse volleys and advance the particle word.
 */

interface Entry {
  cmd: string;
  out: string[];
}

const SESSIONS: Record<'en' | 'es', Entry[]> = {
  en: [
    { cmd: 'whoami', out: ['eramdev · full-stack dev'] },
    { cmd: 'ls ~/stack', out: ['javascript/  typescript/  react/', 'go/  tailwind/  gsap/'] },
    { cmd: 'cat mission.txt', out: ['Building fast, accessible', 'experiences for the web.'] },
    { cmd: 'git status', out: ['On branch main, always shipping.'] },
  ],
  es: [
    { cmd: 'whoami', out: ['eramdev · dev full-stack'] },
    { cmd: 'ls ~/stack', out: ['javascript/  typescript/  react/', 'go/  tailwind/  gsap/'] },
    { cmd: 'cat mision.txt', out: ['Construyo experiencias web', 'rápidas y accesibles.'] },
    { cmd: 'git status', out: ['En la rama main, siempre shippeando.'] },
  ],
};

const CLEAR_CMD = 'clear';

export interface HeroTerminal {
  /** Panel element — the scene roots circuit traces at its left edge. */
  el: HTMLElement;
  /** Fires every time a command lands (pulse volleys, word bursts). */
  onCommand(cb: () => void): void;
}

export function startHeroTerminal(el: HTMLElement): HeroTerminal {
  const body = el.querySelector<HTMLElement>('[data-term-body]')!;
  const active = el.querySelector<HTMLElement>('[data-term-active]')!;
  const input = el.querySelector<HTMLElement>('[data-term-input]')!;

  const lang = document.documentElement.lang?.startsWith('es') ? 'es' : 'en';
  const session = SESSIONS[lang];
  const listeners: Array<() => void> = [];

  let entryIdx = 0;
  let typed = 0;
  let outIdx = 0;
  let currentCmd = session[0].cmd;

  const typeDelay = () => (Math.random() < 0.12 ? 180 : 45 + Math.random() * 70);

  function schedule(fn: () => void, ms: number) {
    window.setTimeout(fn, ms);
  }

  /** Scrollback never overflows the panel: oldest lines fall off the top. */
  function trim() {
    while (body.scrollHeight - body.clientHeight > 1 && body.firstElementChild !== active) {
      body.firstElementChild!.remove();
    }
  }

  function pushLine(text: string, kind: 'cmd' | 'out') {
    const line = document.createElement('div');
    line.className = `term-line term-line--${kind}`;
    if (kind === 'cmd') {
      const prompt = document.createElement('span');
      prompt.className = 'term-prompt';
      prompt.textContent = '$';
      line.append(prompt, text);
    } else {
      line.textContent = text;
    }
    body.insertBefore(line, active);
    trim();
  }

  function typeStep() {
    typed++;
    input.textContent = currentCmd.slice(0, typed);
    if (typed < currentCmd.length) {
      schedule(typeStep, typeDelay());
      return;
    }
    pushLine(currentCmd, 'cmd');
    input.textContent = '';
    typed = 0;
    if (currentCmd === CLEAR_CMD) {
      while (body.firstElementChild !== active) body.firstElementChild!.remove();
      entryIdx = 0;
      currentCmd = session[0].cmd;
      schedule(typeStep, 900);
    } else {
      for (const cb of listeners) cb();
      el.classList.add('is-output');
      outIdx = 0;
      schedule(outStep, 260);
    }
  }

  function outStep() {
    const out = session[entryIdx].out;
    if (outIdx < out.length) {
      pushLine(out[outIdx++], 'out');
      schedule(outStep, 90);
    } else {
      el.classList.remove('is-output');
      schedule(nextEntry, 1500 + Math.random() * 700);
    }
  }

  function nextEntry() {
    entryIdx++;
    if (entryIdx >= session.length) {
      currentCmd = CLEAR_CMD;
      schedule(typeStep, 1400);
    } else {
      currentCmd = session[entryIdx].cmd;
      schedule(typeStep, 300);
    }
  }

  schedule(typeStep, 600);
  el.classList.add('is-ready');

  return {
    el,
    onCommand(cb) {
      listeners.push(cb);
    },
  };
}
