/**
 * Background circuit — the hero's board continues under the whole page.
 * A fixed, whisper-faint layer of copper traces sits behind every section,
 * drifting gently with scroll (soft parallax against a taller offscreen
 * board) while a few slow pulses keep the current flowing. Same routing
 * grammar as the hero, a fraction of its presence: texture, not content.
 *
 * Reduced motion gets the static etched board with no pulses, no parallax
 * and no animation loop.
 */

import { routeTrace, pointAt, CELL, type Trace } from './hero-scene';

interface Pulse {
  trace: number;
  s: number;
  v: number;
}

const THEMES = {
  dark: {
    trace: 'rgba(190, 112, 56, 0.1)',
    pad: 'rgba(214, 134, 66, 0.24)',
    pulseCore: 'rgba(255, 226, 170, 0.65)',
    pulseGlow: 'rgba(255, 158, 62, 0.3)',
    comet: [255, 158, 62] as const,
    cometAlpha: 0.3,
    additive: true,
    pulses: 4,
    speed: [45, 110] as const,
  },
  light: {
    trace: 'rgba(146, 78, 30, 0.14)',
    pad: 'rgba(146, 78, 30, 0.28)',
    pulseCore: 'rgba(150, 68, 18, 0.6)',
    pulseGlow: 'rgba(178, 94, 38, 0.3)',
    comet: [150, 68, 18] as const,
    cometAlpha: 0.2,
    additive: false,
    pulses: 2,
    speed: [30, 70] as const,
  },
};

const PARALLAX = 0.12;

export function startBgCircuit(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(window.devicePixelRatio, 2);

  const board = document.createElement('canvas');
  const boardCtx = board.getContext('2d')!;

  const theme = () =>
    document.documentElement.getAttribute('data-theme') === 'light' ? THEMES.light : THEMES.dark;

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let range = 0; // extra board height consumed by the scroll parallax
  let traces: Trace[] = [];
  let pulses: Pulse[] = [];

  function offset() {
    return reduceMotion ? 0 : Math.min(range, Math.max(0, window.scrollY * PARALLAX));
  }

  function composite() {
    ctx!.setTransform(1, 0, 0, 1, 0, 0);
    ctx!.clearRect(0, 0, canvas.width, canvas.height);
    ctx!.drawImage(
      board,
      0,
      Math.round(offset() * dpr),
      canvas.width,
      canvas.height,
      0,
      0,
      canvas.width,
      canvas.height
    );
  }

  function rebuild() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    range = reduceMotion
      ? 0
      : Math.min(1400, Math.max(0, (document.body.scrollHeight - vh) * PARALLAX));
    const bh = vh + range;

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    board.width = Math.round(vw * dpr);
    board.height = Math.round(bh * dpr);

    const cols = Math.floor(vw / CELL);
    const rows = Math.floor(bh / CELL);
    const used = new Set<number>();
    traces = [];
    const wanted = Math.max(20, Math.min(70, Math.round((vw * bh) / 60000)));
    for (let n = 0; n < wanted * 3 && traces.length < wanted; n++) {
      const cx = 1 + Math.floor(Math.random() * (cols - 2));
      const cy = 1 + Math.floor(Math.random() * (rows - 2));
      if (used.has(cy * cols + cx)) continue;
      const t = routeTrace(cx, cy, Math.floor(Math.random() * 8), cols, rows, used);
      if (t) traces.push(t);
    }

    etch();
    spawnPulses();
    composite();
  }

  function etch() {
    const t = theme();
    boardCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    boardCtx.clearRect(0, 0, vw, vh + range);
    boardCtx.lineJoin = 'round';
    boardCtx.lineCap = 'round';
    boardCtx.lineWidth = 1.4;
    boardCtx.strokeStyle = t.trace;
    boardCtx.fillStyle = t.pad;
    for (const trace of traces) {
      boardCtx.beginPath();
      boardCtx.moveTo(trace.pts[0], trace.pts[1]);
      for (let i = 2; i < trace.pts.length; i += 2) boardCtx.lineTo(trace.pts[i], trace.pts[i + 1]);
      boardCtx.stroke();
      for (const end of [0, trace.pts.length - 2]) {
        boardCtx.beginPath();
        boardCtx.arc(trace.pts[end], trace.pts[end + 1], 3.2, 0, Math.PI * 2);
        boardCtx.stroke();
      }
      for (let i = 2; i < trace.pts.length - 2; i += 2) {
        boardCtx.beginPath();
        boardCtx.arc(trace.pts[i], trace.pts[i + 1], 1.6, 0, Math.PI * 2);
        boardCtx.fill();
      }
    }
  }

  function spawnPulses() {
    const t = theme();
    pulses = [];
    if (reduceMotion || !traces.length) return;
    for (let i = 0; i < t.pulses; i++) {
      pulses.push({
        trace: Math.floor(Math.random() * traces.length),
        s: -Math.random() * 600,
        v: t.speed[0] + Math.random() * (t.speed[1] - t.speed[0]),
      });
    }
  }

  const themeObserver = new MutationObserver(() => {
    etch();
    spawnPulses();
    composite();
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(rebuild, 200);
  }).observe(document.body);

  rebuild();

  // The hero has its own richer circuit; this layer fades in as you leave it
  // and accompanies the rest of the page.
  function updateOpacity() {
    const k = Math.min(1, Math.max(0, (window.scrollY - vh * 0.35) / (vh * 0.45)));
    canvas.style.opacity = k.toFixed(3);
  }
  canvas.style.transition = 'opacity 0.4s linear';
  window.addEventListener('scroll', updateOpacity, { passive: true });
  updateOpacity();
  canvas.classList.add('is-ready');

  if (reduceMotion) return; // static board only

  let rafId = 0;
  let last = performance.now();

  function loop() {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = theme();
    const off = offset();

    composite();

    // Pulses and their comet tails, re-computed along the trace every frame:
    // always aligned with the parallax offset, no residue left behind
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.globalCompositeOperation = t.additive ? 'lighter' : 'source-over';
    const [cr, cg, cb] = t.comet;

    for (const pulse of pulses) {
      const trace = traces[pulse.trace];
      if (!trace) continue;
      pulse.s += pulse.v * dt;
      if (pulse.s > trace.total) {
        pulse.trace = Math.floor(Math.random() * traces.length);
        pulse.s = -Math.random() * 600;
        pulse.v = t.speed[0] + Math.random() * (t.speed[1] - t.speed[0]);
        continue;
      }
      if (pulse.s < 0) continue;
      const [x, by] = pointAt(trace, pulse.s);
      const y = by - off; // board space → viewport space
      if (y < -30 || y > vh + 30) continue;

      const len = pulse.v * 0.3;
      for (let k = 6; k >= 1; k--) {
        const sk = pulse.s - (k / 6) * len;
        if (sk < 0) continue;
        const [tx, tby] = pointAt(trace, sk);
        const fadeK = 1 - k / 7;
        ctx!.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${(t.cometAlpha * fadeK * fadeK).toFixed(3)})`;
        ctx!.beginPath();
        ctx!.arc(tx, tby - off, 1 + fadeK * 2, 0, Math.PI * 2);
        ctx!.fill();
      }

      const glow = ctx!.createRadialGradient(x, y, 0, x, y, 7);
      glow.addColorStop(0, t.pulseCore);
      glow.addColorStop(0.4, t.pulseGlow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx!.fillStyle = glow;
      ctx!.fillRect(x - 7, y - 7, 14, 14);
    }
    ctx!.globalCompositeOperation = 'source-over';
    rafId = requestAnimationFrame(loop);
  }

  function setRunning(run: boolean) {
    cancelAnimationFrame(rafId);
    if (run) {
      last = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  document.addEventListener('visibilitychange', () => setRunning(!document.hidden));
  setRunning(true);
}
